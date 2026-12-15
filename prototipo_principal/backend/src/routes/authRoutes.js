const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db/database');
const { authenticateDatabaseUser } = require('../services/databaseAuth');
const { getJwtSecret } = require('../middleware/auth');
const { digitsOnly, isValidCnpj } = require('../utils/validation');
const { normalizeBrazilianPhone } = require('../utils/normalization');
const { toApiRole } = require('../utils/roles');
const { authMiddleware } = require('../middleware/auth');
const { PLANS, getPlan } = require('../config/plans');
const { getUsuarioPerfilExtras, toApiUsuario } = require('../utils/usuarioPerfil');
const { saoPauloMonthBounds } = require('../utils/monthlyUsage');

const router = express.Router();

// /plans não usa banco — responde sempre
router.get('/plans', (req, res) => {
  res.json({ plans: Object.values(PLANS) });
});

// Guard do banco para as demais rotas de auth
router.use(async (req, res, next) => {
  try {
    await db.ready;
    next();
  } catch (err) {
    next(err);
  }
});

router.get('/me', authMiddleware, async (req, res) => {
  const { startUtc, endUtc } = saoPauloMonthBounds();
  const usageRows = await db.query(
    `SELECT COUNT(*) AS total
       FROM ordens_servico
      WHERE id_empresa = ? AND aberta_em >= ? AND aberta_em < ?`,
    [req.ctx.id_empresa, startUtc, endUtc]
  );
  const plan = req.ctx.perfil === 'MASTER' ? getPlan('PRO') : getPlan(req.ctx.plano);
  // Foto/telefone/cargo do próprio usuário (Meu perfil e rodapé do
  // drawer). Consulta separada: sem a migration 005, foto vem null e
  // foto_migration_pendente avisa a tela — nada quebra.
  const extras = await getUsuarioPerfilExtras(
    req.ctx.usuario.id_empresa, req.ctx.id_usuario
  );
  res.json({
    user: toApiUsuario(req.ctx, extras),
    // Empresa no formato que o frontend usa. Antes ia a linha crua do
    // JOIN: sem logo_url, com o e-mail do usuário no lugar do da
    // empresa e CNPJ/telefone só nos nomes *_normalizado — por isso o
    // logotipo (e CNPJ/telefone) sumiam ao atualizar a página.
    empresa: {
      id_empresa: req.ctx.empresa.id_empresa,
      nome: req.ctx.empresa.nome,
      nome_juridico: req.ctx.empresa.nome_juridico,
      cnpj: req.ctx.empresa.cnpj_normalizado || '',
      cnpj_normalizado: req.ctx.empresa.cnpj_normalizado,
      email: req.ctx.empresa.empresa_email,
      telefone: req.ctx.empresa.telefone_normalizado || '',
      telefone_normalizado: req.ctx.empresa.telefone_normalizado,
      logradouro: req.ctx.empresa.logradouro,
      numero: req.ctx.empresa.numero,
      complemento: req.ctx.empresa.complemento,
      bairro: req.ctx.empresa.bairro,
      cidade: req.ctx.empresa.cidade,
      uf: req.ctx.empresa.uf,
      cep: req.ctx.empresa.cep,
      horario_funcionamento: req.ctx.empresa.horario_funcionamento,
      modelo_estoque: req.ctx.empresa.modelo_estoque,
      logo_url: req.ctx.empresa.logo_url || null
    },
    plano: plan,
    features: req.ctx.perfil === 'MASTER'
      ? { dashboard: true, estoque: true, relatorios: true, exportacao: true, importacao: true }
      : (plan?.features || {
          dashboard: false, estoque: false, relatorios: false,
          exportacao: false, importacao: false
        }),
    uso: {
      usado: Number(usageRows[0]?.total || 0),
      limite: plan?.limite_os_mes || null
    }
  });
});

router.post('/login', async (req, res) => {
  const login = String(req.body.login || '').trim().toLowerCase();
  const { senha } = req.body;
  if (!login || !senha) {
    return res.status(400).json({ message: 'Login e senha são obrigatórios.' });
  }

  const user = await authenticateDatabaseUser(db, login, senha);
  if (!user) {
    return res.status(401).json({ message: 'Login ou senha inválidos.' });
  }

  const payload = {
    id_usuario: user.id_usuario,
    id_tecnico: user.id_tecnico,
    id_empresa: user.id_empresa,
    perfil: user.perfil
  };
  // Sessão de 24 horas a partir do login, sem renovação silenciosa:
  // vencido o prazo, o backend recusa o token e o usuário loga de novo.
  const token = jwt.sign(payload, getJwtSecret(), { expiresIn: '24h' });

  return res.json({
    token,
    expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    user: {
      ...payload,
      nome: user.nome,
      login: user.login_normalizado,
      cargo: user.cargo || toApiRole(user.perfil)
    },
    empresa: {
      id_empresa: user.id_empresa,
      nome_juridico: user.nome_juridico || user.nome_empresa,
      modelo_estoque: user.modelo_estoque
    }
  });
});

