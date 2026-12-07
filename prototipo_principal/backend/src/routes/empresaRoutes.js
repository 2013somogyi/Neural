const express = require('express');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');
const { requirePermission, getTenantId } = require('../auth/permissions');
const { requireActiveSubscription } = require('../middleware/subscription');
const { getPlan } = require('../config/plans');

const router = express.Router();
router.use(authMiddleware, requireActiveSubscription);

router.get('/', requirePermission('empresa', 'read'), async (req, res) => {
  const idEmpresa = getTenantId(req);
  const [rows] = await db.pool.execute(
    `SELECT * FROM empresas WHERE id_empresa = ?`,
    [idEmpresa]
  );
  if (!rows[0] || rows[0].interna) return res.status(404).json({ message: 'Empresa não encontrada.' });
  const [horarios] = await db.pool.execute(
    'SELECT dia_semana,aberto,abre,fecha FROM empresa_horarios WHERE id_empresa=? ORDER BY dia_semana',
    [idEmpresa]
  );
  res.json({ empresa: rows[0], horarios });
});

router.put('/', requirePermission('empresa', 'update'), async (req, res) => {
  const idEmpresa = getTenantId(req);
  const plan = getPlan(req.ctx.plano);
  const modelo = req.body.modelo_estoque;
  if (modelo && plan?.codigo === 'BASICO' && modelo === 'Com Estoque') {
    return res.status(403).json({ code: 'PLAN_FEATURE_REQUIRED', feature: 'estoque', plano_atual: 'BASICO', plano_necessario: 'PRO' });
  }
  await db.query(
    `UPDATE empresas SET nome=?, nome_juridico=?, email=?, telefone_normalizado=?,
      logradouro=?, numero=?, complemento=?, bairro=?, cidade=?, uf=?, cep=?,
      horario_funcionamento=?, modelo_estoque=COALESCE(?,modelo_estoque)
     WHERE id_empresa=?`,
    [
      req.body.nome_juridico || req.body.nome,
      req.body.nome_juridico || req.body.nome,
      req.body.email,
      req.body.telefone_normalizado || req.body.telefone,
      req.body.logradouro || null,
      req.body.numero || null,
      req.body.complemento || null,
      req.body.bairro || null,
      req.body.cidade || null,
      req.body.uf || null,
      req.body.cep || null,
      req.body.horario_funcionamento || null,
      modelo || null,
      idEmpresa
    ]
  );
  res.json({ message: 'Empresa atualizada.' });
});

router.post('/assinatura/plano', requirePermission('empresa', 'update'), async (req, res) => {
  const idEmpresa = getTenantId(req);
  const plan = getPlan(req.body.plano);
  if (!plan) return res.status(400).json({ code: 'INVALID_PLAN', message: 'Plano inválido.' });
  await db.withTransaction(async connection => {
    await connection.execute(
      `UPDATE assinaturas SET plano=? WHERE id_empresa=? AND status='ACTIVE'`,
      [plan.codigo, idEmpresa]
    );
    if (plan.codigo === 'BASICO') {
      await connection.execute(
        `UPDATE empresas SET modelo_estoque='Sem Estoque' WHERE id_empresa=?`,
        [idEmpresa]
      );
    }
  });
  res.json({ message: 'Plano atualizado.', plano: plan });
});

router.get('/assinatura/uso', requirePermission('empresa', 'read'), async (req, res) => {
  const idEmpresa = getTenantId(req);
  const plan = getPlan(req.ctx.plano);
  const start = new Date();
  start.setUTCDate(1); start.setUTCHours(3,0,0,0);
  const end = new Date(start); end.setUTCMonth(end.getUTCMonth()+1);
  const [rows] = await db.pool.execute(
    'SELECT COUNT(*) total FROM ordens_servico WHERE id_empresa=? AND aberta_em>=? AND aberta_em<?',
    [idEmpresa, start, end]
  );
  res.json({ usado: Number(rows[0].total), limite: plan?.limite_os_mes || null });
});

module.exports = router;
