const express = require('express');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');
const { requirePermission, getTenantId } = require('../auth/permissions');
const { requireActiveSubscription } = require('../middleware/subscription');
const { getPlan } = require('../config/plans');
const { digitsOnly, isValidCnpj, isValidEmail } = require('../utils/validation');
const { normalizeBrazilianPhone } = require('../utils/normalization');
const { validateLogoUrl } = require('../utils/empresaLogo');

// Formato que o frontend usa (aliases cnpj/telefone/email da empresa).
function toApiEmpresa(row) {
  if (!row) return null;
  return {
    ...row,
    cnpj: row.cnpj_normalizado || '',
    telefone: row.telefone_normalizado || '',
    logo_url: row.logo_url || null
  };
}

const router = express.Router();
router.use(authMiddleware, requireActiveSubscription);

router.get('/', requirePermission('empresa', 'read'), async (req, res) => {
  const idEmpresa = getTenantId(req);
  const rows = await db.query(
    `SELECT * FROM empresas WHERE id_empresa = ?`,
    [idEmpresa]
  );
  if (!rows[0] || rows[0].interna) return res.status(404).json({ message: 'Empresa não encontrada.' });
  const horarios = await db.query(
    'SELECT dia_semana,aberto,abre,fecha FROM empresa_horarios WHERE id_empresa=? ORDER BY dia_semana',
    [idEmpresa]
  );
  res.json({ empresa: toApiEmpresa(rows[0]), horarios });
});

router.put('/', requirePermission('empresa', 'update'), async (req, res) => {
  const idEmpresa = getTenantId(req);
  const plan = getPlan(req.ctx.plano);
  const modelo = req.body.modelo_estoque;
  if (modelo && plan?.codigo === 'BASICO' && modelo === 'Com Estoque') {
    return res.status(403).json({ code: 'PLAN_FEATURE_REQUIRED', feature: 'estoque', plano_atual: 'BASICO', plano_necessario: 'PRO' });
  }

  const nomeJuridico = String(req.body.nome_juridico || req.body.nome || '').trim();
  const nomeFantasia = String(req.body.nome || '').trim() || nomeJuridico;
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!nomeJuridico) {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Razão social é obrigatória.' });
  }
  if (!isValidEmail(email)) {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Informe um e-mail válido da empresa.' });
  }

  // CNPJ: só altera quando enviado; precisa ser válido (coluna CHAR(14) única).
  let cnpj = null;
  if (req.body.cnpj !== undefined && String(req.body.cnpj).trim() !== '') {
    if (!isValidCnpj(req.body.cnpj)) {
      return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Informe um CNPJ válido.' });
    }
    cnpj = digitsOnly(req.body.cnpj);
  }

  // Telefone: normaliza para dígitos (coluna VARCHAR(11)); vazio limpa.
  let telefone = null;
  const telefoneRaw = req.body.telefone_normalizado ?? req.body.telefone;
  if (telefoneRaw !== undefined && String(telefoneRaw).trim() !== '') {
    telefone = normalizeBrazilianPhone(telefoneRaw);
    if (!telefone) {
      return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Informe um telefone com DDD válido.' });
    }
  }

  const cepDigits = digitsOnly(req.body.cep);
  if (cepDigits && cepDigits.length !== 8) {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Informe um CEP válido com 8 dígitos.' });
  }

  // Logotipo: undefined = não mexe; null/vazio = remove; inválido = erro.
  // Antes este campo nem entrava no UPDATE: o frontend mostrava sucesso
  // e a imagem nunca chegava ao banco.
  const logo = validateLogoUrl(req.body.logo_url);
  if (!logo.ok) {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: logo.message });
  }

  try {
    const rows = await db.query(
      `UPDATE empresas SET nome=?, nome_juridico=?,
        cnpj_normalizado=COALESCE(?,cnpj_normalizado),
        email=?, telefone_normalizado=?,
        logradouro=?, numero=?, complemento=?, bairro=?, cidade=?, uf=?, cep=?,
        horario_funcionamento=?, modelo_estoque=COALESCE(?,modelo_estoque),
        logo_url=CASE WHEN ? THEN ? ELSE logo_url END,
        atualizado_em=CURRENT_TIMESTAMP
       WHERE id_empresa=?
       RETURNING *`,
      [
        nomeFantasia,
        nomeJuridico,
        cnpj,
        email,
        telefone,
        req.body.logradouro || null,
        req.body.numero || null,
        req.body.complemento || null,
        req.body.bairro || null,
        req.body.cidade || null,
        req.body.uf ? String(req.body.uf).trim().toUpperCase().slice(0, 2) : null,
        cepDigits || null,
        req.body.horario_funcionamento || null,
        modelo || null,
        logo.value !== undefined,
        logo.value ?? null,
        idEmpresa
      ]
    );
    if (!rows[0]) {
      return res.status(404).json({ message: 'Empresa não encontrada.' });
    }
    // Devolve a empresa como ficou no banco: o frontend só mostra
    // sucesso com a confirmação do que foi persistido.
    res.json({ message: 'Empresa atualizada.', empresa: toApiEmpresa(rows[0]) });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ code: 'CONFLICT', message: 'CNPJ já cadastrado em outra empresa.' });
    }
    throw error;
  }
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
  const rows = await db.query(
    'SELECT COUNT(*) total FROM ordens_servico WHERE id_empresa=? AND aberta_em>=? AND aberta_em<?',
    [idEmpresa, start, end]
  );
  res.json({ usado: Number(rows[0].total), limite: plan?.limite_os_mes || null });
});

module.exports = router;
