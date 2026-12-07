const permissions = Object.freeze({
  clientes: Object.freeze({ read: ['TECNICO', 'GERENTE', 'MASTER'], create: ['TECNICO', 'GERENTE', 'MASTER'], update: ['TECNICO', 'GERENTE', 'MASTER'], delete: ['GERENTE', 'MASTER'] }),
  os: Object.freeze({ read: ['TECNICO', 'GERENTE', 'MASTER'], create: ['TECNICO', 'GERENTE', 'MASTER'], update: ['TECNICO', 'GERENTE', 'MASTER'], delete: ['GERENTE', 'MASTER'] }),
  fornecedores: Object.freeze({ read: ['TECNICO', 'GERENTE', 'MASTER'], create: ['TECNICO', 'GERENTE', 'MASTER'], update: ['TECNICO', 'GERENTE', 'MASTER'], delete: ['GERENTE', 'MASTER'] }),
  estoque: Object.freeze({ read: ['TECNICO', 'GERENTE', 'MASTER'], create: ['TECNICO', 'GERENTE', 'MASTER'], update: ['TECNICO', 'GERENTE', 'MASTER'], delete: ['GERENTE', 'MASTER'] }),
  relatórios: Object.freeze({ read: ['TECNICO', 'GERENTE', 'MASTER'] }),
  relatorios: Object.freeze({ read: ['TECNICO', 'GERENTE', 'MASTER'] }),
  dashboard: Object.freeze({ read: ['GERENTE', 'MASTER'] }),
  equipe: Object.freeze({ read: ['GERENTE', 'MASTER'], create: ['GERENTE', 'MASTER'], update: ['GERENTE', 'MASTER'], delete: ['GERENTE', 'MASTER'] }),
  empresa: Object.freeze({ read: ['GERENTE', 'MASTER'], update: ['GERENTE', 'MASTER'] }),
  configuracoes: Object.freeze({ read: ['GERENTE', 'MASTER'], update: ['GERENTE', 'MASTER'] }),
  'status-config': Object.freeze({ read: ['TECNICO', 'GERENTE', 'MASTER'], update: ['GERENTE', 'MASTER'] }),
  preferencias: Object.freeze({ read: ['TECNICO', 'GERENTE', 'MASTER'], update: ['TECNICO', 'GERENTE', 'MASTER'] }),
  empresas: Object.freeze({ read: ['MASTER'], create: ['MASTER'], update: ['MASTER'], delete: ['MASTER'] }),
  planos: Object.freeze({ read: ['MASTER'], update: ['MASTER'] })
});

function requirePermission(resource, action) {
  return (req, res, next) => {
    const profile = req.ctx?.perfil;
    if (!profile || !permissions[resource]?.[action]?.includes(profile)) {
      return res.status(403).json({ code: 'FORBIDDEN', message: 'Você não tem permissão para esta operação.' });
    }
    next();
  };
}

function getTenantId(req) {
  if (req.ctx?.perfil === 'MASTER') {
    const header = String(req.headers['x-empresa-id'] || '');
    if (!/^\d+$/.test(header)) {
      const error = new Error('X-Empresa-Id obrigatório para o perfil Master.');
      error.status = 400;
      throw error;
    }
    return Number(header);
  }
  return req.ctx.id_empresa;
}

module.exports = { permissions, requirePermission, getTenantId };
