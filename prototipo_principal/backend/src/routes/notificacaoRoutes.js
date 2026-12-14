const express = require('express');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', async (req, res) => {
  try {
    const rows = await db.query(
      `SELECT id_notificacao, tipo, referencia_tipo, referencia_id, payload, lida_em, criada_em
         FROM notificacoes
        WHERE id_empresa = ? AND id_usuario = ?
        ORDER BY criada_em DESC, id_notificacao DESC
        LIMIT 50`,
      [req.user.id_empresa, req.user.id_usuario]
    );
    const total = await db.query(
      `SELECT COUNT(*) AS total FROM notificacoes
        WHERE id_empresa = ? AND id_usuario = ? AND lida_em IS NULL`,
      [req.user.id_empresa, req.user.id_usuario]
    );
    res.json({ notificacoes: rows, naoLidas: Number(total[0]?.total || 0) });
  } catch (error) {
    if (error && error.code === '42P01') return res.json({ notificacoes: [], naoLidas: 0 });
    throw error;
  }
});

router.put('/:id/lida', async (req, res) => {
  if (!/^\d+$/.test(String(req.params.id))) {
    return res.status(404).json({ message: 'Notificação não encontrada.' });
  }
  const result = await db.query(
    `UPDATE notificacoes SET lida_em = CURRENT_TIMESTAMP
      WHERE id_notificacao = ? AND id_empresa = ? AND id_usuario = ?`,
    [req.params.id, req.user.id_empresa, req.user.id_usuario]
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'Notificação não encontrada.' });
  res.json({ message: 'Notificação marcada como lida.' });
});

router.put('/lidas', async (req, res) => {
  await db.query(
    `UPDATE notificacoes SET lida_em = CURRENT_TIMESTAMP
      WHERE id_empresa = ? AND id_usuario = ? AND lida_em IS NULL`,
    [req.user.id_empresa, req.user.id_usuario]
  );
  res.json({ message: 'Notificações marcadas como lidas.' });
});

module.exports = router;
