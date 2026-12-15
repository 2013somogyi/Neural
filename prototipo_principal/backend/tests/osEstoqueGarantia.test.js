const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const svc = require('../src/services/osEstoqueGarantia');
const { splitStatements } = require('../src/db/execute_migration');

// Executor fake em memória com a mesma convenção de
// connection.execute: SELECT -> [rows], escrita -> [{affectedRows,
// insertId}]. Ele interpreta apenas o SQL que o service emite e
// mantém o estado das tabelas envolvidas, para os testes conferirem
// saldo/reserva/movimentação de verdade (não só chamadas).
// "Hoje" fixo para a detecção de garantia ser determinística.
const HOJE = '2026-12-15';

function criarBanco({ colunasTotais = false } = {}) {
  const state = {
    ordens: new Map(),
    pecas: new Map(),
    itens: [],
    reservas: [],
    movimentacoes: [],
    comentarios: [],
    seq: { item: 100, reserva: 200, movimentacao: 300, comentario: 400 }
  };

  function addOS(os) {
    const row = {
      id_empresa: 1, id_cliente: 10, numero_os: os.id_os, status: 'Aberta',
      subtotal: 0, valor_desconto: 0, valor_liquido: 0, desconto_percentual: 0,
      garantia: 0, os_garantia_origem_id: null, equipamento_identificador: null,
      data_fim_garantia: null, prazo_garantia_dias: 90, excluida_em: null,
      id_tecnico_responsavel: null, concluida_em: null,
      ...os
    };
    state.ordens.set(row.id_os, row);
    return row;
  }

  function addPeca(peca) {
    const row = {
      id_empresa: 1, nome: `Peça ${peca.id_peca}`, ativo: 1, preco_venda: 50,
      saldo_fisico: 10, saldo_reservado: 0, ...peca
    };
    state.pecas.set(row.id_peca, row);
    return row;
  }

  function visivel(row, values) {
    if (!row || row.excluida_em) return false;
    // values[2] presente = filtro de visibilidade do técnico.
    if (values.length > 2) {
      return row.id_tecnico_responsavel == null
        || Number(row.id_tecnico_responsavel) === Number(values[2]);
    }
    return true;
  }

  function itensJoin(idEmpresa, idOs, ordenarPorPeca) {
    const rows = state.itens
      .filter(i => i.id_empresa === idEmpresa && i.id_os === idOs && i.tipo === 'PECA')
      .map(i => {
        const peca = state.pecas.get(i.id_peca);
        const reserva = state.reservas.find(
          r => r.id_empresa === i.id_empresa && r.id_item_os === i.id_item_os);
        return {
          id_item_os: i.id_item_os, id_peca: i.id_peca, nome_peca: peca.nome,
          quantidade: i.quantidade, valor_unitario: i.valor_unitario,
          valor_total: i.valor_total, peca_ativo: peca.ativo,
          preco_venda: peca.preco_venda, saldo_fisico: peca.saldo_fisico,
          saldo_reservado: peca.saldo_reservado,
          saldo_disponivel: peca.saldo_fisico - peca.saldo_reservado,
          id_reserva: reserva?.id_reserva || null,
          reserva_status_db: reserva?.status || null,
          reserva_quantidade: reserva?.quantidade ?? null
        };
      });
    rows.sort((a, b) => ordenarPorPeca
      ? (a.id_peca - b.id_peca || a.id_item_os - b.id_item_os)
      : a.id_item_os - b.id_item_os);
    return rows;
  }

  function parseInsert(sql, values) {
    const match = sql.match(/INSERT INTO (\w+) \(([^)]+)\) VALUES \((.+)\)$/i);
    const [, tabela, colunasSql, valoresSql] = match;
    const colunas = colunasSql.split(',').map(c => c.trim());
    const tokens = valoresSql.split(',').map(t => t.trim());
    const row = {};
    let indice = 0;
    colunas.forEach((coluna, i) => {
      const token = tokens[i];
      if (token === '?') row[coluna] = values[indice++];
      else if (token.startsWith("'")) row[coluna] = token.slice(1, -1);
      else row[coluna] = Number(token);
    });
    return { tabela, row };
  }

  function aplicarUpdate(sql, values) {
    const match = sql.match(/UPDATE (\w+) SET (.+?) WHERE (.+)$/i);
    const [, tabela, setSql, whereSql] = match;
    const colunas = [...setSql.matchAll(/(\w+) = \?/g)].map(m => m[1]);
    const atribuicoes = {};
    colunas.forEach((coluna, i) => { atribuicoes[coluna] = values[i]; });
    const resto = values.slice(colunas.length);
    let alvo = null;
    if (tabela === 'ordens_servico') alvo = state.ordens.get(resto[0]);
    if (tabela === 'itens_os') alvo = state.itens.find(i => i.id_item_os === resto[0]);
    if (tabela === 'itens_estoque') alvo = state.pecas.get(resto[0]);
    if (tabela === 'reservas_estoque') {
      alvo = state.reservas.find(r => r.id_reserva === resto[0]);
      if (alvo && whereSql.includes("status = 'ATIVA'") && alvo.status !== 'ATIVA') {
        return [{ affectedRows: 0 }];
      }
    }
    if (!alvo) return [{ affectedRows: 0 }];
    Object.assign(alvo, atribuicoes);
    return [{ affectedRows: 1 }];
  }

  async function executor(sqlBruto, values = []) {
    const sql = sqlBruto.replace(/\s+/g, ' ').trim();

    if (sql.includes('information_schema.columns')) {
      return [colunasTotais
        ? [{ column_name: 'valor_mao_de_obra' }, { column_name: 'valor_pecas' }]
        : []];
    }
    if (sql.includes('garantia_origem_numero') && sql.includes('LEFT JOIN ordens_servico og')) {
      const order = state.ordens.get(values[0]);
      if (!visivel(order, values) || order.id_empresa !== values[1]) return [[]];
      const origem = order.os_garantia_origem_id
        ? state.ordens.get(order.os_garantia_origem_id) : null;
      return [[{ ...order, garantia_origem_numero: origem?.numero_os ?? null }]];
    }
    if (sql.startsWith('SELECT o.*') && sql.includes('FOR UPDATE')) {
      const order = state.ordens.get(values[0]);
      if (!visivel(order, values) || order.id_empresa !== values[1]) return [[]];
      return [[{ ...order }]];
    }
    if (sql.includes("o.status = 'Concluída'")) {
      const [idEmpresa, idCliente, excluirId] = values;
      const rows = [...state.ordens.values()]
        .filter(o => o.id_empresa === idEmpresa && o.id_cliente === idCliente
          && o.status === 'Concluída' && !o.excluida_em
          && o.data_fim_garantia && o.data_fim_garantia >= HOJE
          && o.equipamento_identificador != null
          && (excluirId === undefined || o.id_os !== excluirId))
        .sort((a, b) => String(b.concluida_em).localeCompare(String(a.concluida_em))
          || b.id_os - a.id_os)
        .map(o => ({ ...o }));
      return [rows];
    }
    if (sql.includes('FROM itens_os i')) {
      return [itensJoin(values[0], values[1], sql.includes('FOR UPDATE OF e'))];
    }
    if (sql.startsWith('SELECT id_peca, nome, ativo')) {
      const peca = state.pecas.get(values[0]);
      if (!peca || peca.id_empresa !== values[1]) return [[]];
      return [[{
        ...peca, saldo_disponivel: peca.saldo_fisico - peca.saldo_reservado
      }]];
    }
    if (sql.startsWith('SELECT id_os, numero_os, id_cliente, status')) {
      const order = state.ordens.get(values[0]);
      if (!order || order.id_empresa !== values[1] || order.excluida_em) return [[]];
      return [[{ ...order }]];
    }
    if (sql.startsWith('INSERT INTO')) {
      const { tabela, row } = parseInsert(sql, values);
      if (tabela === 'itens_os') {
        row.id_item_os = ++state.seq.item;
        state.itens.push(row);
        return [{ affectedRows: 1, insertId: row.id_item_os }];
      }
      if (tabela === 'reservas_estoque') {
        row.id_reserva = ++state.seq.reserva;
        state.reservas.push(row);
        return [{ affectedRows: 1, insertId: row.id_reserva }];
      }
      if (tabela === 'movimentacoes_estoque') {
        row.id_movimentacao = ++state.seq.movimentacao;
        state.movimentacoes.push(row);
        return [{ affectedRows: 1, insertId: row.id_movimentacao }];
      }
      if (tabela === 'comentarios_os') {
        row.id_comentario = ++state.seq.comentario;
        state.comentarios.push(row);
        return [{ affectedRows: 1, insertId: row.id_comentario }];
      }
      throw new Error(`INSERT não suportado no fake: ${sql}`);
    }
    if (sql.startsWith('UPDATE')) return aplicarUpdate(sql, values);
    if (sql.startsWith('DELETE FROM reservas_estoque')) {
      state.reservas = state.reservas.filter(
        r => !(r.id_empresa === values[0] && r.id_item_os === values[1]));
      return [{ affectedRows: 1 }];
    }
    if (sql.startsWith('DELETE FROM itens_os')) {
      state.itens = state.itens.filter(
        i => !(i.id_empresa === values[0] && i.id_item_os === values[1]));
      return [{ affectedRows: 1 }];
    }
    throw new Error(`SQL não suportado no fake: ${sql}`);
  }

  return { state, executor, addOS, addPeca };
}

