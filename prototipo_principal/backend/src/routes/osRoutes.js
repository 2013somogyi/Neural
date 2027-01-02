const express = require('express');
const db = require('../db/database');
const { authMiddleware, requireRoles } = require('../middleware/auth');
const { getOrderVisibilityFilter } = require('../services/orderVisibility');
const { requireActiveSubscription, requireFeature } = require('../middleware/subscription');
const { PLANS } = require('../config/plans');
const { saoPauloMonthBounds } = require('../utils/monthlyUsage');
const { isValidText, isValidNonNegativeNumber } = require('../utils/validation');
const { getEmpresaConfig, tenantActorId, notifyInApp, OS_CONFIG_DEFAULTS, FINANCEIRO_CONFIG_DEFAULTS } = require('../utils/empresaConfig');
const {
  STATUS_TERMINAIS,
  normalizarIdentificador,
  estoqueHabilitado,
  resolverTotaisCriacao,
  resolverTotaisEdicao,
  decidirDataFimGarantia,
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
  sincronizarColunasTotaisSeExistirem
} = require('../services/osEstoqueGarantia');

const router = express.Router();
router.use(authMiddleware, requireActiveSubscription);

// valor_pecas/valor_mao_de_obra são calculados (subtotal + itens_os),
// nunca lidos das colunas-cache da migration 006: assim a API é a
// mesma antes e depois da 006. Os aliases vêm depois de o.* para
// prevalecerem caso as colunas existam na tabela.
const selectOrders = `SELECT o.*,
                             o.equipamento_marca AS marca,
                             o.equipamento_modelo AS modelo,
                             o.equipamento_identificador AS numero_serie,
                             o.subtotal AS valor_total,
                             ip.total AS valor_pecas,
                             GREATEST(o.subtotal - ip.total, 0) AS valor_mao_de_obra,
                             og.numero_os AS garantia_origem_numero,
                             o.relato AS relato_problema,
                             DATE(o.aberta_em) AS data_abertura,
                             DATE(o.concluida_em) AS data_fechamento,
                             DATE(o.concluida_em) AS data_conclusao,
                             (o.excluida_em IS NULL) AS ativo,
                             c.nome AS cliente_nome,
                             c.id_cliente AS cliente_id,
                             f.id_funcionario AS id_tecnico_responsavel,
                             t.nome AS tecnico_nome
                        FROM ordens_servico o
                        JOIN clientes c
                          ON c.id_empresa = o.id_empresa AND c.id_cliente = o.id_cliente
                        LEFT JOIN funcionarios f
                          ON f.id_empresa = o.id_empresa
                         AND f.id_funcionario = o.id_tecnico_responsavel
                        LEFT JOIN usuarios t
                          ON t.id_empresa = f.id_empresa AND t.id_usuario = f.id_usuario
                        LEFT JOIN ordens_servico og
                          ON og.id_empresa = o.id_empresa
                         AND og.id_os = o.os_garantia_origem_id
                        LEFT JOIN LATERAL (
                          SELECT COALESCE(SUM(i.valor_total), 0) AS total
                            FROM itens_os i
                           WHERE i.id_empresa = o.id_empresa
                             AND i.id_os = o.id_os AND i.tipo = 'PECA'
                        ) ip ON true`;

const allowedUpdateFields = [
  'id_tecnico_responsavel', 'tipo_documento', 'status', 'prioridade',
  'equipamento_tipo', 'marca', 'modelo', 'numero_serie',
  'condicoes_equipamento', 'acessorios', 'observacoes_tecnico',
  'local_atendimento', 'data_aprovacao', 'data_agendamento',
  'valor_total', 'valor_mao_de_obra', 'valor_desconto', 'prazo_garantia_dias',
  'termo_garantia', 'assinatura_cliente_url', 'data_assinatura'
];

const validStatuses = [
  'Aberta', 'Em Orçamento', 'Aprovada', 'Em Atendimento',
  'Aguardando Peças', 'Concluída', 'Cancelada'
];
const allowedTransitions = {
  'Aberta': ['Em Orçamento', 'Cancelada'],
  'Em Orçamento': ['Aprovada', 'Cancelada'],
  'Aprovada': ['Em Atendimento', 'Cancelada'],
  'Em Atendimento': ['Aguardando Peças', 'Concluída', 'Cancelada'],
  'Aguardando Peças': ['Em Atendimento', 'Cancelada'],
  'Concluída': [],
  'Cancelada': []
};

function isValidId(value) {
  return /^\d+$/.test(String(value)) && Number(value) > 0;
}

function isValidMoney(value) {
  // null continua significando "não informado" nos valores da OS.
  return value === null || isValidNonNegativeNumber(value);
}

// Campos de texto da OS e tamanho das colunas: tipo errado (objeto,
// array, booleano) ou texto gigante é 400, não "[object Object]"
// gravado nem erro interno do banco.
const osTextFieldMax = {
  equipamento_tipo: 100, marca: 100, modelo: 100, numero_serie: 100,
  relato_problema: 5000, condicoes_equipamento: 5000, acessorios: 5000,
  observacoes_tecnico: 5000, local_atendimento: 255,
  termo_garantia: 5000, assinatura_cliente_url: 5000
};

