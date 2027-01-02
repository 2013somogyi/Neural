const express = require('express');
const db = require('../db/database');
const { authMiddleware, requireRoles } = require('../middleware/auth');
const { requireFeature, requireActiveSubscription } = require('../middleware/subscription');
const { getEmpresaConfig, tenantActorId, ESTOQUE_CONFIG_DEFAULTS } = require('../utils/empresaConfig');
const { ativoDaListagem } = require('../utils/listagemAtivo');
const { isValidText, isValidNonNegativeNumber } = require('../utils/validation');

const router = express.Router();
router.use(authMiddleware, requireActiveSubscription, requireFeature('estoque'));

function isValidId(value) {
  return /^\d+$/.test(String(value)) && Number(value) > 0;
}

function validPrice(value) {
  return value === undefined || isValidNonNegativeNumber(value);
}

const selectParts = `SELECT i.id_peca, i.id_empresa, i.nome AS nome_peca, i.categoria,
                            i.preco_venda, i.custo_unitario AS preco_custo_atual,
                            i.saldo_disponivel AS quantidade_estoque,
                            i.saldo_fisico, i.saldo_reservado, i.estoque_minimo,
                            i.id_fornecedor, f.nome AS fornecedor_nome, i.ativo
                       FROM itens_estoque i
                       LEFT JOIN fornecedores f
                         ON f.id_empresa = i.id_empresa AND f.id_fornecedor = i.id_fornecedor`;

async function supplierIsActive(connection, companyId, supplierId) {
  const [rows] = await connection.execute(
    `SELECT id_fornecedor FROM fornecedores
      WHERE id_fornecedor = ? AND id_empresa = ? AND ativo::text IN ('1', 'true')`,
    [supplierId, companyId]
  );
  return Boolean(rows[0]);
}

router.get('/', requireRoles('Admin', 'Tecnico'), async (req, res) => {
  const active = ativoDaListagem(req);
  const rows = await db.query(
    `${selectParts}
      WHERE i.id_empresa = ?
        AND (i.ativo::text IN ('1', 'true')) = (? = 1)
      ORDER BY i.nome`,
    [req.user.id_empresa, active]
  );
  res.json(rows);
});

// Giro: entradas/saídas dos últimos 90 dias por peça (relatório).
router.get('/giro', requireRoles('Admin', 'Tecnico'), async (req, res) => {
  const rows = await db.query(
    `SELECT i.id_peca,
            COALESCE(SUM(CASE WHEN m.tipo = 'entrada' THEN m.delta ELSE 0 END), 0) AS entradas_90d,
            COALESCE(SUM(CASE WHEN m.tipo = 'saida' THEN -m.delta ELSE 0 END), 0) AS saidas_90d
       FROM itens_estoque i
       LEFT JOIN movimentacoes_estoque m
         ON m.id_empresa = i.id_empresa AND m.id_peca = i.id_peca
        AND m.criada_em >= CURRENT_TIMESTAMP - INTERVAL '90 days'
      WHERE i.id_empresa = ? AND i.ativo::text IN ('1', 'true')
      GROUP BY i.id_peca`,
    [req.user.id_empresa]
  );
  res.json(rows);
});

