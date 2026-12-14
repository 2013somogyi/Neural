const express = require('express');
const db = require('../db/database');
const { authMiddleware, requireRoles } = require('../middleware/auth');
const { requireFeature, requireActiveSubscription } = require('../middleware/subscription');

const router = express.Router();
router.use(authMiddleware, requireActiveSubscription, requireRoles('Admin'), requireFeature('dashboard'));

router.get('/', async (req, res) => {
  const companyId = req.user.id_empresa;
  const [companies, orders, clients, parts, technicians, monthlyOrders, orderStatuses] = await Promise.all([
    db.query(
      `SELECT id_empresa, nome AS nome_juridico, cnpj_normalizado AS cnpj,
              telefone_normalizado AS telefone, email, modelo_estoque
         FROM empresas
        WHERE id_empresa = ? AND ativo::text IN ('1', 'true')`,
      [companyId]
    ),
    db.query(
      `SELECT COUNT(*) AS qtdOS,
              COALESCE(SUM(CASE WHEN status = 'Concluída' AND tipo_documento = 'OS' THEN valor_liquido ELSE 0 END), 0) AS faturamentoTotal,
              COALESCE(SUM(CASE WHEN status = 'Concluída'
                AND data_fim_garantia >= CURRENT_DATE THEN 1 ELSE 0 END), 0) AS garantiasAtivas,
              COALESCE(SUM(CASE WHEN status NOT IN ('Concluída', 'Cancelada') THEN 1 ELSE 0 END), 0) AS osEmAberto,
              COALESCE(SUM(CASE WHEN status = 'Aguardando Peças' THEN 1 ELSE 0 END), 0) AS osAguardandoPecas,
              COALESCE(SUM(CASE WHEN status NOT IN ('Concluída', 'Cancelada')
                AND atualizada_em < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 7 DAY)
                THEN 1 ELSE 0 END), 0) AS osSemAtualizacao
         FROM ordens_servico
        WHERE id_empresa = ? AND excluida_em IS NULL`,
      [companyId]
    ),
    db.query(
      `SELECT COUNT(*) AS totalClientes
         FROM clientes
        WHERE id_empresa = ? AND ativo::text IN ('1', 'true')`,
      [companyId]
    ),
    db.query(
      `SELECT COUNT(*) AS totalPecas,
              COALESCE(SUM(CASE WHEN saldo_disponivel < estoque_minimo THEN 1 ELSE 0 END), 0) AS itensAbaixoMinimo
         FROM itens_estoque
        WHERE id_empresa = ? AND ativo::text IN ('1', 'true')`,
      [companyId]
    ),
    db.query(
      `SELECT COUNT(*) AS totalTecnicos
         FROM funcionarios f
         JOIN usuarios u ON u.id_empresa = f.id_empresa AND u.id_usuario = f.id_usuario
        WHERE f.id_empresa = ?
          AND f.ativo::text IN ('1', 'true')
          AND u.ativo::text IN ('1', 'true')
          AND u.perfil = 'TECNICO'`,
      [companyId]
    ),
    db.query(
      `SELECT DATE_FORMAT(concluida_em, '%Y-%m') AS mes,
              COALESCE(SUM(valor_liquido), 0) AS faturamento,
              COUNT(*) AS osFechadas
         FROM ordens_servico
        WHERE id_empresa = ?
          AND status = 'Concluída'
          AND tipo_documento = 'OS'
          AND excluida_em IS NULL
          AND concluida_em >= DATE_FORMAT(DATE_SUB(CURRENT_DATE, INTERVAL 5 MONTH), '%Y-%m-01')
          AND concluida_em < DATE_ADD(LAST_DAY(CURRENT_DATE), INTERVAL 1 DAY)
        GROUP BY DATE_FORMAT(concluida_em, '%Y-%m')
        ORDER BY mes`,
      [companyId]
    ),
    db.query(
      `SELECT status, COUNT(*) AS total
         FROM ordens_servico
        WHERE id_empresa = ? AND excluida_em IS NULL
        GROUP BY status`,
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
  const mesAtualKey = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
  const mesAnteriorDate = new Date(Date.UTC(currentYear, currentMonth - 2, 1));
  const mesAnteriorKey = `${mesAnteriorDate.getUTCFullYear()}-${String(mesAnteriorDate.getUTCMonth() + 1).padStart(2, '0')}`;
  const mesAtual = monthlyOrdersByMonth.get(mesAtualKey);
  const mesAnterior = monthlyOrdersByMonth.get(mesAnteriorKey);

  res.json({
    empresa: companies[0],
    faturamentoTotal: orders[0].faturamentoTotal,
    qtdOS: orders[0].qtdOS,
    garantiasAtivas: orders[0].garantiasAtivas,
    osEmAberto: Number(orders[0].osEmAberto || 0),
    osAguardandoPecas: Number(orders[0].osAguardandoPecas || 0),
    osSemAtualizacao: Number(orders[0].osSemAtualizacao || 0),
    faturamentoMes: Number(mesAtual?.faturamento || 0),
    osFechadasMes: Number(mesAtual?.osFechadas || 0),
    faturamentoMesAnterior: Number(mesAnterior?.faturamento || 0),
    osFechadasMesAnterior: Number(mesAnterior?.osFechadas || 0),
    osPorStatus: orderStatuses.map(row => ({
      status: row.status,
      total: Number(row.total || 0)
    })),
    totalClientes: clients[0].totalClientes,
    totalPecas: parts[0].totalPecas,
    itensAbaixoMinimo: Number(parts[0].itensAbaixoMinimo || 0),
    totalTecnicos: technicians[0].totalTecnicos,
    graficoMensal
  });
});

module.exports = router;