function hasInvalidOsTextField(body, fields) {
  return fields.some(field => body[field] !== undefined
    && body[field] !== null && body[field] !== ''
    && !isValidText(body[field], osTextFieldMax[field] || 255));
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return year >= 1000
    && date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function mapOrder(row) {
  return {
    ...row,
    cliente: row.cliente_id ? {
      id_cliente: row.cliente_id,
      nome_completo: row.cliente_nome
    } : null,
    tecnico: row.tecnico_nome ? {
      id_tecnico: row.id_tecnico_responsavel,
      nome: row.tecnico_nome
    } : null
  };
}

async function validateTechnician(connection, companyId, technicianId) {
  const [rows] = await connection.execute(
    `SELECT f.id_funcionario
       FROM funcionarios f
       JOIN usuarios u
         ON u.id_empresa = f.id_empresa AND u.id_usuario = f.id_usuario
      WHERE f.id_funcionario = ? AND f.id_empresa = ?
        AND f.ativo::text IN ('1', 'true')
        AND u.ativo::text IN ('1', 'true')
        AND u.perfil = 'TECNICO'`,
    [technicianId, companyId]
  );
  return Boolean(rows[0]);
}

// Executor no formato do service osEstoqueGarantia para leituras
// fora de transação (db.query devolve só as linhas).
const readExecutor = (sql, values) => db.query(sql, values).then(rows => [rows]);

function roundMoney(value) {
  return Number(Number(value).toFixed(2));
}

// Traduz o objeto de erro do service para HTTP. Retorna true se
// respondeu (o chamador deve encerrar o handler).
function respondServiceError(req, res, result) {
  if (!result || !result.error) return false;
  switch (result.error) {
    case 'not-found':
      res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
      return true;
    case 'item-not-found':
      res.status(404).json({ message: 'Item não encontrado nesta OS.' });
      return true;
    case 'peca-not-found':
      res.status(404).json({ message: 'Peça não encontrada.' });
      return true;
    case 'peca-inativa':
      res.status(400).json({
        code: 'PECA_INATIVA',
        message: `A peça "${result.nome_peca}" está inativa e não pode ser vinculada.`
      });
      return true;
    case 'terminal':
      res.status(409).json({
        code: 'OS_TERMINAL',
        message: 'OS concluída ou cancelada não permite alterar valores, itens ou garantia.'
      });
      return true;
    case 'plan-feature':
      res.status(403).json({
        code: 'PLAN_FEATURE_REQUIRED',
        message: "O controle de estoque faz parte do plano avançado. O gerente pode fazer upgrade em Meu perfil > Plano da empresa.",
        feature: 'estoque',
        plano_atual: req.ctx?.plano || 'SEM_PLANO',
        plano_necessario: 'PRO'
      });
      return true;
    case 'insufficient-stock':
      res.status(409).json({
        code: 'INSUFFICIENT_STOCK',
        message: `Saldo insuficiente da peça "${result.nome_peca}": solicitado ${result.solicitado}, disponível ${result.disponivel}.`,
        id_peca: result.id_peca,
        nome_peca: result.nome_peca,
        solicitado: result.solicitado,
        disponivel: result.disponivel,
        peca: {
          id_peca: result.id_peca,
          nome_peca: result.nome_peca,
          solicitado: result.solicitado,
          disponivel: result.disponivel
        }
      });
      return true;
    case 'reserva-ausente':
      res.status(409).json({
        code: 'RESERVA_AUSENTE',
        message: `A peça "${result.nome_peca}" está vinculada sem reserva ativa; a OS não pode ser concluída assim. Volte para Aguardando Peças e retorne ao atendimento para reservar.`,
        id_peca: result.id_peca,
        nome_peca: result.nome_peca
      });
      return true;
    case 'saldo-inconsistente':
      res.status(409).json({
        code: 'SALDO_INCONSISTENTE',
        message: `O saldo da peça "${result.nome_peca}" está inconsistente com a reserva desta OS. Confira o estoque antes de concluir.`,
        id_peca: result.id_peca,
        nome_peca: result.nome_peca
      });
      return true;
    case 'garantia-inexistente':
      res.status(400).json({ message: 'Esta OS não está marcada como garantia.' });
      return true;
    case 'origem-invalida':
      res.status(400).json({ message: 'A OS de origem precisa estar concluída e ser do mesmo cliente.' });
      return true;
    case 'origem-obrigatoria':
      res.status(400).json({ message: 'Informe a OS de origem da garantia (nenhuma origem automática foi encontrada para o número de série).' });
      return true;
    case 'validation':
      res.status(400).json({ message: result.message });
      return true;
    default:
      return false;
  }
}

router.get('/', requireRoles('Admin', 'Tecnico', 'Financeiro'), async (req, res) => {
  const visibility = getOrderVisibilityFilter(req.user, 'o');
  const conditions = ['o.id_empresa = ?', 'o.excluida_em IS NULL'];
  const values = [req.user.id_empresa];
  if (req.query.status) {
    if (!validStatuses.includes(String(req.query.status))) {
      return res.status(400).json({ message: 'Status inválido.' });
    }
    conditions.push('o.status = ?');
    values.push(req.query.status);
  }
  if (req.query.tipo) {
    if (!['OS', 'Orçamento'].includes(String(req.query.tipo))) {
      return res.status(400).json({ message: 'Tipo de documento inválido.' });
    }
    conditions.push('o.tipo_documento = ?');
    values.push(req.query.tipo);
  }
  const dataInicio = req.query.data_inicio ? String(req.query.data_inicio) : '';
  const dataFim = req.query.data_fim ? String(req.query.data_fim) : '';
  if ((dataInicio && !isValidDate(dataInicio)) || (dataFim && !isValidDate(dataFim))) {
    return res.status(400).json({ message: 'Informe um período de datas válido.' });
  }
  if (dataInicio && dataFim && dataInicio > dataFim) {
    return res.status(400).json({ message: 'A data inicial não pode ser posterior à data final.' });
  }
  if (dataInicio) {
    conditions.push('o.aberta_em >= ?');
    values.push(`${dataInicio} 00:00:00`);
  }
  if (dataFim) {
    conditions.push('o.aberta_em < DATE_ADD(?, INTERVAL 1 DAY)');
    values.push(dataFim);
  }
  if (req.query.busca) {
    conditions.push(`(c.nome ILIKE ? OR o.equipamento_tipo ILIKE ?
      OR CAST(o.numero_os AS CHAR) ILIKE ?)`);
    const termo = String(req.query.busca).trim().replace(/[%_\\]/g, '\\$&');
    const search = `%${termo}%`;
    values.push(search, search, search);
  }
  values.push(...visibility.values);
  const rows = await db.query(
    `${selectOrders}
      WHERE ${conditions.join(' AND ')}${visibility.sql}
      ORDER BY o.aberta_em DESC, o.id_os DESC`,
    values
  );
  res.json(rows.map(mapOrder));
});

router.get('/:id/comentarios', requireRoles('Tecnico'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  const visibility = getOrderVisibilityFilter(req.user, 'o');
  const orders = await db.query(
    `SELECT o.id_os
       FROM ordens_servico o
      WHERE o.id_os = ? AND o.id_empresa = ? AND o.excluida_em IS NULL${visibility.sql}`,
    [req.params.id, req.user.id_empresa, ...visibility.values]
  );
  if (!orders[0]) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });

  const comments = await db.query(
    `SELECT c.id_comentario, c.id_os, c.id_usuario, c.texto, c.criado_em,
            u.nome AS autor
       FROM comentarios_os c
       JOIN usuarios u
         ON u.id_empresa = c.id_empresa AND u.id_usuario = c.id_usuario
      WHERE c.id_empresa = ? AND c.id_os = ?
      ORDER BY c.criado_em, c.id_comentario`,
    [req.user.id_empresa, req.params.id]
  );
  res.json(comments);
});