test.beforeEach(() => svc.limparCacheColunasTotais());

// Simula a rota: efeito de estoque e, se ok, grava o novo status.
async function transicionar(banco, os, statusNovo) {
  const resultado = await svc.aplicarTransicaoEstoque(banco.executor, {
    id_empresa: 1, id_os: os.id_os, numero_os: os.numero_os, ator_id: 7,
    statusAnterior: os.status, statusNovo
  });
  if (!resultado.error) os.status = statusNovo;
  return resultado;
}

async function vincular(banco, os, idPeca, quantidade, extras = {}) {
  const resultado = await svc.vincularPeca(banco.executor, {
    id_empresa: 1, id_os: os.id_os, estoque_habilitado: true,
    id_peca: idPeca, quantidade, ...extras
  });
  assert.equal(resultado.error, undefined, JSON.stringify(resultado));
  return resultado.payload;
}

test('reserva todas as peças ao entrar em atendimento', async () => {
  const banco = criarBanco();
  const os = banco.addOS({ id_os: 1, status: 'Aprovada', subtotal: 100, valor_liquido: 100 });
  banco.addPeca({ id_peca: 1, nome: 'Tela', preco_venda: 200, saldo_fisico: 5 });
  banco.addPeca({ id_peca: 2, nome: 'Bateria', preco_venda: 80, saldo_fisico: 3 });

  let payload = await vincular(banco, os, 1, 2);
  assert.equal(payload.itens[0].reserva_status, 'AGUARDANDO_ATENDIMENTO');
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 0);
  payload = await vincular(banco, os, 2, 1);
  assert.equal(payload.valor_mao_de_obra, 100);
  assert.equal(payload.valor_pecas, 480);
  assert.equal(payload.valor_total, 580);

  const resultado = await transicionar(banco, os, 'Em Atendimento');
  assert.equal(resultado.ok, true);
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 2);
  assert.equal(banco.state.pecas.get(2).saldo_reservado, 1);
  assert.deepEqual(banco.state.reservas.map(r => r.status), ['ATIVA', 'ATIVA']);

  payload = await svc.carregarPayloadItens(banco.executor, { id_empresa: 1, id_os: 1 });
  assert.deepEqual(payload.itens.map(i => i.reserva_status), ['RESERVADA', 'RESERVADA']);
  assert.equal(payload.itens[0].saldo_disponivel, 3);
});

