const express = require('express');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');
const { requirePermission } = require('../auth/permissions');

const router = express.Router();
router.use(authMiddleware);

router.get('/', requirePermission('preferencias', 'read'), async (req, res) => {
  const rows = await db.query(
    'SELECT densidade_tabela,linhas_por_pagina FROM preferencias_usuario WHERE id_usuario=?',
    [req.ctx.id_usuario]
  );
  res.json(rows[0] || { densidade_tabela: 'normal', linhas_por_pagina: 20 });
});

router.put('/', requirePermission('preferencias', 'update'), async (req, res) => {
  if (!['compact','normal','comfortable'].includes(req.body.densidade_tabela)
    || ![10,20,50,100].includes(Number(req.body.linhas_por_pagina))) {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Preferências inválidas.' });
  }
  await db.query(
    `INSERT INTO preferencias_usuario (id_usuario,densidade_tabela,linhas_por_pagina)
     VALUES (?,?,?)
     ON CONFLICT (id_usuario) DO UPDATE
       SET densidade_tabela=EXCLUDED.densidade_tabela,linhas_por_pagina=EXCLUDED.linhas_por_pagina`,
    [req.ctx.id_usuario, req.body.densidade_tabela, Number(req.body.linhas_por_pagina)]
  );
  res.json({ densidade_tabela: req.body.densidade_tabela, linhas_por_pagina: Number(req.body.linhas_por_pagina) });
});

module.exports = router;