router.post('/:id/comentarios', requireRoles('Tecnico'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  const texto = typeof req.body?.texto === 'string' ? req.body.texto.trim() : '';
  if (!texto || Buffer.byteLength(texto, 'utf8') > 65535) {
    return res.status(400).json({ message: 'O comentário não pode estar vazio ou exceder o tamanho permitido.' });
  }

  const visibility = getOrderVisibilityFilter(req.user, 'o');
  const comment = await db.withTransaction(async connection => {
    const [orders] = await connection.execute(
      `SELECT o.id_os
         FROM ordens_servico o
        WHERE o.id_os = ? AND o.id_empresa = ? AND o.excluida_em IS NULL${visibility.sql}
        FOR UPDATE`,
      [req.params.id, req.user.id_empresa, ...visibility.values]
    );
    if (!orders[0]) return null;

    const [result] = await connection.execute(
      `INSERT INTO comentarios_os (id_empresa, id_os, id_usuario, texto)
       VALUES (?, ?, ?, ?)`,
      [req.user.id_empresa, req.params.id, await tenantActorId((sql, v) => connection.execute(sql, v), req), texto]
    );
    const [rows] = await connection.execute(
      `SELECT c.id_comentario, c.id_os, c.id_usuario, c.texto, c.criado_em,
              u.nome AS autor
         FROM comentarios_os c
         JOIN usuarios u
           ON u.id_empresa = c.id_empresa AND u.id_usuario = c.id_usuario
        WHERE c.id_comentario = ? AND c.id_empresa = ?`,
      [result.insertId, req.user.id_empresa]
    );
    return rows[0];
  });
  if (!comment) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  res.status(201).json(comment);
});

// Verificação de garantia para a tela de criação (dois planos).
// Registrada antes de GET /:id para não colidir com o parâmetro.
router.get('/garantia/verificar', requireRoles('Admin', 'Tecnico'), async (req, res) => {
  if (!isValidId(req.query.id_cliente)) {
    return res.status(400).json({ message: 'Informe o cliente para verificar a garantia.' });
  }
  const origem = await buscarOrigemGarantia(readExecutor, {
    id_empresa: req.user.id_empresa,
    id_cliente: Number(req.query.id_cliente),
    numero_serie: req.query.numero_serie || ''
  });
  if (!origem) return res.json({ em_garantia: false, origem: null });
  return res.json({
    em_garantia: true,
    origem: {
      id_os: origem.id_os,
      numero_os: origem.numero_os,
      data_fim_garantia: origem.data_fim_garantia,
      concluida_em: origem.concluida_em
    }
  });
});

// Itens (peças) da OS. Leitura liberada nos dois planos (Básico lê
// vínculos existentes); vínculo novo exige feature de estoque.
router.get('/:id/itens', requireRoles('Admin', 'Tecnico'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  const payload = await carregarPayloadItens(readExecutor, {
    id_empresa: req.user.id_empresa,
    id_os: Number(req.params.id),
    visibility: getOrderVisibilityFilter(req.user, 'o')
  });
  if (!payload) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  res.json(payload);
});

router.post('/:id/itens', requireRoles('Admin', 'Tecnico'), requireFeature('estoque'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  if (!isValidId(req.body?.id_peca)) {
    return res.status(400).json({ message: 'Informe a peça a vincular.' });
  }
  if ((req.body.quantidade !== undefined && !isValidNonNegativeNumber(req.body.quantidade))
    || (req.body.valor_unitario != null && !isValidNonNegativeNumber(req.body.valor_unitario))) {
    return res.status(400).json({ message: 'Informe quantidade e valor unitário válidos.' });
  }
  const result = await db.withTransaction(connection => vincularPeca(connection, {
    id_empresa: req.user.id_empresa,
    id_os: Number(req.params.id),
    visibility: getOrderVisibilityFilter(req.user, 'o'),
    estoque_habilitado: true,
    id_peca: Number(req.body.id_peca),
    quantidade: req.body.quantidade,
    valor_unitario: req.body.valor_unitario ?? undefined
  }));
  if (respondServiceError(req, res, result)) return;
  res.status(201).json(result.payload);
});