test('saldo insuficiente na entrada em atendimento não reserva nada (sem parcial)', async () => {
  const banco = criarBanco();
  const os = banco.addOS({ id_os: 1, status: 'Aprovada' });
  banco.addPeca({ id_peca: 1, nome: 'Tela', saldo_fisico: 5 });
  banco.addPeca({ id_peca: 2, nome: 'Placa', saldo_fisico: 1 });
  await vincular(banco, os, 1, 2);
  await vincular(banco, os, 2, 3);

  const resultado = await transicionar(banco, os, 'Em Atendimento');
  assert.equal(resultado.error, 'insufficient-stock');
  assert.equal(resultado.code, 'INSUFFICIENT_STOCK');
  assert.equal(resultado.nome_peca, 'Placa');
  assert.equal(resultado.solicitado, 3);
  assert.equal(resultado.disponivel, 1);
  // Status não muda e nenhuma peça foi reservada.
  assert.equal(os.status, 'Aprovada');
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 0);
  assert.equal(banco.state.pecas.get(2).saldo_reservado, 0);
  assert.equal(banco.state.reservas.length, 0);
});

test('libera reserva ao aguardar peças, ao cancelar e ao remover item', async () => {
  const banco = criarBanco();
  const os = banco.addOS({ id_os: 1, status: 'Aprovada' });
  banco.addPeca({ id_peca: 1, nome: 'Tela', saldo_fisico: 5 });
  await vincular(banco, os, 1, 2);
  await transicionar(banco, os, 'Em Atendimento');
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 2);

  await transicionar(banco, os, 'Aguardando Peças');
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 0);
  assert.equal(banco.state.reservas[0].status, 'LIBERADA');
  let payload = await svc.carregarPayloadItens(banco.executor, { id_empresa: 1, id_os: 1 });
  assert.equal(payload.itens[0].reserva_status, 'AGUARDANDO_ATENDIMENTO');

  // Volta ao atendimento (re-reserva) e cancela: libera de novo.
  await transicionar(banco, os, 'Em Atendimento');
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 2);
  await transicionar(banco, os, 'Cancelada');
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 0);
  payload = await svc.carregarPayloadItens(banco.executor, { id_empresa: 1, id_os: 1 });
  assert.equal(payload.itens[0].reserva_status, 'LIBERADA');

  // Remover item durante o atendimento libera a reserva da linha.
  const os2 = banco.addOS({ id_os: 2, status: 'Em Atendimento', subtotal: 150, valor_liquido: 150 });
  await vincular(banco, os2, 1, 3);
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 3);
  const itemId = banco.state.itens.find(i => i.id_os === 2).id_item_os;
  const removido = await svc.removerItemPeca(banco.executor, {
    id_empresa: 1, id_os: 2, id_item_os: itemId
  });
  assert.equal(removido.error, undefined);
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 0);
  assert.equal(removido.payload.itens.length, 0);
  assert.equal(removido.payload.valor_total, 150);
});

