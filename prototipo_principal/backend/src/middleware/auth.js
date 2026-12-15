const jwt = require('jsonwebtoken');
const db = require('../db/database');

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('Configure JWT_SECRET no ambiente antes de iniciar a API.');
  return secret;
}

async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token de autenticação não fornecido.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded.id_usuario || !decoded.id_empresa || !decoded.perfil) {
      return res.status(401).json({ message: 'Token inválido ou expirado.' });
    }
    if (!['MASTER','GERENTE','TECNICO'].includes(decoded.perfil)) {
      return res.status(401).json({ code: 'INVALID_PROFILE', message: 'Sessão com perfil inválido.' });
    }
    const rows = await db.query(
      `SELECT u.id_usuario, u.id_empresa, u.nome AS usuario_nome, u.email, u.login_normalizado,
              u.perfil, u.criado_em, (u.ativo::text IN ('1', 'true')) AS usuario_ativo,
              e.nome, e.nome_juridico, e.cnpj_normalizado, e.email AS empresa_email,
              e.telefone_normalizado, e.logradouro, e.numero, e.complemento,
              e.bairro, e.cidade, e.uf, e.cep, e.horario_funcionamento,
              e.modelo_estoque, e.logo_url, e.interna,
              (e.ativo::text IN ('1', 'true')) AS empresa_ativa,
              s.status AS assinatura_status, s.plano, s.inicia_em, s.termina_em
         FROM usuarios u
         JOIN empresas e ON e.id_empresa = u.id_empresa
         LEFT JOIN assinaturas s
           ON s.id_empresa = e.id_empresa
          AND s.status = 'ACTIVE'
          AND s.inicia_em <= UTC_TIMESTAMP(6)
          AND (s.termina_em IS NULL OR s.termina_em > UTC_TIMESTAMP(6))
        WHERE u.id_usuario = ? AND u.id_empresa = ?`,
      [decoded.id_usuario, decoded.id_empresa]
    );
    const row = rows[0];
    if (!row || row.usuario_ativo !== true || row.empresa_ativa !== true) {
      return res.status(401).json({ code: 'INACTIVE_ACCOUNT', message: 'Usuário ou empresa inativa.' });
    }
    if (row.perfil !== decoded.perfil) {
      return res.status(401).json({ code: 'STALE_PROFILE', message: 'Perfil da sessão foi atualizado.' });
    }
    let targetCompanyId = row.id_empresa;
    let empresaRow = row;
    let plano = row.plano || null;
    let assinatura = row.assinatura_status
      ? { status: row.assinatura_status, plano: row.plano, termina_em: row.termina_em }
      : null;
    if (row.perfil === 'MASTER') {
      const header = String(req.headers['x-empresa-id'] || '');
      // Sem empresa selecionada, o Master só acessa a própria sessão
      // (/auth/me) e a lista de empresas — antes ele nem conseguia logar,
      // porque /auth/me exigia o header que a tela nunca gravava.
      const semTenant = req.originalUrl.startsWith('/api/auth/me')
        || req.originalUrl.startsWith('/api/master/empresas')
        // Meu perfil é do próprio usuário: Master edita nome/foto sem
        // precisar selecionar uma empresa antes.
        || req.originalUrl.startsWith('/api/conta/perfil');
      if (!header && !semTenant) {
        return res.status(400).json({ code: 'TENANT_REQUIRED', message: 'Selecione uma empresa na aba Empresas para continuar.' });
      }
      if (header) {
        if (!/^\d+$/.test(header)) return res.status(400).json({ code: 'INVALID_TENANT', message: 'Empresa inválida.' });
        targetCompanyId = Number(header);
        const companies = await db.query(
          `SELECT e.id_empresa, e.nome, e.nome_juridico, e.cnpj_normalizado,
                  e.email AS empresa_email, e.telefone_normalizado, e.logradouro,
                  e.numero, e.complemento, e.bairro, e.cidade, e.uf, e.cep,
                  e.horario_funcionamento, e.modelo_estoque, e.logo_url, e.interna,
                  s.status AS assinatura_status, s.plano, s.termina_em
             FROM empresas e
             LEFT JOIN assinaturas s
               ON s.id_empresa = e.id_empresa AND s.status = 'ACTIVE'
              AND s.inicia_em <= UTC_TIMESTAMP(6)
              AND (s.termina_em IS NULL OR s.termina_em > UTC_TIMESTAMP(6))
            WHERE e.id_empresa = ?
              AND e.ativo::text IN ('1', 'true')
              AND e.interna::text IN ('0', 'false')`,
          [targetCompanyId]
        );
        if (!companies[0]) return res.status(404).json({ code:'TENANT_NOT_FOUND', message:'Empresa não encontrada.' });
        empresaRow = companies[0];
        plano = empresaRow.plano || null;
        assinatura = empresaRow.assinatura_status
          ? { status: empresaRow.assinatura_status, plano: empresaRow.plano, termina_em: empresaRow.termina_em }
          : null;
      }
    }
    req.ctx = {
      id_usuario: row.id_usuario,
      id_empresa: targetCompanyId,
      perfil: row.perfil,
      usuario: row,
      empresa: empresaRow,
      plano,
      assinatura
    };
    req.user = {
      ...decoded,
      id_empresa: targetCompanyId,
      perfil: row.perfil,
      nome: row.usuario_nome,
      login: row.login_normalizado
    };
    next();
  } catch (err) {
    if (err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError' || err.name === 'NotBeforeError')) {
      return res.status(401).json({ message: 'Token inválido ou expirado.' });
    }
    console.error('Falha no middleware de autenticação:', err.message);
    return res.status(503).json({ code: 'AUTH_UNAVAILABLE', message: 'Serviço temporariamente indisponível. Tente novamente.' });
  }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    const mapped = roles.flatMap(role => {
      if (role === 'Admin') return ['GERENTE','MASTER'];
      if (role === 'Tecnico') return ['TECNICO','GERENTE','MASTER'];
      if (role === 'Financeiro') return [];
      return [role];
    });
    if (!req.user || !mapped.includes(req.user.perfil)) {
      return res.status(403).json({ message: 'Você não tem permissão para esta operação.' });
    }
    next();
  };
}

module.exports = { authMiddleware, requireRoles, getJwtSecret };