// PUT/DELETE de item sem requireFeature de propósito: no downgrade,
// redução de quantidade, preço e remoção (liberação) são honrados
// no Básico; o service barra só o aumento de quantidade.
router.put('/:id/itens/:itemId', requireRoles('Admin', 'Tecnico'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  if (!isValidId(req.params.itemId)) return res.status(404).json({ message: 'Item não encontrado nesta OS.' });
  const entries = Object.entries(req.body || {});
  if (!entries.length || entries.some(([field]) => !['quantidade', 'valor_unitario'].includes(field))) {
    return res.status(400).json({ message: 'Informe quantidade e/ou valor_unitario do item.' });
  }
  if ((req.body.quantidade !== undefined && !isValidNonNegativeNumber(req.body.quantidade))
    || (req.body.valor_unitario != null && !isValidNonNegativeNumber(req.body.valor_unitario))) {
    return res.status(400).json({ message: 'Informe quantidade e valor unitário válidos.' });
  }
  const result = await db.withTransaction(connection => atualizarItemPeca(connection, {
    id_empresa: req.user.id_empresa,
    id_os: Number(req.params.id),
    id_item_os: Number(req.params.itemId),
    visibility: getOrderVisibilityFilter(req.user, 'o'),
    estoque_habilitado: estoqueHabilitado(req.ctx),
    quantidade: req.body.quantidade,
    valor_unitario: req.body.valor_unitario ?? undefined
  }));
  if (respondServiceError(req, res, result)) return;
  res.json(result.payload);
});

router.delete('/:id/itens/:itemId', requireRoles('Admin', 'Tecnico'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  if (!isValidId(req.params.itemId)) return res.status(404).json({ message: 'Item não encontrado nesta OS.' });
  const result = await db.withTransaction(connection => removerItemPeca(connection, {
    id_empresa: req.user.id_empresa,
    id_os: Number(req.params.id),
    id_item_os: Number(req.params.itemId),
    visibility: getOrderVisibilityFilter(req.user, 'o')
  }));
  if (respondServiceError(req, res, result)) return;
  res.json(result.payload);
});

// Garantia manual: só gerente/master, motivo obrigatório, registrado
// em comentarios_os. Responde o payload de itens mesclado com a OS
// (mapOrder) para a tela atualizar os dois de uma vez.
router.post('/:id/garantia', requireRoles('Admin'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  const { acao, motivo, os_garantia_origem_id } = req.body || {};
  if (!['remover', 'marcar'].includes(acao)) {
    return res.status(400).json({ message: "Ação inválida (use 'remover' ou 'marcar')." });
  }
  if (!isValidText(motivo ?? '', 500) || !String(motivo || '').trim()) {
    return res.status(400).json({ message: 'Informe o motivo da alteração de garantia.' });
  }
  if (os_garantia_origem_id !== undefined && os_garantia_origem_id !== null
    && !isValidId(os_garantia_origem_id)) {
    return res.status(400).json({ message: 'OS de origem inválida.' });
  }
  const result = await db.withTransaction(async connection => alterarGarantiaManual(connection, {
    id_empresa: req.user.id_empresa,
    id_os: Number(req.params.id),
    visibility: getOrderVisibilityFilter(req.user, 'o'),
    ator_id: await tenantActorId((sql, v) => connection.execute(sql, v), req),
    acao,
    motivo,
    os_garantia_origem_id: os_garantia_origem_id ? Number(os_garantia_origem_id) : null
  }));
  if (respondServiceError(req, res, result)) return;
  const rows = await db.query(
    `${selectOrders} WHERE o.id_os = ? AND o.id_empresa = ?`,
    [req.params.id, req.user.id_empresa]
  );
  res.json({ ...mapOrder(rows[0]), ...result.payload });
});