test('concluir baixa físico e reservado uma única vez, com movimentação rastreável', async () => {
  const banco = criarBanco();
  const os = banco.addOS({ id_os: 1, numero_os: 42, status: 'Aprovada' });
  banco.addPeca({ id_peca: 1, nome: 'Tela', saldo_fisico: 5 });
  await vincular(banco, os, 1, 2);
  await transicionar(banco, os, 'Em Atendimento');

  const resultado = await transicionar(banco, os, 'Concluída');
  assert.equal(resultado.ok, true);
  const peca = banco.state.pecas.get(1);
  assert.equal(peca.saldo_fisico, 3);
  assert.equal(peca.saldo_reservado, 0);
  assert.equal(banco.state.reservas[0].status, 'BAIXADA');
  assert.equal(banco.state.movimentacoes.length, 1);
  const mov = banco.state.movimentacoes[0];
  assert.equal(mov.tipo, 'saida');
  assert.equal(mov.id_os, 1);
  assert.equal(mov.delta, -2);
  assert.equal(mov.quantidade_anterior, 5);
  assert.equal(mov.quantidade_posterior, 3);
  assert.match(mov.motivo, /OS #42/);

  // Segunda tentativa de baixa não consome de novo.
  const repetido = await svc.aplicarTransicaoEstoque(banco.executor, {
    id_empresa: 1, id_os: 1, numero_os: 42, ator_id: 7,
    statusAnterior: 'Em Atendimento', statusNovo: 'Concluída'
  });
  assert.equal(repetido.error, 'reserva-ausente');
  assert.equal(peca.saldo_fisico, 3);
  assert.equal(banco.state.movimentacoes.length, 1);

  const payload = await svc.carregarPayloadItens(banco.executor, { id_empresa: 1, id_os: 1 });
  assert.equal(payload.itens[0].reserva_status, 'BAIXADA');
});

test('vínculo e alteração durante o atendimento ajustam a reserva pelo delta', async () => {
  const banco = criarBanco();
  const os = banco.addOS({ id_os: 1, status: 'Em Atendimento' });
  banco.addPeca({ id_peca: 1, nome: 'Tela', preco_venda: 200, saldo_fisico: 4 });

  let payload = await vincular(banco, os, 1, 2);
  assert.equal(payload.itens[0].reserva_status, 'RESERVADA');
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 2);

  // Mesma peça de novo: soma na mesma linha e reserva só o delta.
  payload = await vincular(banco, os, 1, 1);
  assert.equal(payload.itens.length, 1);
  assert.equal(payload.itens[0].quantidade, 3);
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 3);

  // Delta maior que o disponível: erro e nada muda.
  const erro = await svc.vincularPeca(banco.executor, {
    id_empresa: 1, id_os: 1, estoque_habilitado: true, id_peca: 1, quantidade: 2
  });
  assert.equal(erro.error, 'insufficient-stock');
  assert.equal(erro.solicitado, 2);
  assert.equal(erro.disponivel, 1);
  assert.equal(banco.state.itens[0].quantidade, 3);
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 3);

  // Reduzir quantidade libera o delta; preço é editável.
  const itemId = banco.state.itens[0].id_item_os;
  const atualizado = await svc.atualizarItemPeca(banco.executor, {
    id_empresa: 1, id_os: 1, id_item_os: itemId, estoque_habilitado: true,
    quantidade: 1, valor_unitario: 150
  });
  assert.equal(atualizado.error, undefined);
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 1);
  assert.equal(atualizado.payload.valor_pecas, 150);
  assert.equal(atualizado.payload.valor_total, 150);
});

