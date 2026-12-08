const express = require('express');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');
const { requirePermission } = require('../auth/permissions');
const { getPlan } = require('../config/plans');

const router = express.Router();
router.use(authMiddleware, requirePermission('empresas', 'read'));

router.get('/', async (req, res) => {
  if (req.ctx.perfil !== 'MASTER') return res.status(403).json({ code:'FORBIDDEN', message:'Apenas Master.' });
  const rows = await db.query(
    `SELECT e.id_empresa,e.nome,e.nome_juridico,e.ativo,e.interna,e.modelo_estoque,
            s.status,s.plano,s.termina_em
       FROM empresas e LEFT JOIN assinaturas s ON s.id_empresa=e.id_empresa AND s.status='ACTIVE'
      WHERE e.interna::text IN ('0', 'false') ORDER BY e.nome`
  );
  res.json({ empresas: rows });
});

router.post('/', requirePermission('empresas', 'create'), async (req, res) => {
  res.status(501).json({ code: 'NOT_IMPLEMENTED', message: 'Criação de empresas pelo Master use o cadastro público.' });
});

router.put('/:id', requirePermission('empresas', 'update'), async (req, res) => {
  const id = Number(req.params.id);
  const plan = getPlan(req.body.plano);
  await db.withTransaction(async connection => {
    await connection.execute(
      `UPDATE empresas
          SET ativo = ?, modelo_estoque = ?
        WHERE id_empresa = ? AND interna::text IN ('0', 'false')`,
      [req.body.ativo === false ? 0 : 1, req.body.modelo_estoque || 'Sem Estoque', id]
    );
    if (plan) {
      await connection.execute(
        `UPDATE assinaturas SET plano=? WHERE id_empresa=? AND status='ACTIVE'`,
        [plan.codigo, id]
      );
    }
  });
  res.json({ message: 'Empresa atualizada.' });
});

router.delete('/:id', requirePermission('empresas', 'delete'), async (req, res) => {
  const id = Number(req.params.id);
  if (req.body.confirm !== true) return res.status(422).json({ code:'CONFIRMATION_REQUIRED', message:'Confirmação obrigatória.' });
  const orders = await db.query('SELECT 1 FROM ordens_servico WHERE id_empresa=? LIMIT 1', [id]);
  if (orders.length) return res.status(409).json({ code:'COMPANY_HAS_ORDERS', message:'Empresa possui ordens de serviço.' });
  await db.query(
    `UPDATE empresas SET ativo = ?
      WHERE id_empresa = ? AND interna::text IN ('0', 'false')`,
    [0, id]
  );
  res.json({ message: 'Empresa inativada.' });
});

module.exports = router;