router.get('/:id', requireRoles('Admin', 'Tecnico', 'Financeiro'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  const visibility = getOrderVisibilityFilter(req.user, 'o');
  const rows = await db.query(
    `${selectOrders}
      WHERE o.id_os = ? AND o.id_empresa = ? AND o.excluida_em IS NULL${visibility.sql}`,
    [req.params.id, req.user.id_empresa, ...visibility.values]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  res.json(mapOrder(rows[0]));
});

router.post('/', requireRoles('Admin', 'Tecnico'), async (req, res) => {
  const osConfig = await getEmpresaConfig(db, req.user.id_empresa, 'ordens-servico', OS_CONFIG_DEFAULTS);
  const finConfig = await getEmpresaConfig(db, req.user.id_empresa, 'financeiro', FINANCEIRO_CONFIG_DEFAULTS);
  if (osConfig.numeracaoAutomatica !== false && req.body.numero_os !== undefined) {
    return res.status(400).json({ message: 'A numeração automática está ativada nas Configurações; o número é gerado pelo sistema.' });
  }
  if (osConfig.numeracaoAutomatica === false
    && (!isValidNonNegativeNumber(req.body.numero_os)
      || !Number.isInteger(Number(req.body.numero_os)) || Number(req.body.numero_os) <= 0)) {
    return res.status(400).json({ message: 'Informe o número da OS (numeração manual ativada nas Configurações).' });
  }
  const { id_cliente, equipamento_tipo, relato_problema } = req.body;
  if (!id_cliente || !equipamento_tipo) {
    return res.status(400).json({ message: 'Cliente e equipamento são obrigatórios.' });
  }
  if (hasInvalidOsTextField(req.body,
    ['equipamento_tipo', 'marca', 'modelo', 'numero_serie', 'relato_problema'])) {
    return res.status(400).json({ message: 'Há campos com formato ou tamanho inválido.' });
  }
  if (osConfig.exigirDescricaoProblema !== false && !String(relato_problema || '').trim()) {
    return res.status(400).json({ message: 'O relato do problema é obrigatório (Configurações de OS).' });
  }
  if (osConfig.exigirIdentificacaoEquipamento
    && !String(req.body.numero_serie || '').trim()) {
    return res.status(400).json({ message: 'O número de série do equipamento é obrigatório (Configurações de OS).' });
  }
  if (req.body.prioridade && !['Baixa', 'Média', 'Alta', 'Urgente'].includes(req.body.prioridade)) {
    return res.status(400).json({ message: 'Prioridade inválida.' });
  }
  // valor_mao_de_obra é o campo preferido; valor_total legado é o
  // subtotal (na criação, sem peças, equivale à mão de obra). Se os
  // dois vierem, vale a mão de obra. A conferência desconto x
  // subtotal acontece dentro da transação, depois da detecção de
  // garantia (garantia zera a mão de obra e limita o desconto).
  const valorMaoInformado = req.body.valor_mao_de_obra == null
    ? undefined : roundMoney(req.body.valor_mao_de_obra);
  const valorTotalInformado = req.body.valor_total == null
    ? undefined : roundMoney(req.body.valor_total);
  const valorDesconto = req.body.valor_desconto === undefined ? 0 : roundMoney(req.body.valor_desconto);
  if ((valorMaoInformado !== undefined && !isValidMoney(valorMaoInformado))
    || (valorTotalInformado !== undefined && !isValidMoney(valorTotalInformado))
    || !isValidMoney(valorDesconto)) {
    return res.status(400).json({ message: 'Os valores da OS devem ser maiores ou iguais a zero.' });
  }
  const tipoDocumento = req.body.tipo_documento || 'OS';
  if (valorDesconto > 0 && tipoDocumento === 'Orçamento' && osConfig.permitirDescontoOrcamento === false) {
    return res.status(400).json({ message: 'Descontos em orçamentos estão desativados nas Configurações.' });
  }
  if (valorDesconto > 0 && tipoDocumento === 'OS' && finConfig.permitirDescontoOS === false) {
    return res.status(400).json({ message: 'Descontos em Ordens de Serviço estão desativados nas Configurações.' });
  }
  if (!['OS', 'Orçamento'].includes(req.body.tipo_documento || 'OS')) {
    return res.status(400).json({ message: 'Tipo de documento inválido.' });
  }
  if (req.body.status !== undefined && req.body.status !== 'Aberta') {
    return res.status(400).json({ message: 'Uma nova ordem deve iniciar com status Aberta.' });
  }
  const warrantyDays = req.body.prazo_garantia_dias === undefined || req.body.prazo_garantia_dias === ''
    ? Number(osConfig.garantiaServicoDias ?? 90)
    : Number(req.body.prazo_garantia_dias);
  if ((req.body.prazo_garantia_dias !== undefined && req.body.prazo_garantia_dias !== ''
      && !isValidNonNegativeNumber(req.body.prazo_garantia_dias))
    || !Number.isInteger(warrantyDays) || warrantyDays < 0 || warrantyDays > 365) {
    return res.status(400).json({ message: 'O prazo de garantia deve ficar entre 0 e 365 dias.' });
  }

  const technicianId = req.user.perfil === 'TECNICO'
    ? req.user.id_tecnico
    : (req.body.id_tecnico_responsavel || null);
  const created = await db.withTransaction(async connection => {
    const [clients] = await connection.execute(
      `SELECT id_cliente FROM clientes
        WHERE id_cliente = ? AND id_empresa = ? AND ativo::text IN ('1', 'true')`,
      [id_cliente, req.user.id_empresa]
    );
    if (!clients[0]) return { error: 'client' };
    if (technicianId && !await validateTechnician(connection, req.user.id_empresa, technicianId)) {
      return { error: 'technician' };
    }

    // Garantia automática (dois planos): mesmo cliente + número de
    // série normalizado de OS concluída ainda em garantia.
    const origemGarantia = await buscarOrigemGarantia(connection, {
      id_empresa: req.user.id_empresa,
      id_cliente,
      numero_serie: req.body.numero_serie || ''
    });
    const totais = resolverTotaisCriacao({
      origem: origemGarantia,
      valorMaoInformado,
      valorTotalInformado,
      valorDescontoInformado: valorDesconto
    });
    if (totais.error === 'discount') return { error: 'discount' };

    const [companies] = await connection.execute(
      `SELECT proximo_numero_os
         FROM empresas
        WHERE id_empresa = ? AND ativo::text IN ('1', 'true')
        FOR UPDATE`,
      [req.user.id_empresa]
    );
    if (!companies[0]) return { error: 'company' };
    if (req.ctx.plano === 'BASICO') {
      const { startUtc, endUtc } = saoPauloMonthBounds();
      const [usage] = await connection.execute(
        `SELECT COUNT(*) AS total FROM ordens_servico
          WHERE id_empresa=? AND aberta_em>=? AND aberta_em<?`,
        [req.user.id_empresa, startUtc, endUtc]
      );
      if (Number(usage[0].total) >= PLANS.BASICO.limite_os_mes) {
        return { error: 'plan-limit' };
      }
    }
    let orderNumber = companies[0].proximo_numero_os;
    if (osConfig.numeracaoAutomatica === false) {
      orderNumber = Number(req.body.numero_os);
      const [duplicada] = await connection.execute(
        'SELECT id_os FROM ordens_servico WHERE id_empresa = ? AND numero_os = ?',
        [req.user.id_empresa, orderNumber]
      );
      if (duplicada[0]) return { error: 'numero-duplicado' };
      if (orderNumber >= companies[0].proximo_numero_os) {
        await connection.execute(
          'UPDATE empresas SET proximo_numero_os = ? WHERE id_empresa = ?',
          [orderNumber + 1, req.user.id_empresa]
        );
      }
    } else {
      await connection.execute(
        'UPDATE empresas SET proximo_numero_os = proximo_numero_os + 1 WHERE id_empresa = ?',
        [req.user.id_empresa]
      );
    }

    const [result] = await connection.execute(
      `INSERT INTO ordens_servico
        (id_empresa, numero_os, id_cliente, id_criador, id_tecnico_responsavel,
         tipo_documento, prioridade, status, equipamento_tipo, equipamento_marca,
         equipamento_modelo, equipamento_identificador, relato, prazo_garantia_dias,
         garantia, os_garantia_origem_id,
         subtotal, desconto_percentual, valor_desconto, valor_liquido)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Aberta', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id_empresa,
        orderNumber,
        id_cliente,
        await tenantActorId((sql, v) => connection.execute(sql, v), req),
        technicianId,
        req.body.tipo_documento || 'OS',
        req.body.prioridade || 'Média',
        String(equipamento_tipo).trim(),
        req.body.marca || null,
        req.body.modelo || null,
        req.body.numero_serie || null,
        String(relato_problema || '').trim(),
        warrantyDays,
        totais.garantia,
        totais.os_garantia_origem_id,
        totais.subtotal,
        totais.desconto_percentual,
        totais.valor_desconto,
        totais.valor_liquido
      ]
    );
    await sincronizarColunasTotaisSeExistirem(connection, {
      id_empresa: req.user.id_empresa, id_os: result.insertId, totais
    });
    await connection.execute(
      `INSERT INTO os_historico_status
        (id_empresa, id_os, status_anterior, status_novo, id_usuario_mudou)
       VALUES (?, ?, NULL, 'Aberta', ?)`,
      [req.user.id_empresa, result.insertId,
       await tenantActorId((sql, v) => connection.execute(sql, v), req)]
    );
    return { id_os: result.insertId, numero_os: orderNumber, origemGarantia };
  });

  if (created.error === 'discount') return res.status(400).json({ message: 'O desconto não pode ser maior que o valor total.' });
  if (created.error === 'client') return res.status(404).json({ message: 'Cliente não encontrado.' });
  if (created.error === 'technician') return res.status(404).json({ message: 'Técnico não encontrado.' });
  if (created.error === 'company') return res.status(404).json({ message: 'Empresa não encontrada.' });
  if (created.error === 'numero-duplicado') return res.status(409).json({ message: 'Já existe uma OS com este número nesta empresa.' });
  if (created.error === 'plan-limit') return res.status(403).json({
    code: 'PLAN_LIMIT_REACHED',
    message: 'Você atingiu o limite de 100 OS do plano básico neste mês. O gerente pode fazer upgrade para o plano avançado (OS ilimitadas) em Meu perfil > Plano da empresa.',
    limite: 100,
    usado: 100
  });
  await notifyInApp(db, req.user.id_empresa, 'nova_os', 'os', created.id_os,
    { numero_os: created.numero_os });
  if (created.origemGarantia) {
    await notifyInApp(db, req.user.id_empresa, 'garantia_detectada', 'os', created.id_os, {
      numero_os: created.numero_os,
      os_garantia_origem_id: created.origemGarantia.id_os,
      garantia_origem_numero: created.origemGarantia.numero_os,
      data_fim_garantia: created.origemGarantia.data_fim_garantia
    });
  }
  const rows = await db.query(
    `${selectOrders} WHERE o.id_os = ? AND o.id_empresa = ?`,
    [created.id_os, req.user.id_empresa]
  );
  res.status(201).json(mapOrder(rows[0]));
});

router.put('/:id', requireRoles('Admin', 'Tecnico'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  if (req.body.numero_os !== undefined) {
    return res.status(400).json({ message: 'A numeração da OS é gerada exclusivamente pelo sistema.' });
  }
  const entries = Object.entries(req.body);
  if (!entries.length || entries.some(([field]) => !allowedUpdateFields.includes(field))) {
    return res.status(400).json({ message: 'A solicitação contém campos vazios ou não permitidos.' });
  }
  if (req.user.perfil === 'TECNICO' && entries.some(([field]) => field === 'id_tecnico_responsavel')) {
    return res.status(403).json({ message: 'Técnicos não podem alterar o responsável pela OS.' });
  }
  if (hasInvalidOsTextField(req.body, Object.keys(osTextFieldMax))) {
    return res.status(400).json({ message: 'Há campos com formato ou tamanho inválido.' });
  }
  if ('equipamento_tipo' in req.body && !String(req.body.equipamento_tipo || '').trim()) {
    return res.status(400).json({ message: 'Informe o tipo de equipamento.' });
  }
  if (req.body.status !== undefined && !validStatuses.includes(req.body.status)) {
    return res.status(400).json({ message: 'Status inválido.' });
  }
  if (req.body.tipo_documento !== undefined && !['OS', 'Orçamento'].includes(req.body.tipo_documento)) {
    return res.status(400).json({ message: 'Tipo de documento inválido.' });
  }
  if (req.body.prioridade !== undefined
    && !['Baixa', 'Média', 'Alta', 'Urgente'].includes(req.body.prioridade)) {
    return res.status(400).json({ message: 'Prioridade inválida.' });
  }
  if (req.body.prazo_garantia_dias === null || req.body.prazo_garantia_dias === '') {
    return res.status(400).json({ message: 'Informe o prazo de garantia em dias (0 a 365).' });
  }
  for (const field of ['valor_total', 'valor_mao_de_obra', 'valor_desconto']) {
    if (req.body[field] !== undefined && !isValidMoney(req.body[field])) {
      return res.status(400).json({ message: 'Os valores da OS devem ser maiores ou iguais a zero.' });
    }
    if (req.body.prazo_garantia_dias !== undefined) {
      const warrantyDays = Number(req.body.prazo_garantia_dias);
      if (!isValidNonNegativeNumber(req.body.prazo_garantia_dias)
        || !Number.isInteger(warrantyDays) || warrantyDays < 0 || warrantyDays > 365) {
        return res.status(400).json({ message: 'O prazo de garantia deve ficar entre 0 e 365 dias.' });
      }
    }
  }
  if (req.body.id_tecnico_responsavel && !isValidId(req.body.id_tecnico_responsavel)) {
    return res.status(400).json({ message: 'Técnico responsável inválido.' });
  }

  const visibility = getOrderVisibilityFilter(req.user, 'o');
  const updated = await db.withTransaction(async connection => {
    const order = await travarOS(connection, {
      id_empresa: req.user.id_empresa,
      id_os: Number(req.params.id),
      visibility
    });
    if (!order) return { error: 'not-found' };

    if (req.body.id_tecnico_responsavel
      && String(req.body.id_tecnico_responsavel) !== String(order.id_tecnico_responsavel || '')
      && !await validateTechnician(connection, req.user.id_empresa, req.body.id_tecnico_responsavel)) {
      return { error: 'technician' };
    }

    const nextStatus = req.body.status || order.status;
    if (req.body.status && req.body.status !== order.status
      && !allowedTransitions[order.status].includes(req.body.status)) {
      return { error: 'transition' };
    }

    const itens = await carregarItens(connection, {
      id_empresa: req.user.id_empresa, id_os: Number(req.params.id)
    });
    const valorPecas = somarPecas(itens);
    const maoAtual = maoDeObraDerivada(order, valorPecas);

    // OS terminal: valores, itens e garantia ficam congelados
    // (outros campos, como observações, continuam editáveis).
    // Reenviar os mesmos valores (formulário completo) não bloqueia.
    if (STATUS_TERMINAIS.includes(order.status)) {
      const mexeuValores = (req.body.valor_mao_de_obra != null
          && roundMoney(req.body.valor_mao_de_obra) !== maoAtual)
        || (req.body.valor_total != null
          && roundMoney(req.body.valor_total) !== roundMoney(order.subtotal))
        || (req.body.valor_desconto != null
          && roundMoney(req.body.valor_desconto) !== roundMoney(order.valor_desconto))
        || (req.body.prazo_garantia_dias !== undefined
          && Number(req.body.prazo_garantia_dias) !== Number(order.prazo_garantia_dias))
        || (req.body.numero_serie !== undefined
          && normalizarIdentificador(req.body.numero_serie)
            !== normalizarIdentificador(order.equipamento_identificador));
      if (mexeuValores) return { error: 'terminal' };
    }

    // Trocar o número de série de OS não-terminal sem garantia
    // reavalia a detecção automática (só quando a série muda, para
    // não desfazer uma remoção manual de garantia a cada edição).
    let garantia = Number(order.garantia) ? 1 : 0;
    let origemGarantia = null;
    let garantiaDetectadaAgora = false;
    if (!garantia && !STATUS_TERMINAIS.includes(order.status)
      && req.body.numero_serie !== undefined
      && normalizarIdentificador(req.body.numero_serie)
        !== normalizarIdentificador(order.equipamento_identificador)) {
      origemGarantia = await buscarOrigemGarantia(connection, {
        id_empresa: req.user.id_empresa,
        id_cliente: order.id_cliente,
        numero_serie: req.body.numero_serie,
        excluir_id_os: Number(req.params.id)
      });
      if (origemGarantia) {
        garantia = 1;
        garantiaDetectadaAgora = true;
      }
    }
    const origemId = garantiaDetectadaAgora
      ? origemGarantia.id_os
      : order.os_garantia_origem_id;

    const totais = resolverTotaisEdicao({
      garantia,
      valorPecas,
      maoAtual,
      descontoAtual: Number(order.valor_desconto),
      valorMaoInformado: req.body.valor_mao_de_obra == null
        ? undefined : roundMoney(req.body.valor_mao_de_obra),
      valorTotalInformado: req.body.valor_total == null
        ? undefined : roundMoney(req.body.valor_total),
      valorDescontoInformado: req.body.valor_desconto == null
        ? undefined : roundMoney(req.body.valor_desconto)
    });
    if (totais.error) return { error: totais.error };
    if (totais.valor_desconto > 0) {
      const osCfg = await getEmpresaConfig(db, req.user.id_empresa, 'ordens-servico', OS_CONFIG_DEFAULTS);
      const finCfg = await getEmpresaConfig(db, req.user.id_empresa, 'financeiro', FINANCEIRO_CONFIG_DEFAULTS);
      const tipo = req.body.tipo_documento || order.tipo_documento;
      if (tipo === 'Orçamento' && osCfg.permitirDescontoOrcamento === false) return { error: 'discount-disabled' };
      if (tipo === 'OS' && finCfg.permitirDescontoOS === false) return { error: 'discount-disabled' };
    }

    // Efeito de estoque da transição ANTES de gravar a OS: se faltar
    // saldo, nada foi mutado e o status não muda. Vale em qualquer
    // plano (reserva existente é honrada no downgrade).
    const atorId = await tenantActorId((sql, v) => connection.execute(sql, v), req);
    if (nextStatus !== order.status) {
      const efeito = await aplicarTransicaoEstoque(connection, {
        id_empresa: req.user.id_empresa,
        id_os: Number(req.params.id),
        numero_os: order.numero_os,
        ator_id: atorId,
        statusAnterior: order.status,
        statusNovo: nextStatus
      });
      if (efeito.error) return efeito;
    }

    const columnMap = {
      marca: 'equipamento_marca',
      modelo: 'equipamento_modelo',
      numero_serie: 'equipamento_identificador'
    };
    const assignments = [];
    const values = [];
    for (const [field, value] of entries) {
      if (['status', 'valor_total', 'valor_mao_de_obra', 'valor_desconto'].includes(field)) continue;
      assignments.push(`\`${columnMap[field] || field}\` = ?`);
      values.push(value === '' ? null : value);
    }
    if (garantiaDetectadaAgora) {
      assignments.push('garantia = ?', 'os_garantia_origem_id = ?');
      values.push(1, origemGarantia.id_os);
    }
    if (req.body.status) {
      assignments.push('status = ?');
      values.push(req.body.status);
    }
    if (req.body.status === 'Concluída' && order.status !== 'Concluída') {
      // Garantia preserva o término da origem; OS normal ganha
      // CURRENT_DATE + prazo_garantia_dias.
      let origemDataFim = garantiaDetectadaAgora ? origemGarantia.data_fim_garantia_bruta : null;
      if (garantia && !origemDataFim && origemId) {
        const [origens] = await connection.execute(
          `SELECT data_fim_garantia FROM ordens_servico
            WHERE id_os = ? AND id_empresa = ?`,
          [origemId, req.user.id_empresa]
        );
        origemDataFim = origens[0]?.data_fim_garantia || null;
      }
      const decisao = decidirDataFimGarantia({
        garantia,
        origemDataFim,
        prazoDias: Number(req.body.prazo_garantia_dias ?? order.prazo_garantia_dias)
      });
      assignments.push('concluida_em = CURRENT_TIMESTAMP(6)');
      if (decisao.preservarOrigem) {
        assignments.push('data_fim_garantia = ?');
        values.push(formatarData(decisao.data));
      } else {
        assignments.push('data_fim_garantia = DATE_ADD(CURRENT_DATE, INTERVAL ? DAY)');
        values.push(decisao.dias);
      }
    }
    if (assignments.length) {
      await connection.execute(
        `UPDATE ordens_servico SET ${assignments.join(', ')}
          WHERE id_os = ? AND id_empresa = ?`,
        [...values, req.params.id, req.user.id_empresa]
      );
    }
    // Totais recalculados no servidor sempre que valores ou a
    // classificação de garantia mudam.
    if (!STATUS_TERMINAIS.includes(order.status)
      && (req.body.valor_total != null || req.body.valor_mao_de_obra != null
        || req.body.valor_desconto != null || garantiaDetectadaAgora)) {
      await sincronizarTotais(connection, {
        id_empresa: req.user.id_empresa,
        id_os: Number(req.params.id),
        totais
      });
    }
    let evento = null;
    if (req.body.status && req.body.status !== order.status) {
      evento = req.body.status === 'Concluída' ? 'os_concluida'
        : req.body.status === 'Aprovada' ? 'os_aprovada' : null;
      await connection.execute(
        `INSERT INTO os_historico_status
          (id_empresa, id_os, status_anterior, status_novo, id_usuario_mudou)
         VALUES (?, ?, ?, ?, ?)`,
        [req.user.id_empresa, req.params.id, order.status, req.body.status, atorId]
      );
    }
    return {
      evento,
      numero_os: order.numero_os,
      garantiaDetectada: garantiaDetectadaAgora ? origemGarantia : null
    };
  });

  if (updated.error === 'not-found') return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  if (updated.error === 'technician') return res.status(404).json({ message: 'Técnico não encontrado.' });
  if (updated.error === 'transition') return res.status(400).json({ message: 'Transição de status não permitida.' });
  if (updated.error === 'discount') return res.status(400).json({ message: 'O desconto não pode ser maior que o valor total.' });
  if (updated.error === 'total-menor-que-pecas') return res.status(400).json({ message: 'O valor total não pode ser menor que a soma das peças vinculadas. Ajuste a mão de obra ou remova peças.' });
  if (updated.error === 'discount-disabled') return res.status(400).json({ message: 'Descontos estão desativados nas Configurações para este tipo de documento.' });
  if (respondServiceError(req, res, updated)) return;
  if (updated.evento) {
    await notifyInApp(db, req.user.id_empresa, updated.evento, 'os', req.params.id,
      { numero_os: updated.numero_os, status: req.body.status });
  }
  if (updated.garantiaDetectada) {
    await notifyInApp(db, req.user.id_empresa, 'garantia_detectada', 'os', req.params.id, {
      numero_os: updated.numero_os,
      os_garantia_origem_id: updated.garantiaDetectada.id_os,
      garantia_origem_numero: updated.garantiaDetectada.numero_os,
      data_fim_garantia: updated.garantiaDetectada.data_fim_garantia
    });
  }
  const rows = await db.query(
    `${selectOrders} WHERE o.id_os = ? AND o.id_empresa = ?`,
    [req.params.id, req.user.id_empresa]
  );
  res.json(mapOrder(rows[0]));
});

router.delete('/:id', requireRoles('Admin'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  // Libera reservas ativas e inativa a OS na mesma transação
  // (vale em qualquer plano: liberação é honrada no downgrade).
  const result = await db.withTransaction(async connection => {
    const order = await travarOS(connection, {
      id_empresa: req.user.id_empresa,
      id_os: Number(req.params.id)
    });
    if (!order) return { error: 'not-found' };
    await liberarReservasOS(connection, {
      id_empresa: req.user.id_empresa,
      id_os: Number(req.params.id)
    });
    await connection.execute(
      `UPDATE ordens_servico SET excluida_em = CURRENT_TIMESTAMP(6)
        WHERE id_os = ? AND id_empresa = ? AND excluida_em IS NULL`,
      [req.params.id, req.user.id_empresa]
    );
    return { ok: true };
  });
  if (result.error === 'not-found') return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  res.json({ message: 'Ordem de Serviço inativada com sucesso.' });
});

module.exports = router;
