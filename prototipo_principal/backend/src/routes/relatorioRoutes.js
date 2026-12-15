const express = require('express');
const db = require('../db/database');
const { authMiddleware, requireRoles } = require('../middleware/auth');
const { requireActiveSubscription, requireFeature } = require('../middleware/subscription');
const { getOrderVisibilityFilter } = require('../services/orderVisibility');

// Relatórios avançados (PDF/Excel) são do plano avançado, conforme a
// documentação comercial. Antes a tela montava o relatório a partir das
// rotas operacionais (clientes/OS), então o Básico exportava igual.
// Agora os dados do relatório vêm daqui e o backend recusa o Básico —
// as rotas operacionais continuam liberadas, são o essencial do plano.
const router = express.Router();
router.use(authMiddleware, requireActiveSubscription, requireFeature('relatorios'));

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return year >= 1000
    && date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

const selectOrders = `SELECT o.*,
                             o.equipamento_marca AS marca,
                             o.equipamento_modelo AS modelo,
                             o.equipamento_identificador AS numero_serie,
                             o.subtotal AS valor_total,
                             o.relato AS relato_problema,
                             DATE(o.aberta_em) AS data_abertura,
                             DATE(o.concluida_em) AS data_fechamento,
                             DATE(o.concluida_em) AS data_conclusao,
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

router.get('/os', requireRoles('Admin', 'Tecnico'), async (req, res) => {
  const dataInicio = req.query.data_inicio ? String(req.query.data_inicio) : '';
  const dataFim = req.query.data_fim ? String(req.query.data_fim) : '';
  if ((dataInicio && !isValidDate(dataInicio)) || (dataFim && !isValidDate(dataFim))) {
    return res.status(400).json({ message: 'Informe um período de datas válido.' });
  }
  if (dataInicio && dataFim && dataInicio > dataFim) {
    return res.status(400).json({ message: 'A data inicial não pode ser posterior à data final.' });
  }
  const visibility = getOrderVisibilityFilter(req.user, 'o');
  const conditions = ['o.id_empresa = ?', 'o.excluida_em IS NULL'];
  const values = [req.user.id_empresa];
  if (dataInicio) {
    conditions.push('o.aberta_em >= ?');
    values.push(`${dataInicio} 00:00:00`);
  }
  if (dataFim) {
    conditions.push('o.aberta_em < DATE_ADD(?, INTERVAL 1 DAY)');
    values.push(dataFim);
  }
  values.push(...visibility.values);
  const ordens = await db.query(
    `${selectOrders}
      WHERE ${conditions.join(' AND ')}${visibility.sql}
      ORDER BY o.aberta_em DESC, o.id_os DESC`,
    values
  );
  const clientes = await db.query(
    `SELECT id_cliente, CAST(id_cliente AS CHAR) AS codigo, nome AS nome_completo
       FROM clientes
      WHERE id_empresa = ? AND ativo::text IN ('1', 'true')
      ORDER BY nome`,
    [req.user.id_empresa]
  );
  res.json({
    ordens: ordens.map(row => ({
      ...row,
      cliente: row.cliente_id
        ? { id_cliente: row.cliente_id, nome_completo: row.cliente_nome }
        : null,
      tecnico: row.tecnico_nome
        ? { id_tecnico: row.id_tecnico_responsavel, nome: row.tecnico_nome }
        : null
    })),
    clientes
  });
});

router.get('/estoque', requireRoles('Admin', 'Tecnico'), async (req, res) => {
  const pecas = await db.query(
    `SELECT i.id_peca, i.id_empresa, i.nome AS nome_peca, i.categoria,
            i.preco_venda, i.custo_unitario AS preco_custo_atual,
            i.saldo_disponivel AS quantidade_estoque,
            i.saldo_fisico, i.saldo_reservado, i.estoque_minimo,
            i.id_fornecedor, f.nome AS fornecedor_nome, i.ativo
       FROM itens_estoque i
       LEFT JOIN fornecedores f
         ON f.id_empresa = i.id_empresa AND f.id_fornecedor = i.id_fornecedor
      WHERE i.id_empresa = ? AND i.ativo::text IN ('1', 'true')
      ORDER BY i.nome`,
    [req.user.id_empresa]
  );
  const giro = await db.query(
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
  res.json({ pecas, giro });
});

router.get('/tecnicos', requireRoles('Admin', 'Tecnico'), async (req, res) => {
  // Produtividade agregada no servidor; técnico só enxerga a própria
  // linha (antes o filtro era só na tela).
  const rows = await db.query(
    `SELECT f.id_funcionario AS id, u.nome,
            COUNT(o.id_os) AS atribuidas,
            COALESCE(SUM(CASE WHEN o.status = 'Concluída' THEN 1 ELSE 0 END), 0) AS concluidas
       FROM funcionarios f
       JOIN usuarios u
         ON u.id_empresa = f.id_empresa AND u.id_usuario = f.id_usuario
       LEFT JOIN ordens_servico o
         ON o.id_empresa = f.id_empresa
        AND o.id_tecnico_responsavel = f.id_funcionario
        AND o.excluida_em IS NULL
      WHERE f.id_empresa = ? AND f.ativo::text IN ('1', 'true')
        AND u.perfil = 'TECNICO'
      GROUP BY f.id_funcionario, u.nome
      ORDER BY u.nome`,
    [req.user.id_empresa]
  );
  const visiveis = req.user.perfil === 'TECNICO'
    ? rows.filter(row => String(row.id) === String(req.user.id_tecnico))
    : rows;
  res.json({
    tecnicos: visiveis.map(row => ({
      id: row.id,
      nome: row.nome,
      atribuidas: Number(row.atribuidas || 0),
      concluidas: Number(row.concluidas || 0)
    }))
  });
});

module.exports = router;
