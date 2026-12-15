const express = require('express');
const db = require('../db/database');
const { authMiddleware, requireRoles } = require('../middleware/auth');
const { getOrderVisibilityFilter } = require('../services/orderVisibility');
const { requireActiveSubscription } = require('../middleware/subscription');
const { PLANS } = require('../config/plans');
const { saoPauloMonthBounds } = require('../utils/monthlyUsage');
const { getEmpresaConfig, tenantActorId, notifyInApp, OS_CONFIG_DEFAULTS, FINANCEIRO_CONFIG_DEFAULTS } = require('../utils/empresaConfig');

const router = express.Router();
router.use(authMiddleware, requireActiveSubscription);

const selectOrders = `SELECT o.*,
                             o.equipamento_marca AS marca,
                             o.equipamento_modelo AS modelo,
                             o.equipamento_identificador AS numero_serie,
                             o.subtotal AS valor_total,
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
                          ON t.id_empresa = f.id_empresa AND t.id_usuario = f.id_usuario`;

const allowedUpdateFields = [
  'id_tecnico_responsavel', 'tipo_documento', 'status', 'prioridade',
  'equipamento_tipo', 'marca', 'modelo', 'numero_serie',
  'condicoes_equipamento', 'acessorios', 'observacoes_tecnico',
  'local_atendimento', 'data_aprovacao', 'data_agendamento',
  'valor_total', 'valor_desconto', 'prazo_garantia_dias',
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
  return Number.isFinite(Number(value)) && Number(value) >= 0;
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
    && (!Number.isInteger(Number(req.body.numero_os)) || Number(req.body.numero_os) <= 0)) {
    return res.status(400).json({ message: 'Informe o número da OS (numeração manual ativada nas Configurações).' });
  }
  const { id_cliente, equipamento_tipo, relato_problema } = req.body;
  if (!id_cliente || !equipamento_tipo) {
    return res.status(400).json({ message: 'Cliente e equipamento são obrigatórios.' });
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
  const valorTotal = req.body.valor_total === undefined ? 0 : Number(Number(req.body.valor_total).toFixed(2));
  const valorDesconto = req.body.valor_desconto === undefined ? 0 : Number(Number(req.body.valor_desconto).toFixed(2));
  if (!isValidMoney(valorTotal) || !isValidMoney(valorDesconto)) {
    return res.status(400).json({ message: 'Os valores da OS devem ser maiores ou iguais a zero.' });
  }
  if (valorDesconto > valorTotal) {
    return res.status(400).json({ message: 'O desconto não pode ser maior que o valor total.' });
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
  if (!Number.isInteger(warrantyDays) || warrantyDays < 0 || warrantyDays > 365) {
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
         subtotal, desconto_percentual, valor_desconto, valor_liquido)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Aberta', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        valorTotal,
        valorTotal > 0 ? Number(((valorDesconto / valorTotal) * 100).toFixed(2)) : 0,
        valorDesconto,
        Number((valorTotal - valorDesconto).toFixed(2))
      ]
    );
    await connection.execute(
      `INSERT INTO os_historico_status
        (id_empresa, id_os, status_anterior, status_novo, id_usuario_mudou)
       VALUES (?, ?, NULL, 'Aberta', ?)`,
      [req.user.id_empresa, result.insertId,
       await tenantActorId((sql, v) => connection.execute(sql, v), req)]
    );
    return { id_os: result.insertId, numero_os: orderNumber };
  });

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
  for (const field of ['valor_total', 'valor_desconto']) {
    if (req.body[field] !== undefined && !isValidMoney(req.body[field])) {
      return res.status(400).json({ message: 'Os valores da OS devem ser maiores ou iguais a zero.' });
    }
    if (req.body.prazo_garantia_dias !== undefined) {
      const warrantyDays = Number(req.body.prazo_garantia_dias);
      if (!Number.isInteger(warrantyDays) || warrantyDays < 0 || warrantyDays > 365) {
        return res.status(400).json({ message: 'O prazo de garantia deve ficar entre 0 e 365 dias.' });
      }
    }
  }
  if (req.body.id_tecnico_responsavel && !isValidId(req.body.id_tecnico_responsavel)) {
    return res.status(400).json({ message: 'Técnico responsável inválido.' });
  }

  const visibility = getOrderVisibilityFilter(req.user, 'o');
  const updated = await db.withTransaction(async connection => {
    const [orders] = await connection.execute(
      `SELECT o.status, o.tipo_documento, o.numero_os, o.subtotal, o.valor_desconto, o.prazo_garantia_dias, o.id_tecnico_responsavel
         FROM ordens_servico o
        WHERE o.id_os = ? AND o.id_empresa = ? AND o.excluida_em IS NULL${visibility.sql}
        FOR UPDATE`,
      [req.params.id, req.user.id_empresa, ...visibility.values]
    );
    const order = orders[0];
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
    const total = req.body.valor_total === undefined ? Number(order.subtotal) : Number(Number(req.body.valor_total).toFixed(2));
    const discount = req.body.valor_desconto === undefined ? Number(order.valor_desconto) : Number(Number(req.body.valor_desconto).toFixed(2));
    if (discount > total) return { error: 'discount' };
    if (discount > 0) {
      const osCfg = await getEmpresaConfig(db, req.user.id_empresa, 'ordens-servico', OS_CONFIG_DEFAULTS);
      const finCfg = await getEmpresaConfig(db, req.user.id_empresa, 'financeiro', FINANCEIRO_CONFIG_DEFAULTS);
      const tipo = req.body.tipo_documento || order.tipo_documento;
      if (tipo === 'Orçamento' && osCfg.permitirDescontoOrcamento === false) return { error: 'discount-disabled' };
      if (tipo === 'OS' && finCfg.permitirDescontoOS === false) return { error: 'discount-disabled' };
    }

    const columnMap = {
      marca: 'equipamento_marca',
      modelo: 'equipamento_modelo',
      numero_serie: 'equipamento_identificador',
      valor_total: 'subtotal'
    };
    const assignments = [];
    const values = [];
    for (const [field, value] of entries) {
      if (field === 'status' || field === 'valor_total' || field === 'valor_desconto') continue;
      assignments.push(`\`${columnMap[field] || field}\` = ?`);
      values.push(value === '' ? null : value);
    }
    if (req.body.valor_total !== undefined || req.body.valor_desconto !== undefined) {
      assignments.push('subtotal = ?', 'desconto_percentual = ?', 'valor_desconto = ?', 'valor_liquido = ?');
      values.push(total, total > 0 ? Number(((discount / total) * 100).toFixed(2)) : 0,
        discount, Number((total - discount).toFixed(2)));
    }
    if (req.body.status) {
      assignments.push('status = ?');
      values.push(req.body.status);
    }
    if (req.body.status === 'Concluída' && order.status !== 'Concluída') {
      const warrantyDays = Number(req.body.prazo_garantia_dias ?? order.prazo_garantia_dias);
      assignments.push(
        'concluida_em = CURRENT_TIMESTAMP(6)',
        'data_fim_garantia = DATE_ADD(CURRENT_DATE, INTERVAL ? DAY)'
      );
      values.push(warrantyDays);
    }
    await connection.execute(
      `UPDATE ordens_servico SET ${assignments.join(', ')}
        WHERE id_os = ? AND id_empresa = ?`,
      [...values, req.params.id, req.user.id_empresa]
    );
    let evento = null;
    if (req.body.status && req.body.status !== order.status) {
      evento = req.body.status === 'Concluída' ? 'os_concluida'
        : req.body.status === 'Aprovada' ? 'os_aprovada' : null;
      await connection.execute(
        `INSERT INTO os_historico_status
          (id_empresa, id_os, status_anterior, status_novo, id_usuario_mudou)
         VALUES (?, ?, ?, ?, ?)`,
        [req.user.id_empresa, req.params.id, order.status, req.body.status,
         await tenantActorId((sql, v) => connection.execute(sql, v), req)]
      );
    }
    return { evento, numero_os: order.numero_os };
  });

  if (updated.error === 'not-found') return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  if (updated.error === 'technician') return res.status(404).json({ message: 'Técnico não encontrado.' });
  if (updated.error === 'transition') return res.status(400).json({ message: 'Transição de status não permitida.' });
  if (updated.error === 'discount') return res.status(400).json({ message: 'O desconto não pode ser maior que o valor total.' });
  if (updated.error === 'discount-disabled') return res.status(400).json({ message: 'Descontos estão desativados nas Configurações para este tipo de documento.' });
  if (updated.evento) {
    await notifyInApp(db, req.user.id_empresa, updated.evento, 'os', req.params.id,
      { numero_os: updated.numero_os, status: req.body.status });
  }
  const rows = await db.query(
    `${selectOrders} WHERE o.id_os = ? AND o.id_empresa = ?`,
    [req.params.id, req.user.id_empresa]
  );
  res.json(mapOrder(rows[0]));
});

router.delete('/:id', requireRoles('Admin'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  const result = await db.query(
    `UPDATE ordens_servico SET excluida_em = CURRENT_TIMESTAMP(6)
      WHERE id_os = ? AND id_empresa = ? AND excluida_em IS NULL`,
    [req.params.id, req.user.id_empresa]
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'Ordem de Serviço não encontrada.' });
  res.json({ message: 'Ordem de Serviço inativada com sucesso.' });
});

module.exports = router;