test('garantia detectada zera a mão de obra e limita o desconto', async () => {
  const banco = criarBanco();
  banco.addOS({
    id_os: 1, numero_os: 10, status: 'Concluída',
    equipamento_identificador: 'SN-1234-ABCD',
    data_fim_garantia: '2027-02-01', concluida_em: '2026-11-03T12:00:00.000Z'
  });

  // Série com formatação diferente normaliza igual.
  const origem = await svc.buscarOrigemGarantia(banco.executor, {
    id_empresa: 1, id_cliente: 10, numero_serie: 'sn 1234 abcd'
  });
  assert.equal(origem.id_os, 1);
  assert.equal(origem.numero_os, 10);
  assert.equal(origem.data_fim_garantia, '2027-02-01');

  const totais = svc.resolverTotaisCriacao({
    origem, valorMaoInformado: 300, valorDescontoInformado: 50
  });
  assert.equal(totais.garantia, 1);
  assert.equal(totais.os_garantia_origem_id, 1);
  assert.equal(totais.valor_mao_de_obra, 0);
  assert.equal(totais.subtotal, 0);
  assert.equal(totais.valor_desconto, 0);
  assert.equal(totais.valor_liquido, 0);

  // Sem garantia, desconto maior que a mão de obra continua erro;
  // valor_total legado vira mão de obra na criação.
  assert.equal(svc.resolverTotaisCriacao({
    valorTotalInformado: 100, valorDescontoInformado: 150
  }).error, 'discount');
  const legado = svc.resolverTotaisCriacao({
    valorTotalInformado: 100, valorDescontoInformado: 10
  });
  assert.equal(legado.valor_mao_de_obra, 100);
  assert.equal(legado.valor_liquido, 90);
  assert.equal(legado.desconto_percentual, 10);
});