router.post('/', requireRoles('Tecnico'), async (req, res) => {
  const { nome_peca, categoria, preco_custo_atual, preco_venda, id_fornecedor } = req.body;
  const estoqueCfg = await getEmpresaConfig(db, req.user.id_empresa, 'estoque-compras', ESTOQUE_CONFIG_DEFAULTS);
  const estoqueMinimo = req.body.estoque_minimo === undefined || req.body.estoque_minimo === ''
    ? Number(estoqueCfg.estoqueMinimoGlobal ?? 2)
    : Number(req.body.estoque_minimo);
  if ((req.body.estoque_minimo !== undefined && req.body.estoque_minimo !== ''
      && !isValidNonNegativeNumber(req.body.estoque_minimo))
    || !Number.isInteger(estoqueMinimo) || estoqueMinimo < 0) {
    return res.status(400).json({ message: 'Estoque mínimo deve ser um número inteiro maior ou igual a zero.' });
  }
  if (!nome_peca) return res.status(400).json({ message: 'Nome da peça é obrigatório.' });
  if (!isValidText(nome_peca)
    || (categoria !== undefined && categoria !== null && categoria !== '' && !isValidText(categoria, 100))) {
    return res.status(400).json({ message: 'Há campos com formato ou tamanho inválido.' });
  }
  if (!isValidId(id_fornecedor)) {
    return res.status(400).json({ message: 'Selecione um fornecedor para a peça.' });
  }
  if (!validPrice(preco_custo_atual) || !validPrice(preco_venda)) {
    return res.status(400).json({ message: 'Os preços devem ser maiores ou iguais a zero.' });
  }
  if (req.body.quantidade_estoque !== undefined) {
    return res.status(400).json({ message: 'O saldo só pode ser alterado por movimentação de estoque.' });
  }

  const id = await db.withTransaction(async connection => {
    if (!await supplierIsActive(connection, req.user.id_empresa, id_fornecedor)) return null;
    const [result] = await connection.execute(
      `INSERT INTO itens_estoque
        (id_empresa, id_fornecedor, nome, categoria, custo_unitario, preco_venda, estoque_minimo)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id_empresa,
        id_fornecedor,
        String(nome_peca).trim(),
        String(categoria || '').trim() || null,
        Number(preco_custo_atual || 0),
        Number(preco_venda || 0),
        estoqueMinimo
      ]
    );
    return result.insertId;
  });
  if (!id) return res.status(400).json({ message: 'Fornecedor não encontrado ou inativo nesta empresa.' });
  const rows = await db.query(
    `${selectParts} WHERE i.id_peca = ? AND i.id_empresa = ?`,
    [id, req.user.id_empresa]
  );
  res.status(201).json(rows[0]);
});

router.put('/:id', requireRoles('Tecnico'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Peça não encontrada.' });
  const allowedFields = ['nome_peca', 'categoria', 'id_fornecedor', 'preco_custo_atual', 'preco_venda', 'estoque_minimo'];
  const entries = Object.entries(req.body);
  if (req.body.quantidade_estoque !== undefined) {
    return res.status(400).json({ message: 'O saldo só pode ser alterado por movimentação de estoque.' });
  }
  if (!entries.length || entries.some(([field]) => !allowedFields.includes(field))) {
    return res.status(400).json({ message: 'A solicitação contém campos vazios ou não permitidos.' });
  }
  if (req.body.nome_peca !== undefined && !String(req.body.nome_peca).trim()) {
    return res.status(400).json({ message: 'Nome da peça é obrigatório.' });
  }
  if ((req.body.nome_peca !== undefined && !isValidText(req.body.nome_peca))
    || (req.body.categoria !== undefined && req.body.categoria !== null
      && req.body.categoria !== '' && !isValidText(req.body.categoria, 100))) {
    return res.status(400).json({ message: 'Há campos com formato ou tamanho inválido.' });
  }
  if (!validPrice(req.body.preco_custo_atual) || !validPrice(req.body.preco_venda)) {
    return res.status(400).json({ message: 'Os preços devem ser maiores ou iguais a zero.' });
  }
  if (req.body.estoque_minimo !== undefined
    && (!isValidNonNegativeNumber(req.body.estoque_minimo)
      || !Number.isInteger(Number(req.body.estoque_minimo)) || Number(req.body.estoque_minimo) < 0)) {
    return res.status(400).json({ message: 'Estoque mínimo deve ser um número inteiro maior ou igual a zero.' });
  }

  const columnMap = { nome_peca: 'nome', preco_custo_atual: 'custo_unitario' };
  const updated = await db.withTransaction(async connection => {
    const [existing] = await connection.execute(
      `SELECT id_peca, id_fornecedor FROM itens_estoque
        WHERE id_peca = ? AND id_empresa = ? AND ativo::text IN ('1', 'true')
        FOR UPDATE`,
      [req.params.id, req.user.id_empresa]
    );
    if (!existing[0]) return false;
    if (req.body.id_fornecedor !== undefined
      && String(req.body.id_fornecedor) !== String(existing[0].id_fornecedor || '')
      && !await supplierIsActive(connection, req.user.id_empresa, req.body.id_fornecedor)) {
      return 'invalid-supplier';
    }
    const assignments = entries.map(([field]) => `\`${columnMap[field] || field}\` = ?`);
    const values = entries.map(([, value]) => value === '' ? null : value);
    await connection.execute(
      `UPDATE itens_estoque SET ${assignments.join(', ')}
        WHERE id_peca = ? AND id_empresa = ?`,
      [...values, req.params.id, req.user.id_empresa]
    );
    return true;
  });
  if (updated === 'invalid-supplier') {
    return res.status(400).json({ message: 'Fornecedor não encontrado ou inativo nesta empresa.' });
  }
  if (!updated) return res.status(404).json({ message: 'Peça não encontrada.' });
  const rows = await db.query(
    `${selectParts} WHERE i.id_peca = ? AND i.id_empresa = ?`,
    [req.params.id, req.user.id_empresa]
  );
  res.json(rows[0]);
});

