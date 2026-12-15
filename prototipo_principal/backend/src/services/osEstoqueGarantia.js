// Garantia automática + reserva/baixa de peças vinculadas à OS
// (RN06-RN09 adaptadas).
//
// Modelo:
// - Peça pode ser vinculada a OS não-terminal (plano Avançado /
//   modelo "Com Estoque"). A reserva ATIVA só existe enquanto a OS
//   está "Em Atendimento": entrar nesse status reserva todas as
//   peças atomicamente; sair para "Aguardando Peças"/"Cancelada"
//   libera; concluir consome (baixa saldo_fisico e saldo_reservado,
//   movimentação 'saida' com id_os, reserva BAIXADA).
// - Downgrade de plano: vínculos/reservas existentes são honrados
//   até concluir/cancelar. Transição, baixa, liberação, redução de
//   quantidade e remoção funcionam mesmo no Básico; só vínculo novo
//   e aumento de quantidade exigem a feature 'estoque'
//   (estoqueHabilitado=false bloqueia apenas esses dois casos).
// - Totais sempre no servidor: subtotal = mão de obra + peças,
//   desconto limitado ao subtotal, valor_liquido = subtotal -
//   desconto, desconto_percentual derivado. OS antiga sem peças:
//   mão de obra = subtotal atual (compatibilidade).
// - Garantia automática (dois planos): OS Concluída do mesmo
//   cliente/empresa, equipamento_identificador normalizado igual e
//   data_fim_garantia >= CURRENT_DATE classifica a nova OS como
//   garantia, força mão de obra 0 (peças cobradas normalmente) e,
//   na conclusão, preserva o término da origem (não reinicia prazo).
//
// Concorrência: o chamador abre a transação (db.withTransaction) e
// este service trava primeiro a OS (FOR UPDATE) e depois as peças
// em ORDER BY id_peca FOR UPDATE, validando saldo sob trava. Toda
// validação de negócio acontece ANTES de qualquer mutação, então um
// objeto de erro retornado nunca deixa escrita parcial para trás
// (o padrão das rotas é retornar { error } e commitar a transação).
// Erros de negócio são objetos { error, ... }, nunca throw.
//
// Executor: função (sql, values) => Promise<[rows]> para SELECT e
// Promise<[{ affectedRows, insertId }]> para escrita — a mesma
// convenção de connection.execute (db.withTransaction). Um objeto
// com .execute(sql, values) também é aceito.
//
// Colunas valor_mao_de_obra/valor_pecas (migration 006): o código
// NÃO depende delas. A fonte da verdade é subtotal + itens_os; as
// colunas são um cache para relatórios. Quando existem (detectadas
// via information_schema, com cache de 60s), são sincronizadas a
// cada recálculo; sem a 006 nada muda no comportamento da API.
const { getPlan } = require('../config/plans');

const STATUS_TERMINAIS = ['Concluída', 'Cancelada'];
const STATUS_RESERVA_ATIVA = 'Em Atendimento';

// Identificadores que não identificam equipamento nenhum.
const IDENTIFICADORES_PLACEHOLDER = new Set([
  'SEMSERIE', 'SEMNUMERO', 'SEMNUMERODESERIE', 'NA', 'NAO',
  'NAOINFORMADO', 'NAOTEM', 'DESCONHECIDO', 'IGNORADO', 'TESTE',
  'SERIE', 'NUMERODESERIE', 'SN'
]);

