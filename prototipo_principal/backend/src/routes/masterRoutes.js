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
  if (!Number.isInteger(id) || id <= 0) return res.status(404).json({ message: 'Empresa não encontrada.' });
  if (req.body.modelo_estoque && !['Com Estoque', 'Sem Estoque'].includes(req.body.modelo_estoque)) {
    return res.status(400).json({ message: 'Modelo de estoque inválido.' });
  }
  const plan = getPlan(req.body.plano);
  if (req.body.plano && !plan) return res.status(400).json({ message: 'Plano inválido.' });
  // Só altera os campos enviados (PUT parcial não reativa empresa
  // nem desliga o estoque por omissão).
  const modelo = plan?.codigo === 'BASICO' ? 'Sem Estoque' : req.body.modelo_estoque;
  const updated = await db.withTransaction(async connection => {
    const [result] = await connection.execute(
      `UPDATE empresas
          SET ativo = CASE WHEN ? THEN ? ELSE ativo END,
              modelo_estoque = CASE WHEN ? THEN ? ELSE modelo_estoque END
        WHERE id_empresa = ? AND interna::text IN ('0', 'false')`,
      [req.body.ativo !== undefined, req.body.ativo === false ? 0 : 1,
       modelo !== undefined, modelo || null, id]
    );
    if (!result.affectedRows) return 'not-found';
    if (plan) {
      const [sub] = await connection.execute(
        `UPDATE assinaturas SET plano=? WHERE id_empresa=? AND status='ACTIVE'`,
        [plan.codigo, id]
      );
      if (!sub.affectedRows) return 'no-subscription';
    }
    return 'ok';
  });
  if (updated === 'not-found') return res.status(404).json({ message: 'Empresa não encontrada.' });
  if (updated === 'no-subscription') {
    return res.status(409).json({ code: 'NO_ACTIVE_SUBSCRIPTION', message: 'Empresa sem assinatura ativa para trocar de plano.' });
  }
  res.json({ message: 'Empresa atualizada.' });
});

router.delete('/:id', requirePermission('empresas', 'delete'), async (req, res) => {
  const id = Number(req.params.id);
  if (req.body.confirm !== true) return res.status(422).json({ code:'CONFIRMATION_REQUIRED', message:'Confirmação obrigatória.' });
  const orders = await db.query('SELECT 1 FROM ordens_servico WHERE id_empresa=? LIMIT 1', [id]);
  if (orders.length) return res.status(409).json({ code:'COMPANY_HAS_ORDERS', message:'Empresa possui ordens de serviço.' });
  const result = await db.query(
    `UPDATE empresas SET ativo = ?
      WHERE id_empresa = ? AND interna::text IN ('0', 'false')`,
    [0, id]
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'Empresa não encontrada.' });
  res.json({ message: 'Empresa inativada.' });
});

module.exports = router;