test('fora do prazo, sem série válida ou outro cliente não classifica garantia', async () => {
  const banco = criarBanco();
  banco.addOS({
    id_os: 1, status: 'Concluída', equipamento_identificador: 'ABC12345',
    data_fim_garantia: '2026-12-01', concluida_em: '2026-09-02T12:00:00.000Z'
  });
  banco.addOS({
    id_os: 2, status: 'Concluída', equipamento_identificador: 'SEM SERIE',
    data_fim_garantia: '2027-02-01', concluida_em: '2026-11-03T12:00:00.000Z'
  });
  banco.addOS({
    id_os: 3, status: 'Em Atendimento', equipamento_identificador: 'XYZ98765',
    data_fim_garantia: '2027-02-01'
  });

  const buscar = (idCliente, serie) => svc.buscarOrigemGarantia(banco.executor, {
    id_empresa: 1, id_cliente: idCliente, numero_serie: serie
  });
  assert.equal(await buscar(10, 'ABC12345'), null, 'garantia vencida');
  assert.equal(await buscar(10, 'SEM SERIE'), null, 'placeholder');
  assert.equal(await buscar(10, '0000'), null, 'sequência repetida');
  assert.equal(await buscar(10, 'AB1'), null, 'curta demais');
  assert.equal(await buscar(10, ''), null, 'sem série');
  assert.equal(await buscar(10, 'XYZ98765'), null, 'origem não concluída');
  assert.equal(await buscar(99, 'ABC12345'), null, 'outro cliente');

  assert.equal(svc.identificadorValido('SN-1234'), true);
  assert.equal(svc.identificadorValido('N/A'), false);
  assert.equal(svc.normalizarIdentificador('sn-1234 ab'), 'SN1234AB');
});

test('conclusão de OS de garantia preserva o término da origem', () => {
  assert.deepEqual(
    svc.decidirDataFimGarantia({ garantia: 1, origemDataFim: '2027-02-01', prazoDias: 90 }),
    { preservarOrigem: true, data: '2027-02-01' });
  assert.deepEqual(
    svc.decidirDataFimGarantia({ garantia: 0, origemDataFim: '2027-02-01', prazoDias: 90 }),
    { preservarOrigem: false, dias: 90 });
  // Garantia legada sem origem conhecida cai no prazo normal.
  assert.deepEqual(
    svc.decidirDataFimGarantia({ garantia: 1, origemDataFim: null, prazoDias: 30 }),
    { preservarOrigem: false, dias: 30 });
});

test('Básico não vincula nem aumenta, mas baixa/libera reserva existente', async () => {
  const banco = criarBanco();
  const os = banco.addOS({ id_os: 1, status: 'Aprovada' });
  banco.addPeca({ id_peca: 1, nome: 'Tela', saldo_fisico: 5 });

  const bloqueado = await svc.vincularPeca(banco.executor, {
    id_empresa: 1, id_os: 1, estoque_habilitado: false, id_peca: 1, quantidade: 1
  });
  assert.equal(bloqueado.error, 'plan-feature');
  assert.equal(banco.state.itens.length, 0);

  // Vínculo feito no Avançado; depois do downgrade a transição, a
  // baixa e a redução continuam funcionando.
  await vincular(banco, os, 1, 3);
  const itemId = banco.state.itens[0].id_item_os;
  const aumento = await svc.atualizarItemPeca(banco.executor, {
    id_empresa: 1, id_os: 1, id_item_os: itemId,
    estoque_habilitado: false, quantidade: 4
  });
  assert.equal(aumento.error, 'plan-feature');
  const reducao = await svc.atualizarItemPeca(banco.executor, {
    id_empresa: 1, id_os: 1, id_item_os: itemId,
    estoque_habilitado: false, quantidade: 2
  });
  assert.equal(reducao.error, undefined);

  await transicionar(banco, os, 'Em Atendimento');
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 2);
  await transicionar(banco, os, 'Concluída');
  assert.equal(banco.state.pecas.get(1).saldo_fisico, 3);
  assert.equal(banco.state.pecas.get(1).saldo_reservado, 0);
  assert.equal(banco.state.reservas[0].status, 'BAIXADA');

  // estoqueHabilitado espelha requireFeature('estoque').
  assert.equal(svc.estoqueHabilitado({ perfil: 'GERENTE', plano: 'BASICO', empresa: { modelo_estoque: 'Com Estoque' } }), false);
  assert.equal(svc.estoqueHabilitado({ perfil: 'GERENTE', plano: 'PRO', empresa: { modelo_estoque: 'Com Estoque' } }), true);
  assert.equal(svc.estoqueHabilitado({ perfil: 'GERENTE', plano: 'PRO', empresa: { modelo_estoque: 'Sem Estoque' } }), false);
  assert.equal(svc.estoqueHabilitado({ perfil: 'MASTER', plano: null, empresa: {} }), true);
});

