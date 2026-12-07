const express = require('express');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');
const { requirePermission, getTenantId } = require('../auth/permissions');
const { requireActiveSubscription } = require('../middleware/subscription');

const router = express.Router();
router.use(authMiddleware, requireActiveSubscription);

router.get('/status-config', requirePermission('status-config', 'read'), async (req, res) => {
  const idEmpresa = getTenantId(req);
  const rows = await db.query(
    'SELECT status_base,rotulo,cor FROM os_status_config WHERE id_empresa=?',
    [idEmpresa]
  );
  res.json({ status: rows });
});

router.put('/status-config', requirePermission('status-config', 'update'), async (req, res) => {
  const idEmpresa = getTenantId(req);
  const items = Array.isArray(req.body.status) ? req.body.status : [];
  for (const item of items) {
    if (!item.status_base || typeof item.rotulo !== 'string' || item.rotulo.length > 40 || !/^#[0-9A-Fa-f]{6}$/.test(item.cor || '')) {
      return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Rótulo ou cor inválidos.' });
    }
    await db.query(
      'UPDATE os_status_config SET rotulo=?,cor=? WHERE id_empresa=? AND status_base=?',
      [item.rotulo, item.cor.toUpperCase(), idEmpresa, item.status_base]
    );
  }
  res.json({ message: 'Configuração de status atualizada.' });
});

module.exports = router;
