const express = require('express');
const db = require('../db/database');
const { authMiddleware, requireRoles } = require('../middleware/auth');
const { requireFeature } = require('../middleware/subscription');

const router = express.Router();
router.use(authMiddleware, requireRoles('Gerente'), requireFeature('dashboard'));

router.get('/', async (req, res) => {
  const companyId = req.user.id_empresa;
  const [companies, orders, clients, parts, technicians, monthlyOrders] = await Promise.all([
    db.query(
      `SELECT id_empresa, nome AS nome_juridico, cnpj_normalizado AS cnpj,
              telefone_normalizado AS telefone, email, modelo_estoque
         FROM empresas WHERE id_empresa = ? AND ativo = 1`,
      [companyId]
    ),
    db.query(
      `SELECT COUNT(*) AS qtdOS,
              COALESCE(SUM(CASE WHEN status = 'Concluída' THEN valor_liquido ELSE 0 END), 0) AS faturamentoTotal,
              COALESCE(SUM(CASE WHEN status = 'Concluída'
                AND data_fim_garantia >= CURRENT_DATE THEN 1 ELSE 0 END), 0) AS garantiasAtivas
         FROM ordens_servico
        WHERE id_empresa = ? AND excluida_em IS NULL`,
      [companyId]
    ),
    db.query('SELECT COUNT(*) AS totalClientes FROM clientes WHERE id_empresa = ? AND ativo = 1', [companyId]),
    db.query('SELECT COUNT(*) AS totalPecas FROM itens_estoque WHERE id_empresa = ? AND ativo = 1', [companyId]),
    db.query(
      `SELECT COUNT(*) AS totalTecnicos
         FROM funcionarios f
         JOIN usuarios u ON u.id_empresa = f.id_empresa AND u.id_usuario = f.id_usuario
        WHERE f.id_empresa = ? AND f.ativo = 1 AND u.ativo = 1 AND u.perfil = 'TECNICO'`,
      [companyId]
    ),
    db.query(
      `SELECT DATE_FORMAT(concluida_em, '%Y-%m') AS mes,
              COALESCE(SUM(valor_liquido), 0) AS faturamento,
              COUNT(*) AS osFechadas
         FROM ordens_servico
        WHERE id_empresa = ?
          AND status = 'Concluída'
          AND excluida_em IS NULL
          AND concluida_em >= DATE_FORMAT(DATE_SUB(CURRENT_DATE, INTERVAL 5 MONTH), '%Y-%m-01')
          AND concluida_em < DATE_ADD(LAST_DAY(CURRENT_DATE), INTERVAL 1 DAY)
        GROUP BY DATE_FORMAT(concluida_em, '%Y-%m')
        ORDER BY mes`,
      [companyId]
    )
  ]);

  if (!companies[0]) return res.status(404).json({ message: 'Empresa não encontrada.' });
  const monthParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit'
  }).formatToParts(new Date()).reduce((result, part) => {
    result[part.type] = part.value;
    return result;
  }, {});
  const currentYear = Number(monthParts.year);
  const currentMonth = Number(monthParts.month);
  const monthlyOrdersByMonth = new Map(monthlyOrders.map(row => [row.mes, row]));
  const graficoMensal = Array.from({ length: 6 }, (_, index) => {
    const monthDate = new Date(Date.UTC(currentYear, currentMonth - 6 + index, 1));
    const mes = `${monthDate.getUTCFullYear()}-${String(monthDate.getUTCMonth() + 1).padStart(2, '0')}`;
    const row = monthlyOrdersByMonth.get(mes);
    return {
      mes,
      label: monthDate.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }),
      faturamento: Number(row?.faturamento || 0),
      osFechadas: Number(row?.osFechadas || 0)
    };
  });

  res.json({
    empresa: companies[0],
    faturamentoTotal: orders[0].faturamentoTotal,
    qtdOS: orders[0].qtdOS,
    garantiasAtivas: orders[0].garantiasAtivas,
    totalClientes: clients[0].totalClientes,
    totalPecas: parts[0].totalPecas,
    totalTecnicos: technicians[0].totalTecnicos,
    graficoMensal
  });
});

module.exports = router;