test('totais: mão de obra + peças - desconto, com desconto limitado', async () => {
  const totais = svc.calcularTotais({ maoDeObra: 100, valorPecas: 250.5, desconto: 35.05 });
  assert.equal(totais.subtotal, 350.5);
  assert.equal(totais.valor_liquido, 315.45);
  assert.equal(totais.desconto_percentual, 10);

  // PUT legado: valor_total é o subtotal desejado.
  const edicao = svc.resolverTotaisEdicao({
    valorPecas: 200, maoAtual: 100, descontoAtual: 0, valorTotalInformado: 450
  });
  assert.equal(edicao.valor_mao_de_obra, 250);
  assert.equal(edicao.subtotal, 450);
  assert.equal(svc.resolverTotaisEdicao({
    valorPecas: 200, maoAtual: 100, descontoAtual: 0, valorTotalInformado: 150
  }).error, 'total-menor-que-pecas');
  // Em garantia, total menor que as peças força mão de obra 0.
  const garantia = svc.resolverTotaisEdicao({
    garantia: 1, valorPecas: 200, maoAtual: 0, descontoAtual: 0, valorTotalInformado: 150
  });
  assert.equal(garantia.valor_mao_de_obra, 0);
  assert.equal(garantia.subtotal, 200);
  // Desconto preexistente é limitado quando a mão de obra cai.
  const limitado = svc.resolverTotaisEdicao({
    valorPecas: 0, maoAtual: 100, descontoAtual: 80, valorMaoInformado: 50
  });
  assert.equal(limitado.valor_desconto, 50);
  assert.equal(limitado.valor_liquido, 0);

  // Recálculo ao vincular/remover mantém a mão de obra derivada.
  const banco = criarBanco();
  const os = banco.addOS({
    id_os: 1, status: 'Aberta', subtotal: 100, valor_desconto: 10, valor_liquido: 90
  });
  banco.addPeca({ id_peca: 1, nome: 'Tela', preco_venda: 200, saldo_fisico: 5 });
  let payload = await vincular(banco, os, 1, 1);
  assert.equal(payload.valor_mao_de_obra, 100);
  assert.equal(payload.valor_pecas, 200);
  assert.equal(payload.valor_total, 300);
  assert.equal(payload.valor_desconto, 10);
  assert.equal(payload.valor_liquido, 290);
  assert.equal(os.subtotal, 300);

  const itemId = banco.state.itens[0].id_item_os;
  const removido = await svc.removerItemPeca(banco.executor, {
    id_empresa: 1, id_os: 1, id_item_os: itemId
  });
  payload = removido.payload;
  assert.equal(payload.valor_total, 100);
  assert.equal(payload.valor_liquido, 90);
});