// Movimentação de estoque: entrada/saída/ajuste com registro em
// movimentacoes_estoque. Antes não existia tela nem rota: o saldo
// nascia 0 e nunca mudava, apesar de a tela mandar lançar em
// "Movimentações".
router.post('/:id/movimentacao', requireRoles('Tecnico'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Peça não encontrada.' });
  const tipo = String(req.body.tipo || '');
  const quantidade = isValidNonNegativeNumber(req.body.quantidade)
    ? Number(req.body.quantidade) : NaN;
  const motivo = isValidText(req.body.motivo ?? '', 500)
    ? String(req.body.motivo || '').trim() : '';
  if (!['entrada', 'saida', 'ajuste'].includes(tipo)) {
    return res.status(400).json({ message: 'Tipo de movimentação inválido (entrada, saida ou ajuste).' });
  }
  if (!Number.isInteger(quantidade) || quantidade < 0 || (tipo !== 'ajuste' && quantidade === 0)) {
    return res.status(400).json({ message: 'Informe uma quantidade válida.' });
  }
  if (!motivo) return res.status(400).json({ message: 'Informe o motivo da movimentação.' });
  const custoUnitario = req.body.custo_unitario === undefined || req.body.custo_unitario === ''
    ? null
    : isValidNonNegativeNumber(req.body.custo_unitario)
      ? Number(req.body.custo_unitario) : NaN;
  if (custoUnitario !== null && !validPrice(custoUnitario)) {
    return res.status(400).json({ message: 'Custo unitário inválido.' });
  }
  const cfg = await getEmpresaConfig(db, req.user.id_empresa, 'estoque-compras', ESTOQUE_CONFIG_DEFAULTS);

  const result = await db.withTransaction(async connection => {
    const [rows] = await connection.execute(
      `SELECT id_peca, nome, saldo_fisico, saldo_disponivel, saldo_reservado, custo_unitario, estoque_minimo
         FROM itens_estoque
        WHERE id_peca = ? AND id_empresa = ? AND ativo::text IN ('1', 'true')
        FOR UPDATE`,
      [req.params.id, req.user.id_empresa]
    );
    const peca = rows[0];
    if (!peca) return { error: 'not-found' };
    const anterior = Number(peca.saldo_fisico || 0);
    const posterior = tipo === 'entrada' ? anterior + quantidade
      : tipo === 'saida' ? anterior - quantidade
      : quantidade;
    if (posterior < 0) return { error: 'negative' };
    if (posterior < Number(peca.saldo_reservado || 0)) return { error: 'reserved' };
    const delta = posterior - anterior;
    const reservado = Number(peca.saldo_reservado || 0);
    let novoCusto = Number(peca.custo_unitario || 0);
    if (tipo === 'entrada' && custoUnitario !== null) {
      novoCusto = cfg.metodoCusto === 'ultimo'
        ? custoUnitario
        : Number(((anterior * novoCusto + quantidade * custoUnitario) / Math.max(posterior, 1)).toFixed(2));
    }
    await connection.execute(
      // saldo_disponivel é coluna gerada (físico - reservado): não gravar.
      `UPDATE itens_estoque
          SET saldo_fisico = ?, custo_unitario = ?
        WHERE id_peca = ? AND id_empresa = ?`,
      [posterior, novoCusto, req.params.id, req.user.id_empresa]
    );
    await connection.execute(
      `INSERT INTO movimentacoes_estoque
        (id_empresa, id_peca, id_usuario, tipo, quantidade_anterior, delta, quantidade_posterior, motivo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id_empresa, req.params.id, await tenantActorId((sql, v) => connection.execute(sql, v), req), tipo, anterior, delta, posterior, motivo.slice(0, 500)]
    );
    return { anterior, posterior, nome: peca.nome, estoque_minimo: peca.estoque_minimo };
  });

  if (result.error === 'not-found') return res.status(404).json({ message: 'Peça não encontrada.' });
  if (result.error === 'negative') {
    return res.status(400).json({ message: 'Saldo insuficiente para esta saída.' });
  }
  if (result.error === 'reserved') {
    return res.status(400).json({ message: 'Saldo ficaria abaixo da quantidade reservada.' });
  }
  // Alerta in-app de estoque baixo (Configurações > Notificações).
  if (result.posterior <= Number(result.estoque_minimo || 0)) {
    try {
      const notifCfg = await getEmpresaConfig(db, req.user.id_empresa, 'notificacoes', {});
      if (notifCfg.estoque_baixo?.inApp !== false) {
        const usuarios = await db.query(
          `SELECT id_usuario FROM usuarios
            WHERE id_empresa = ? AND ativo::text IN ('1', 'true') AND perfil IN ('GERENTE', 'MASTER')`,
          [req.user.id_empresa]
        );
        for (const u of usuarios) {
          await db.query(
            `INSERT INTO notificacoes (id_empresa, id_usuario, tipo, referencia_tipo, referencia_id, payload)
             VALUES (?, ?, 'estoque_baixo', 'peca', ?, ?::jsonb)`,
            [req.user.id_empresa, u.id_usuario, req.params.id,
             JSON.stringify({ nome: result.nome, saldo: result.posterior })]
          );
        }
      }
    } catch (error) {
      // Movimentação já commitada: notificação não pode virar erro
      // (o usuário repetiria a movimentação e duplicaria o saldo).
      console.error('Falha ao notificar estoque baixo:', error.message);
    }
  }
  const rows = await db.query(
    `${selectParts} WHERE i.id_peca = ? AND i.id_empresa = ?`,
    [req.params.id, req.user.id_empresa]
  );
  res.json({ message: 'Movimentação registrada.', peca: rows[0], saldo_anterior: result.anterior, saldo_posterior: result.posterior });
});

router.get('/:id/movimentacoes', requireRoles('Tecnico'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Peça não encontrada.' });
  const rows = await db.query(
    `SELECT m.id_movimentacao, m.tipo, m.quantidade_anterior, m.delta,
            m.quantidade_posterior, m.motivo, m.criada_em, u.nome AS usuario
       FROM movimentacoes_estoque m
       LEFT JOIN usuarios u ON u.id_empresa = m.id_empresa AND u.id_usuario = m.id_usuario
      WHERE m.id_empresa = ? AND m.id_peca = ?
      ORDER BY m.criada_em DESC, m.id_movimentacao DESC
      LIMIT 50`,
    [req.user.id_empresa, req.params.id]
  );
  res.json(rows);
});

router.delete('/:id', requireRoles('Admin'), async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(404).json({ message: 'Peça não encontrada.' });
  const result = await db.query(
    `UPDATE itens_estoque SET ativo = ?
      WHERE id_peca = ? AND id_empresa = ? AND ativo::text IN ('1', 'true')`,
    [0, req.params.id, req.user.id_empresa]
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'Peça não encontrada.' });
  res.json({ message: 'Peça inativada com sucesso.' });
});

module.exports = router;