router.post('/register-company', async (req, res) => {
  const { empresa, adm } = req.body;
  const requestedPlan = getPlan(req.body.plano);
  if (!requestedPlan) {
    return res.status(400).json({ code: 'INVALID_PLAN', message: 'Plano inválido.' });
  }
  const requiredCompanyFields = [
    'nome_juridico', 'cnpj', 'telefone', 'email', 'logradouro',
    'numero', 'bairro', 'cidade', 'uf', 'cep'
  ];

  if (!empresa || requiredCompanyFields.some(field => !String(empresa[field] || '').trim())) {
    return res.status(400).json({ message: 'Preencha todos os dados obrigatórios da empresa.' });
  }
  if (!isValidCnpj(empresa.cnpj)) {
    return res.status(400).json({ message: 'Informe um CNPJ válido.' });
  }
  if (!adm || !adm.nome || !adm.login || !adm.senha) {
    return res.status(400).json({ message: 'Nome, login e senha do administrador são obrigatórios.' });
  }
  if (String(adm.senha).length < 8) {
    return res.status(400).json({ message: 'A senha deve ter pelo menos 8 caracteres.' });
  }
  if (!['Com Estoque', 'Sem Estoque'].includes(empresa.modelo_estoque || 'Com Estoque')) {
    return res.status(400).json({ message: 'Selecione um modelo de estoque válido.' });
  }
  if (requestedPlan.codigo === 'BASICO' && (empresa.modelo_estoque || 'Sem Estoque') === 'Com Estoque') {
    return res.status(400).json({ code: 'PLAN_FEATURE_REQUIRED', feature: 'estoque', plano_atual: 'BASICO', plano_necessario: 'PRO' });
  }

  const normalizedPhone = normalizeBrazilianPhone(empresa.telefone);
  if (!normalizedPhone) {
    return res.status(400).json({ message: 'Informe um telefone com DDD válido.' });
  }
  if (digitsOnly(empresa.cep).length !== 8) {
    return res.status(400).json({ message: 'Informe um CEP válido com 8 dígitos.' });
  }

  try {
    const result = await db.withTransaction(async connection => {
      const [company] = await connection.execute(
        `INSERT INTO empresas
          (nome, nome_juridico, cnpj_normalizado, email, telefone_normalizado,
           logradouro, numero, complemento, bairro, cidade, uf, cep,
           horario_funcionamento, modelo_estoque)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          empresa.nome_juridico.trim(),
          empresa.nome_juridico.trim(),
          digitsOnly(empresa.cnpj),
          empresa.email.trim().toLowerCase(),
          normalizedPhone,
          empresa.logradouro.trim(),
          empresa.numero.trim(),
          empresa.complemento?.trim() || null,
          empresa.bairro.trim(),
          empresa.cidade.trim(),
          empresa.uf.trim().toUpperCase(),
          digitsOnly(empresa.cep),
          empresa.horario_funcionamento?.trim() || null,
          empresa.modelo_estoque || 'Sem Estoque'
        ]
      );
      const passwordHash = bcrypt.hashSync(adm.senha, 12);
      await connection.execute(
        `INSERT INTO usuarios
          (id_empresa, nome, email, login_normalizado, senha_hash, perfil)
         VALUES (?, ?, ?, ?, ?, 'GERENTE')`,
        [
          company.insertId,
          String(adm.nome).trim(),
          empresa.email.trim().toLowerCase(),
          String(adm.login).trim().toLowerCase(),
          passwordHash
        ]
      );
      await connection.execute(
        `INSERT INTO assinaturas (id_empresa, status, plano, inicia_em, termina_em, provedor_referencia)
         VALUES (?, 'ACTIVE', ?, UTC_TIMESTAMP(6), NULL, 'SIMULADO')`,
        [company.insertId, requestedPlan.codigo]
      );
      const statusSeed = [
        ['Aberta','Aberta','#64748B'],['Em Orçamento','Em Orçamento','#F59E0B'],
        ['Aprovada','Aprovada','#3B82F6'],['Em Atendimento','Em Atendimento','#8B5CF6'],
        ['Aguardando Peças','Aguardando Peças','#EF4444'],['Concluída','Concluída','#10B981'],
        ['Cancelada','Cancelada','#6B7280']
      ];
      for (const status of statusSeed) {
        await connection.execute(
          'INSERT IGNORE INTO os_status_config (id_empresa,status_base,rotulo,cor) VALUES (?,?,?,?)',
          [company.insertId, ...status]
        );
      }
      return { id_empresa: company.insertId };
    });

    return res.status(201).json({
      message: 'Empresa e administrador cadastrados com sucesso.',
      ...result
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'CNPJ, e-mail ou login indisponível.' });
    }
    throw error;
  }
});

module.exports = router;