test('garantia manual: marcar zera mão de obra, remover mantém, motivo registrado', async () => {
  const banco = criarBanco();
  banco.addOS({
    id_os: 1, numero_os: 10, status: 'Concluída',
    equipamento_identificador: 'ABC12345', data_fim_garantia: '2027-02-01',
    concluida_em: '2026-11-03T12:00:00.000Z'
  });
  const os = banco.addOS({
    id_os: 2, numero_os: 11, status: 'Aberta',
    equipamento_identificador: 'ABC12345',
    subtotal: 300, valor_desconto: 20, valor_liquido: 280
  });
  banco.addPeca({ id_peca: 1, nome: 'Tela', preco_venda: 200, saldo_fisico: 5 });
  await vincular(banco, os, 1, 1);
  assert.equal(os.subtotal, 500);

  const semMotivo = await svc.alterarGarantiaManual(banco.executor, {
    id_empresa: 1, id_os: 2, ator_id: 7, acao: 'marcar', motivo: ' ',
    os_garantia_origem_id: 1
  });
  assert.equal(semMotivo.error, 'validation');

  const origemOutroCliente = await svc.alterarGarantiaManual(banco.executor, {
    id_empresa: 1, id_os: 2, ator_id: 7, acao: 'marcar', motivo: 'teste',
    os_garantia_origem_id: 2
  });
  assert.equal(origemOutroCliente.error, 'origem-invalida');

  const marcada = await svc.alterarGarantiaManual(banco.executor, {
    id_empresa: 1, id_os: 2, ator_id: 7, acao: 'marcar',
    motivo: 'Cliente retornou com o mesmo defeito', os_garantia_origem_id: 1
  });
  assert.equal(marcada.error, undefined);
  assert.equal(marcada.payload.garantia, 1);
  assert.equal(marcada.payload.garantia_origem_numero, 10);
  assert.equal(marcada.payload.valor_mao_de_obra, 0);
  assert.equal(marcada.payload.valor_total, 200);
  assert.equal(marcada.payload.valor_desconto, 20);
  assert.equal(marcada.payload.valor_liquido, 180);
  assert.equal(banco.state.comentarios.length, 1);
  assert.match(banco.state.comentarios[0].texto, /Marcada manualmente.*OS #10.*mesmo defeito/);

  const removida = await svc.alterarGarantiaManual(banco.executor, {
    id_empresa: 1, id_os: 2, ator_id: 7, acao: 'remover',
    motivo: 'Defeito diferente do original'
  });
  assert.equal(removida.payload.garantia, 0);
  assert.equal(removida.payload.os_garantia_origem_id, null);
  // Mão de obra permanece 0 até alguém editar.
  assert.equal(removida.payload.valor_mao_de_obra, 0);
  assert.equal(removida.payload.valor_total, 200);
  assert.match(banco.state.comentarios[1].texto, /Removida manualmente.*Defeito diferente/);

  const deNovo = await svc.alterarGarantiaManual(banco.executor, {
    id_empresa: 1, id_os: 2, ator_id: 7, acao: 'remover', motivo: 'x'
  });
  assert.equal(deNovo.error, 'garantia-inexistente');
});

test('OS terminal bloqueia itens e garantia manual', async () => {
  const banco = criarBanco();
  const os = banco.addOS({ id_os: 1, status: 'Concluída', garantia: 1 });
  banco.addPeca({ id_peca: 1, nome: 'Tela', saldo_fisico: 5 });

  const vinculo = await svc.vincularPeca(banco.executor, {
    id_empresa: 1, id_os: 1, estoque_habilitado: true, id_peca: 1, quantidade: 1
  });
  assert.equal(vinculo.error, 'terminal');
  const garantia = await svc.alterarGarantiaManual(banco.executor, {
    id_empresa: 1, id_os: 1, ator_id: 7, acao: 'remover', motivo: 'x'
  });
  assert.equal(garantia.error, 'terminal');
  assert.equal(banco.state.itens.length, 0);
});

test('colunas da migration 006 são sincronizadas só quando existem', async () => {
  const sem006 = criarBanco({ colunasTotais: false });
  const osSem = sem006.addOS({ id_os: 1, status: 'Aberta', subtotal: 100, valor_liquido: 100 });
  sem006.addPeca({ id_peca: 1, nome: 'Tela', preco_venda: 200, saldo_fisico: 5 });
  await vincular(sem006, osSem, 1, 1);
  assert.equal(osSem.subtotal, 300);
  assert.equal(osSem.valor_mao_de_obra, undefined);

  svc.limparCacheColunasTotais();
  const com006 = criarBanco({ colunasTotais: true });
  const osCom = com006.addOS({
    id_os: 1, status: 'Aberta', subtotal: 100, valor_liquido: 100,
    valor_mao_de_obra: 100, valor_pecas: 0
  });
  com006.addPeca({ id_peca: 1, nome: 'Tela', preco_venda: 200, saldo_fisico: 5 });
  await vincular(com006, osCom, 1, 1);
  assert.equal(osCom.subtotal, 300);
  assert.equal(osCom.valor_mao_de_obra, 100);
  assert.equal(osCom.valor_pecas, 200);
});

test('migration 006 separa comandos com blocos DO $$ sem quebrar', () => {
  const sql = fs.readFileSync(
    path.join(__dirname, '..', 'src', 'db', 'migrations', '006_garantia_reserva_pecas.sql'),
    'utf8');
  const statements = splitStatements(sql);
  const doBlocks = statements.filter(s => s.startsWith('DO $$'));
  assert.equal(doBlocks.length, 2);
  assert.ok(doBlocks.every(s => s.endsWith('END $$')));
  assert.ok(statements.some(s => s.includes('CREATE UNIQUE INDEX IF NOT EXISTS uq_itens_os_peca')));
});