function normalizarIdentificador(valor) {
  return String(valor || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function identificadorValido(valor) {
  const normalizado = normalizarIdentificador(valor);
  if (normalizado.length < 4) return false;
  if (IDENTIFICADORES_PLACEHOLDER.has(normalizado)) return false;
  // Sequência de um único caractere repetido (0000, XXXX, 1111...).
  if (/^(.)\1+$/.test(normalizado)) return false;
  return true;
}

function round2(valor) {
  return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
}

function formatarData(valor) {
  if (!valor) return null;
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  return String(valor).slice(0, 10);
}

function formatarTimestamp(valor) {
  if (!valor) return null;
  if (valor instanceof Date) return valor.toISOString();
  return String(valor);
}

// Espelha requireFeature('estoque') sem responder HTTP: Master
// sempre passa; Avançado só com modelo "Com Estoque".
function estoqueHabilitado(ctx) {
  if (ctx?.perfil === 'MASTER') return true;
  const plan = getPlan(ctx?.plano);
  return Boolean(plan?.features.estoque && ctx?.empresa?.modelo_estoque === 'Com Estoque');
}

function calcularTotais({ maoDeObra = 0, valorPecas = 0, desconto = 0, garantia = 0 } = {}) {
  const mao = garantia ? 0 : round2(Math.max(Number(maoDeObra) || 0, 0));
  const pecas = round2(Math.max(Number(valorPecas) || 0, 0));
  const subtotal = round2(mao + pecas);
  const descontoLimitado = round2(Math.min(Math.max(Number(desconto) || 0, 0), subtotal));
  return {
    valor_mao_de_obra: mao,
    valor_pecas: pecas,
    subtotal,
    valor_total: subtotal,
    valor_desconto: descontoLimitado,
    desconto_percentual: subtotal > 0 ? round2((descontoLimitado / subtotal) * 100) : 0,
    valor_liquido: round2(subtotal - descontoLimitado)
  };
}

// Totais da criação (sem peças ainda): valor_mao_de_obra é o campo
// preferido; valor_total legado equivale ao subtotal, que na
// criação sem peças é só mão de obra. Garantia força mão de obra 0
// e limita o desconto ao novo subtotal, sem erro.
function resolverTotaisCriacao({ origem = null, valorMaoInformado, valorTotalInformado, valorDescontoInformado } = {}) {
  const maoInformada = valorMaoInformado !== undefined
    ? Number(valorMaoInformado)
    : (valorTotalInformado !== undefined ? Number(valorTotalInformado) : 0);
  const desconto = valorDescontoInformado === undefined ? 0 : Number(valorDescontoInformado);
  const garantia = origem ? 1 : 0;
  if (!garantia && desconto > round2(maoInformada)) return { error: 'discount' };
  return {
    ...calcularTotais({ maoDeObra: maoInformada, valorPecas: 0, desconto, garantia }),
    garantia,
    os_garantia_origem_id: origem ? origem.id_os : null
  };
}

// Totais da edição (PUT): valor_mao_de_obra preferido; valor_total
// legado é o subtotal desejado (mão de obra derivada = subtotal -
// peças). Subtotal menor que as peças é erro, exceto em garantia,
// onde a mão de obra é forçada a 0 e tudo é recalculado (a OS
// retornada mostra os valores recalculados, sem erro silencioso).
// Desconto informado maior que o subtotal é erro (comportamento
// anterior), exceto em garantia, onde é limitado ao subtotal;
// desconto preexistente que passa a exceder o subtotal (mão de obra
// reduzida) é limitado, não bloqueia a edição.
function resolverTotaisEdicao({
  garantia = 0, valorPecas = 0, maoAtual = 0, descontoAtual = 0,
  valorMaoInformado, valorTotalInformado, valorDescontoInformado
} = {}) {
  let mao;
  if (valorMaoInformado !== undefined) {
    mao = Number(valorMaoInformado);
  } else if (valorTotalInformado !== undefined) {
    mao = round2(Number(valorTotalInformado) - Number(valorPecas));
    if (mao < 0 && !garantia) return { error: 'total-menor-que-pecas' };
  } else {
    mao = Number(maoAtual);
  }
  const totais = calcularTotais({
    maoDeObra: mao,
    valorPecas,
    desconto: valorDescontoInformado === undefined ? descontoAtual : Number(valorDescontoInformado),
    garantia
  });
  if (valorDescontoInformado !== undefined && !garantia
    && Number(valorDescontoInformado) > totais.subtotal) {
    return { error: 'discount' };
  }
  return totais;
}

// Na conclusão: OS de garantia preserva o término da origem (o
// prazo não reinicia); OS normal ganha CURRENT_DATE + prazo. OS de
// garantia sem origem conhecida (legado/manual sem origem) cai no
// prazo normal.
function decidirDataFimGarantia({ garantia = 0, origemDataFim = null, prazoDias = 90 } = {}) {
  if (garantia && origemDataFim) return { preservarOrigem: true, data: origemDataFim };
  return { preservarOrigem: false, dias: Number(prazoDias) };
}

function reservaStatusExibido(reservaStatusDb, statusOs) {
  if (reservaStatusDb === 'ATIVA') return 'RESERVADA';
  if (reservaStatusDb === 'BAIXADA') return 'BAIXADA';
  if (STATUS_TERMINAIS.includes(statusOs)) return 'LIBERADA';
  return 'AGUARDANDO_ATENDIMENTO';
}

function makeExec(executor) {
  if (typeof executor === 'function') return executor;
  return (sql, values) => executor.execute(sql, values);
}

async function select(exec, sql, values) {
  const [rows] = await exec(sql, values);
  return rows;
}

async function run(exec, sql, values) {
  const [meta] = await exec(sql, values);
  return meta || {};
}

// --- Colunas de totais da migration 006 (opcionais) -----------------
let cacheColunasTotais = null;
const CACHE_COLUNAS_TTL_MS = 60 * 1000;

async function existemColunasTotais(exec) {
  const agora = Date.now();
  if (cacheColunasTotais && agora - cacheColunasTotais.em < CACHE_COLUNAS_TTL_MS) {
    return cacheColunasTotais.existem;
  }
  let existem = false;
  try {
    const rows = await select(exec,
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'ordens_servico'
          AND column_name IN ('valor_mao_de_obra', 'valor_pecas')`,
      []);
    existem = rows.length === 2;
  } catch {
    existem = false;
  }
  cacheColunasTotais = { existem, em: agora };
  return existem;
}

function limparCacheColunasTotais() {
  cacheColunasTotais = null;
}

// Grava subtotal/desconto/líquido (e as colunas da 006, se
// existirem) a partir dos totais já calculados.
async function sincronizarTotais(executor, { id_empresa, id_os, totais }) {
  const exec = makeExec(executor);
  const assignments = [
    'subtotal = ?', 'desconto_percentual = ?', 'valor_desconto = ?', 'valor_liquido = ?'
  ];
  const values = [
    totais.subtotal, totais.desconto_percentual, totais.valor_desconto, totais.valor_liquido
  ];
  if (await existemColunasTotais(exec)) {
    assignments.push('valor_mao_de_obra = ?', 'valor_pecas = ?');
    values.push(totais.valor_mao_de_obra, totais.valor_pecas);
  }
  await run(exec,
    `UPDATE ordens_servico SET ${assignments.join(', ')}
      WHERE id_os = ? AND id_empresa = ?`,
    [...values, id_os, id_empresa]);
  return totais;
}

// Só as colunas-cache da 006 (criação: a linha já nasce com
// subtotal/desconto/líquido; sem a 006 é no-op).
async function sincronizarColunasTotaisSeExistirem(executor, { id_empresa, id_os, totais }) {
  const exec = makeExec(executor);
  if (!await existemColunasTotais(exec)) return false;
  await run(exec,
    `UPDATE ordens_servico SET valor_mao_de_obra = ?, valor_pecas = ?
      WHERE id_os = ? AND id_empresa = ?`,
    [totais.valor_mao_de_obra, totais.valor_pecas, id_os, id_empresa]);
  return true;
}

// --- Leitura ---------------------------------------------------------

// Trava a OS (primeiro passo de toda mutação). visibility é o
// fragmento de getOrderVisibilityFilter(user, 'o').
async function travarOS(executor, { id_empresa, id_os, visibility = { sql: '', values: [] } }) {
  const exec = makeExec(executor);
  const rows = await select(exec,
    `SELECT o.*
       FROM ordens_servico o
      WHERE o.id_os = ? AND o.id_empresa = ? AND o.excluida_em IS NULL${visibility.sql}
      FOR UPDATE`,
    [id_os, id_empresa, ...visibility.values]);
  return rows[0] || null;
}

const selectItens = `SELECT i.id_item_os, i.id_peca, e.nome AS nome_peca,
                            i.quantidade, i.valor_unitario, i.valor_total,
                            e.ativo AS peca_ativo, e.preco_venda,
                            e.saldo_fisico, e.saldo_reservado, e.saldo_disponivel,
                            r.id_reserva, r.status AS reserva_status_db,
                            r.quantidade AS reserva_quantidade
                       FROM itens_os i
                       JOIN itens_estoque e
                         ON e.id_empresa = i.id_empresa AND e.id_peca = i.id_peca
                       LEFT JOIN reservas_estoque r
                         ON r.id_empresa = i.id_empresa AND r.id_item_os = i.id_item_os
                      WHERE i.id_empresa = ? AND i.id_os = ? AND i.tipo = 'PECA'`;

async function carregarItens(executor, { id_empresa, id_os }) {
  const exec = makeExec(executor);
  return select(exec, `${selectItens} ORDER BY i.id_item_os`, [id_empresa, id_os]);
}

// Mesma leitura, travando as peças em ordem crescente de id_peca
// (ordem global de trava evita deadlock entre OS diferentes).
async function carregarItensComTrava(exec, { id_empresa, id_os }) {
  return select(exec,
    `${selectItens} ORDER BY i.id_peca, i.id_item_os FOR UPDATE OF e`,
    [id_empresa, id_os]);
}

function somarPecas(itens) {
  return round2(itens.reduce((soma, item) => soma + Number(item.valor_total || 0), 0));
}

function maoDeObraDerivada(order, valorPecas) {
  return round2(Math.max(Number(order.subtotal || 0) - Number(valorPecas || 0), 0));
}

// Payload de itens do contrato. Retorna null se a OS não existe ou
// não é visível para o usuário (visibility do técnico).
async function carregarPayloadItens(executor, { id_empresa, id_os, visibility = { sql: '', values: [] } }) {
  const exec = makeExec(executor);
  const rows = await select(exec,
    `SELECT o.*, og.numero_os AS garantia_origem_numero
       FROM ordens_servico o
       LEFT JOIN ordens_servico og
         ON og.id_empresa = o.id_empresa AND og.id_os = o.os_garantia_origem_id
      WHERE o.id_os = ? AND o.id_empresa = ? AND o.excluida_em IS NULL${visibility.sql}`,
    [id_os, id_empresa, ...visibility.values]);
  const order = rows[0];
  if (!order) return null;
  const itens = await carregarItens(exec, { id_empresa, id_os });
  const valorPecas = somarPecas(itens);
  return {
    id_os: order.id_os,
    numero_os: order.numero_os,
    itens: itens.map(item => ({
      id_item_os: item.id_item_os,
      id_peca: item.id_peca,
      nome_peca: item.nome_peca,
      quantidade: Number(item.quantidade),
      valor_unitario: round2(item.valor_unitario),
      valor_total: round2(item.valor_total),
      reserva_status: reservaStatusExibido(item.reserva_status_db, order.status),
      saldo_disponivel: Number(item.saldo_disponivel ?? (Number(item.saldo_fisico) - Number(item.saldo_reservado))),
      saldo_fisico: Number(item.saldo_fisico),
      saldo_reservado: Number(item.saldo_reservado)
    })),
    valor_mao_de_obra: maoDeObraDerivada(order, valorPecas),
    valor_pecas: valorPecas,
    valor_total: round2(order.subtotal),
    valor_desconto: round2(order.valor_desconto),
    valor_liquido: round2(order.valor_liquido),
    garantia: Number(order.garantia) ? 1 : 0,
    os_garantia_origem_id: order.os_garantia_origem_id ?? null,
    garantia_origem_numero: order.garantia_origem_numero ?? null,
    data_fim_garantia: formatarData(order.data_fim_garantia),
    status: order.status
  };
}

// --- Garantia automática --------------------------------------------

// OS Concluída mais recente do mesmo cliente/empresa, identificador
// normalizado igual e garantia ainda vigente. Identificador inválido
// (curto/placeholder) nunca classifica.
async function buscarOrigemGarantia(executor, { id_empresa, id_cliente, numero_serie, excluir_id_os = null }) {
  if (!identificadorValido(numero_serie)) return null;
  const exec = makeExec(executor);
  const normalizado = normalizarIdentificador(numero_serie);
  const values = [id_empresa, id_cliente];
  let excluirSql = '';
  if (excluir_id_os) {
    excluirSql = ' AND o.id_os <> ?';
    values.push(excluir_id_os);
  }
  const rows = await select(exec,
    `SELECT o.id_os, o.numero_os, o.data_fim_garantia, o.concluida_em,
            o.equipamento_identificador
       FROM ordens_servico o
      WHERE o.id_empresa = ? AND o.id_cliente = ?
        AND o.status = 'Concluída' AND o.excluida_em IS NULL
        AND o.data_fim_garantia >= CURRENT_DATE
        AND o.equipamento_identificador IS NOT NULL${excluirSql}
      ORDER BY o.concluida_em DESC, o.id_os DESC`,
    values);
  const origem = rows.find(row => normalizarIdentificador(row.equipamento_identificador) === normalizado);
  if (!origem) return null;
  return {
    id_os: origem.id_os,
    numero_os: origem.numero_os,
    data_fim_garantia: formatarData(origem.data_fim_garantia),
    data_fim_garantia_bruta: origem.data_fim_garantia,
    concluida_em: formatarTimestamp(origem.concluida_em)
  };
}

// --- Reserva / liberação / baixa -------------------------------------

async function gravarReserva(exec, { id_empresa, item, quantidade, status, somenteAtiva = false }) {
  if (item.id_reserva) {
    const meta = await run(exec,
      `UPDATE reservas_estoque SET status = ?, quantidade = ?
        WHERE id_reserva = ? AND id_empresa = ?${somenteAtiva ? " AND status = 'ATIVA'" : ''}`,
      [status, quantidade, item.id_reserva, id_empresa]);
    return meta.affectedRows;
  }
  await run(exec,
    `INSERT INTO reservas_estoque (id_empresa, id_item_os, id_peca, quantidade, status)
     VALUES (?, ?, ?, ?, ?)`,
    [id_empresa, item.id_item_os, item.id_peca, quantidade, status]);
  return 1;
}

function erroSaldoInsuficiente(item, solicitado, disponivel) {
  return {
    error: 'insufficient-stock',
    code: 'INSUFFICIENT_STOCK',
    id_peca: item.id_peca,
    nome_peca: item.nome_peca,
    solicitado,
    disponivel: Math.max(Number(disponivel) || 0, 0)
  };
}

// Reserva todas as peças (entrada em "Em Atendimento"). Valida o
// delta de cada peça (quantidade do item menos reserva já ativa)
// antes de gravar qualquer coisa: falta de saldo não reserva nada.
async function reservarTudo(exec, { id_empresa, id_os }) {
  const itens = await carregarItensComTrava(exec, { id_empresa, id_os });
  const porPeca = new Map();
  for (const item of itens) {
    const ativa = item.reserva_status_db === 'ATIVA' ? Number(item.reserva_quantidade || 0) : 0;
    const delta = Number(item.quantidade) - ativa;
    if (!porPeca.has(item.id_peca)) {
      porPeca.set(item.id_peca, { item, delta: 0, solicitado: 0 });
    }
    const grupo = porPeca.get(item.id_peca);
    grupo.delta += delta;
    grupo.solicitado += Number(item.quantidade);
  }
  for (const { item, delta, solicitado } of porPeca.values()) {
    const disponivel = Number(item.saldo_fisico) - Number(item.saldo_reservado);
    if (delta > disponivel) return erroSaldoInsuficiente(item, solicitado, disponivel);
  }
  for (const { item, delta } of porPeca.values()) {
    if (delta !== 0) {
      await run(exec,
        `UPDATE itens_estoque SET saldo_reservado = ?
          WHERE id_peca = ? AND id_empresa = ?`,
        [Number(item.saldo_reservado) + delta, item.id_peca, id_empresa]);
    }
  }
  for (const item of itens) {
    await gravarReserva(exec, {
      id_empresa, item, quantidade: Number(item.quantidade), status: 'ATIVA'
    });
  }
  return { ok: true, acao: 'reservar' };
}

// Libera reservas ativas (Aguardando Peças, Cancelada, DELETE da
// OS). Idempotente: sem reserva ativa, não faz nada.
async function liberarTudo(exec, { id_empresa, id_os }) {
  const itens = await carregarItensComTrava(exec, { id_empresa, id_os });
  const ativas = itens.filter(item => item.reserva_status_db === 'ATIVA');
  const porPeca = new Map();
  for (const item of ativas) {
    if (!porPeca.has(item.id_peca)) porPeca.set(item.id_peca, { item, liberar: 0 });
    porPeca.get(item.id_peca).liberar += Number(item.reserva_quantidade || 0);
  }
  for (const { item, liberar } of porPeca.values()) {
    await run(exec,
      `UPDATE itens_estoque SET saldo_reservado = ?
        WHERE id_peca = ? AND id_empresa = ?`,
      [Math.max(Number(item.saldo_reservado) - liberar, 0), item.id_peca, id_empresa]);
  }
  for (const item of ativas) {
    await gravarReserva(exec, {
      id_empresa, item, quantidade: Number(item.reserva_quantidade), status: 'LIBERADA'
    });
  }
  return { ok: true, acao: 'liberar' };
}

// Consome as reservas na conclusão: baixa físico e reservado,
// movimentação 'saida' rastreável por item/OS e reserva BAIXADA com
// update condicional (status='ATIVA'), sem dupla baixa. Item sem
// reserva ativa bloqueia a conclusão antes de qualquer mutação —
// esse estado não deveria existir (vínculo durante o atendimento
// reserva na hora; entrada no atendimento reserva tudo).
async function baixarTudo(exec, { id_empresa, id_os, numero_os, ator_id }) {
  const itens = await carregarItensComTrava(exec, { id_empresa, id_os });
  for (const item of itens) {
    if (item.reserva_status_db !== 'ATIVA'
      || Number(item.reserva_quantidade) !== Number(item.quantidade)) {
      return {
        error: 'reserva-ausente',
        code: 'RESERVA_AUSENTE',
        id_peca: item.id_peca,
        nome_peca: item.nome_peca
      };
    }
  }
  const porPeca = new Map();
  for (const item of itens) {
    if (!porPeca.has(item.id_peca)) {
      porPeca.set(item.id_peca, { item, total: 0, fisico: Number(item.saldo_fisico) });
    }
    porPeca.get(item.id_peca).total += Number(item.quantidade);
  }
  for (const { item, total } of porPeca.values()) {
    if (Number(item.saldo_fisico) < total || Number(item.saldo_reservado) < total) {
      return {
        error: 'saldo-inconsistente',
        code: 'SALDO_INCONSISTENTE',
        id_peca: item.id_peca,
        nome_peca: item.nome_peca
      };
    }
  }
  for (const item of itens) {
    const grupo = porPeca.get(item.id_peca);
    const anterior = grupo.fisico;
    grupo.fisico -= Number(item.quantidade);
    await run(exec,
      `INSERT INTO movimentacoes_estoque
        (id_empresa, id_peca, id_os, id_usuario, tipo,
         quantidade_anterior, delta, quantidade_posterior, motivo)
       VALUES (?, ?, ?, ?, 'saida', ?, ?, ?, ?)`,
      [
        id_empresa, item.id_peca, id_os, ator_id || null,
        anterior, -Number(item.quantidade), grupo.fisico,
        `Baixa automática na conclusão da OS #${numero_os} (item ${item.id_item_os})`.slice(0, 500)
      ]);
    await gravarReserva(exec, {
      id_empresa, item, quantidade: Number(item.quantidade),
      status: 'BAIXADA', somenteAtiva: true
    });
  }
  for (const { item, total, fisico } of porPeca.values()) {
    await run(exec,
      `UPDATE itens_estoque SET saldo_fisico = ?, saldo_reservado = ?
        WHERE id_peca = ? AND id_empresa = ?`,
      [fisico, Number(item.saldo_reservado) - total, item.id_peca, id_empresa]);
  }
  return { ok: true, acao: 'baixar' };
}

// Efeito de estoque de uma transição de status. Funciona em
// qualquer plano/modelo: reserva existente é honrada no downgrade.
async function aplicarTransicaoEstoque(executor, {
  id_empresa, id_os, numero_os, ator_id, statusAnterior, statusNovo
}) {
  const exec = makeExec(executor);
  if (statusNovo === STATUS_RESERVA_ATIVA && statusAnterior !== STATUS_RESERVA_ATIVA) {
    return reservarTudo(exec, { id_empresa, id_os });
  }
  if (statusNovo === 'Concluída' && statusAnterior !== 'Concluída') {
    return baixarTudo(exec, { id_empresa, id_os, numero_os, ator_id });
  }
  if (statusNovo === 'Aguardando Peças' || statusNovo === 'Cancelada') {
    return liberarTudo(exec, { id_empresa, id_os });
  }
  return { ok: true, acao: 'nenhuma' };
}

async function liberarReservasOS(executor, { id_empresa, id_os }) {
  return liberarTudo(makeExec(executor), { id_empresa, id_os });
}

// --- Itens da OS ------------------------------------------------------

function pecaAtiva(item) {
  return ['1', 'true', 1, true].includes(item.peca_ativo ?? item.ativo);
}

async function recalcularAposItens(exec, { id_empresa, id_os, order, pecasAntes, pecasDepois }) {
  const totais = calcularTotais({
    maoDeObra: maoDeObraDerivada(order, pecasAntes),
    valorPecas: pecasDepois,
    desconto: order.valor_desconto,
    garantia: Number(order.garantia) ? 1 : 0
  });
  await sincronizarTotais(exec, { id_empresa, id_os, totais });
  return totais;
}

// Ajusta a reserva de um item para a nova quantidade quando a OS
// está em atendimento (delta positivo exige saldo disponível).
// Retorna objeto de erro ou null; valida antes de mutar.
async function ajustarReservaDoItem(exec, { id_empresa, order, item, peca, novaQuantidade }) {
  if (order.status !== STATUS_RESERVA_ATIVA) return null;
  const ativa = item && item.reserva_status_db === 'ATIVA'
    ? Number(item.reserva_quantidade || 0) : 0;
  const delta = novaQuantidade - ativa;
  const disponivel = Number(peca.saldo_fisico) - Number(peca.saldo_reservado);
  if (delta > disponivel) {
    return erroSaldoInsuficiente(
      { id_peca: peca.id_peca, nome_peca: peca.nome_peca ?? peca.nome }, delta, disponivel);
  }
  if (delta !== 0) {
    await run(exec,
      `UPDATE itens_estoque SET saldo_reservado = ?
        WHERE id_peca = ? AND id_empresa = ?`,
      [Number(peca.saldo_reservado) + delta, peca.id_peca, id_empresa]);
  }
  return null;
}

async function vincularPeca(executor, {
  id_empresa, id_os, visibility, estoque_habilitado,
  id_peca, quantidade, valor_unitario
}) {
  const exec = makeExec(executor);
  const order = await travarOS(exec, { id_empresa, id_os, visibility });
  if (!order) return { error: 'not-found' };
  if (STATUS_TERMINAIS.includes(order.status)) return { error: 'terminal' };
  if (!estoque_habilitado) return { error: 'plan-feature' };
  if (!Number.isInteger(Number(quantidade)) || Number(quantidade) <= 0) {
    return { error: 'validation', message: 'Informe uma quantidade inteira maior que zero.' };
  }
  if (valor_unitario !== undefined
    && (!Number.isFinite(Number(valor_unitario)) || Number(valor_unitario) < 0)) {
    return { error: 'validation', message: 'O valor unitário deve ser maior ou igual a zero.' };
  }
  const qtdAdicionar = Number(quantidade);

  const itensAntes = await carregarItens(exec, { id_empresa, id_os });
  const existente = itensAntes.find(item => Number(item.id_peca) === Number(id_peca)) || null;

  const pecas = await select(exec,
    `SELECT id_peca, nome, ativo, preco_venda, saldo_fisico, saldo_reservado, saldo_disponivel
       FROM itens_estoque
      WHERE id_peca = ? AND id_empresa = ?
      FOR UPDATE`,
    [id_peca, id_empresa]);
  const peca = pecas[0];
  if (!peca) return { error: 'peca-not-found' };
  if (!pecaAtiva(peca)) return { error: 'peca-inativa', nome_peca: peca.nome };

  const novaQuantidade = (existente ? Number(existente.quantidade) : 0) + qtdAdicionar;
  const preco = valor_unitario !== undefined
    ? round2(valor_unitario)
    : round2(existente ? existente.valor_unitario : peca.preco_venda);
  const novoValorTotal = round2(novaQuantidade * preco);

  const erroReserva = await ajustarReservaDoItem(exec, {
    id_empresa, order, item: existente, peca, novaQuantidade
  });
  if (erroReserva) return erroReserva;

  let idItemOs;
  if (existente) {
    idItemOs = existente.id_item_os;
    await run(exec,
      `UPDATE itens_os SET descricao = ?, quantidade = ?, valor_unitario = ?, valor_total = ?
        WHERE id_item_os = ? AND id_empresa = ?`,
      [peca.nome, novaQuantidade, preco, novoValorTotal, idItemOs, id_empresa]);
  } else {
    const meta = await run(exec,
      `INSERT INTO itens_os
        (id_empresa, id_os, tipo, id_peca, descricao, quantidade, valor_unitario, valor_total)
       VALUES (?, ?, 'PECA', ?, ?, ?, ?, ?)`,
      [id_empresa, id_os, id_peca, peca.nome, novaQuantidade, preco, novoValorTotal]);
    idItemOs = meta.insertId;
  }
  if (order.status === STATUS_RESERVA_ATIVA) {
    await gravarReserva(exec, {
      id_empresa,
      item: { id_reserva: existente?.id_reserva || null, id_item_os: idItemOs, id_peca },
      quantidade: novaQuantidade,
      status: 'ATIVA'
    });
  }

  const pecasAntes = somarPecas(itensAntes);
  const pecasDepois = round2(pecasAntes - Number(existente?.valor_total || 0) + novoValorTotal);
  await recalcularAposItens(exec, { id_empresa, id_os, order, pecasAntes, pecasDepois });
  return { ok: true, payload: await carregarPayloadItens(exec, { id_empresa, id_os }) };
}

async function atualizarItemPeca(executor, {
  id_empresa, id_os, id_item_os, visibility, estoque_habilitado,
  quantidade, valor_unitario
}) {
  const exec = makeExec(executor);
  const order = await travarOS(exec, { id_empresa, id_os, visibility });
  if (!order) return { error: 'not-found' };
  if (STATUS_TERMINAIS.includes(order.status)) return { error: 'terminal' };
  if (quantidade !== undefined
    && (!Number.isInteger(Number(quantidade)) || Number(quantidade) <= 0)) {
    return { error: 'validation', message: 'Informe uma quantidade inteira maior que zero (para remover, exclua o item).' };
  }
  if (valor_unitario !== undefined
    && (!Number.isFinite(Number(valor_unitario)) || Number(valor_unitario) < 0)) {
    return { error: 'validation', message: 'O valor unitário deve ser maior ou igual a zero.' };
  }

  const itensAntes = await carregarItens(exec, { id_empresa, id_os });
  const item = itensAntes.find(i => Number(i.id_item_os) === Number(id_item_os));
  if (!item) return { error: 'item-not-found' };

  const novaQuantidade = quantidade === undefined ? Number(item.quantidade) : Number(quantidade);
  const aumento = novaQuantidade > Number(item.quantidade);
  // Downgrade: redução/preço são honrados; aumento exige estoque.
  if (aumento && !estoque_habilitado) return { error: 'plan-feature' };
  if (aumento && !pecaAtiva(item)) return { error: 'peca-inativa', nome_peca: item.nome_peca };
  const preco = valor_unitario === undefined ? round2(item.valor_unitario) : round2(valor_unitario);
  const novoValorTotal = round2(novaQuantidade * preco);

  const pecasRows = await select(exec,
    `SELECT id_peca, nome, ativo, preco_venda, saldo_fisico, saldo_reservado, saldo_disponivel
       FROM itens_estoque
      WHERE id_peca = ? AND id_empresa = ?
      FOR UPDATE`,
    [item.id_peca, id_empresa]);
  const peca = pecasRows[0];
  if (!peca) return { error: 'peca-not-found' };

  const erroReserva = await ajustarReservaDoItem(exec, {
    id_empresa, order, item, peca, novaQuantidade
  });
  if (erroReserva) return erroReserva;

  await run(exec,
    `UPDATE itens_os SET quantidade = ?, valor_unitario = ?, valor_total = ?
      WHERE id_item_os = ? AND id_empresa = ?`,
    [novaQuantidade, preco, novoValorTotal, id_item_os, id_empresa]);
  if (order.status === STATUS_RESERVA_ATIVA) {
    await gravarReserva(exec, {
      id_empresa,
      item: { id_reserva: item.id_reserva || null, id_item_os, id_peca: item.id_peca },
      quantidade: novaQuantidade,
      status: 'ATIVA'
    });
  }

  const pecasAntes = somarPecas(itensAntes);
  const pecasDepois = round2(pecasAntes - Number(item.valor_total) + novoValorTotal);
  await recalcularAposItens(exec, { id_empresa, id_os, order, pecasAntes, pecasDepois });
  return { ok: true, payload: await carregarPayloadItens(exec, { id_empresa, id_os }) };
}

async function removerItemPeca(executor, {
  id_empresa, id_os, id_item_os, visibility
}) {
  const exec = makeExec(executor);
  const order = await travarOS(exec, { id_empresa, id_os, visibility });
  if (!order) return { error: 'not-found' };
  if (STATUS_TERMINAIS.includes(order.status)) return { error: 'terminal' };

  const itensAntes = await carregarItens(exec, { id_empresa, id_os });
  const item = itensAntes.find(i => Number(i.id_item_os) === Number(id_item_os));
  if (!item) return { error: 'item-not-found' };

  // Remoção libera a reserva ativa da linha (honrado no downgrade:
  // não exige feature de estoque).
  if (item.reserva_status_db === 'ATIVA') {
    const pecasRows = await select(exec,
      `SELECT id_peca, nome, ativo, preco_venda, saldo_fisico, saldo_reservado, saldo_disponivel
         FROM itens_estoque
        WHERE id_peca = ? AND id_empresa = ?
        FOR UPDATE`,
      [item.id_peca, id_empresa]);
    const peca = pecasRows[0];
    if (peca) {
      await run(exec,
        `UPDATE itens_estoque SET saldo_reservado = ?
          WHERE id_peca = ? AND id_empresa = ?`,
        [Math.max(Number(peca.saldo_reservado) - Number(item.reserva_quantidade || 0), 0),
          item.id_peca, id_empresa]);
    }
  }
  await run(exec,
    'DELETE FROM reservas_estoque WHERE id_empresa = ? AND id_item_os = ?',
    [id_empresa, id_item_os]);
  await run(exec,
    'DELETE FROM itens_os WHERE id_empresa = ? AND id_item_os = ?',
    [id_empresa, id_item_os]);

  const pecasAntes = somarPecas(itensAntes);
  const pecasDepois = round2(pecasAntes - Number(item.valor_total));
  await recalcularAposItens(exec, { id_empresa, id_os, order, pecasAntes, pecasDepois });
  return { ok: true, payload: await carregarPayloadItens(exec, { id_empresa, id_os }) };
}

// --- Garantia manual (gerente/master) --------------------------------

async function alterarGarantiaManual(executor, {
  id_empresa, id_os, visibility, ator_id, acao, motivo, os_garantia_origem_id
}) {
  const exec = makeExec(executor);
  const order = await travarOS(exec, { id_empresa, id_os, visibility });
  if (!order) return { error: 'not-found' };
  if (STATUS_TERMINAIS.includes(order.status)) return { error: 'terminal' };
  if (!['remover', 'marcar'].includes(acao)) {
    return { error: 'validation', message: "Ação inválida (use 'remover' ou 'marcar')." };
  }
  const motivoTexto = String(motivo || '').trim();
  if (!motivoTexto) {
    return { error: 'validation', message: 'Informe o motivo da alteração de garantia.' };
  }

  const itens = await carregarItens(exec, { id_empresa, id_os });
  const valorPecas = somarPecas(itens);
  const maoAtual = maoDeObraDerivada(order, valorPecas);

  let origem = null;
  if (acao === 'remover') {
    if (!Number(order.garantia)) return { error: 'garantia-inexistente' };
    await run(exec,
      `UPDATE ordens_servico SET garantia = ?, os_garantia_origem_id = ?
        WHERE id_os = ? AND id_empresa = ?`,
      [0, null, id_os, id_empresa]);
    // Mão de obra permanece como está (0, se era garantia) até editar.
    const totais = calcularTotais({
      maoDeObra: maoAtual, valorPecas, desconto: order.valor_desconto, garantia: 0
    });
    await sincronizarTotais(exec, { id_empresa, id_os, totais });
  } else {
    if (os_garantia_origem_id) {
      const rows = await select(exec,
        `SELECT id_os, numero_os, id_cliente, status, data_fim_garantia, concluida_em
           FROM ordens_servico
          WHERE id_os = ? AND id_empresa = ? AND excluida_em IS NULL`,
        [os_garantia_origem_id, id_empresa]);
      origem = rows[0] || null;
      if (!origem || Number(origem.id_os) === Number(id_os)
        || origem.status !== 'Concluída'
        || Number(origem.id_cliente) !== Number(order.id_cliente)) {
        return { error: 'origem-invalida' };
      }
    } else {
      origem = await buscarOrigemGarantia(exec, {
        id_empresa,
        id_cliente: order.id_cliente,
        numero_serie: order.equipamento_identificador,
        excluir_id_os: id_os
      });
      if (!origem) return { error: 'origem-obrigatoria' };
    }
    await run(exec,
      `UPDATE ordens_servico SET garantia = ?, os_garantia_origem_id = ?
        WHERE id_os = ? AND id_empresa = ?`,
      [1, origem.id_os, id_os, id_empresa]);
    const totais = calcularTotais({
      maoDeObra: maoAtual, valorPecas, desconto: order.valor_desconto, garantia: 1
    });
    await sincronizarTotais(exec, { id_empresa, id_os, totais });
  }

  const texto = acao === 'remover'
    ? `[Garantia] Removida manualmente pelo gerente. Motivo: ${motivoTexto}`
    : `[Garantia] Marcada manualmente pelo gerente (origem: OS #${origem.numero_os}). Motivo: ${motivoTexto}`;
  await run(exec,
    `INSERT INTO comentarios_os (id_empresa, id_os, id_usuario, texto)
     VALUES (?, ?, ?, ?)`,
    [id_empresa, id_os, ator_id, texto.slice(0, 4000)]);

  return {
    ok: true,
    acao,
    origem: origem ? { id_os: origem.id_os, numero_os: origem.numero_os } : null,
    payload: await carregarPayloadItens(exec, { id_empresa, id_os })
  };
}

module.exports = {
  STATUS_TERMINAIS,
  normalizarIdentificador,
  identificadorValido,
  estoqueHabilitado,
  calcularTotais,
  resolverTotaisCriacao,
  resolverTotaisEdicao,
  decidirDataFimGarantia,
  reservaStatusExibido,
  formatarData,
  travarOS,
  carregarItens,
  carregarPayloadItens,
  somarPecas,
  maoDeObraDerivada,
  buscarOrigemGarantia,
  aplicarTransicaoEstoque,
  liberarReservasOS,
  vincularPeca,
  atualizarItemPeca,
  removerItemPeca,
  alterarGarantiaManual,
  sincronizarTotais,
  sincronizarColunasTotaisSeExistirem,
  limparCacheColunasTotais
};
