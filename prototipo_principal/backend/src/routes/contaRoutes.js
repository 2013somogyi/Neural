const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');
const { isValidEmail } = require('../utils/validation');
const { sendEmail, emailConfigured } = require('../utils/mailer');
const { normalizeBrazilianPhone } = require('../utils/normalization');
const { validateFotoUrl } = require('../utils/fotoUsuario');
const { getUsuarioPerfilExtras, toApiUsuario } = require('../utils/usuarioPerfil');

// Conta e segurança (Perfil da empresa): trocar login (e-mail de acesso)
// e senha somente após validação por e-mail.
// - Código de 6 dígitos, expira em 10 minutos, máx. 5 tentativas, uso único.
// - Gravado só como hash; nunca aparece em resposta/log/tela.
// - Troca de login exige código no e-mail atual E no novo e-mail.
// - Senha atual exigida para solicitar o código.
// - Master não troca login/senha por aqui (conta master intacta).
// Requer migration 004_codigos_verificacao.sql e RESEND_API_KEY/EMAIL_FROM;
// sem isso, erro honesto (503), nunca sucesso falso.
const router = express.Router();
router.use(authMiddleware);

const EXPIRY_MINUTES = 10;
const MAX_ATTEMPTS = 5;

function hashCode(code) {
  return crypto.createHash('sha256')
    .update(`${process.env.JWT_SECRET || ''}:${code}`)
    .digest('hex');
}
function generateCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}
function migrationMissing(error) {
  return error && error.code === '42P01';
}
function respondUnavailable(res, error) {
  if (migrationMissing(error)) {
    return res.status(503).json({
      code: 'MIGRATION_REQUIRED',
      message: 'Validação por e-mail ainda não ativada no banco: rode a migration 004_codigos_verificacao.sql no Supabase.',
    });
  }
  if (error && error.code === 'EMAIL_NOT_CONFIGURED') {
    return res.status(503).json({
      code: 'EMAIL_NOT_CONFIGURED',
      message: 'Envio de e-mail não configurado no servidor (RESEND_API_KEY e EMAIL_FROM no Railway). Nenhum código foi enviado.',
    });
  }
  return null;
}
function requireAdmin(req, res) {
  if (req.ctx.perfil === 'MASTER') {
    res.status(403).json({ message: 'A conta Master não troca login/senha por aqui.' });
    return false;
  }
  if (req.ctx.perfil !== 'GERENTE') {
    res.status(403).json({ message: 'Apenas o gerente da empresa pode alterar login e senha.' });
    return false;
  }
  return true;
}
async function currentUser(req) {
  const rows = await db.query(
    `SELECT id_usuario, id_empresa, nome, email, login_normalizado, senha_hash, perfil
       FROM usuarios WHERE id_usuario = ? AND id_empresa = ?`,
    [req.ctx.id_usuario, req.ctx.usuario.id_empresa]
  );
  return rows[0] || null;
}
function issueToken(user) {
  return jwt.sign(
    { id_usuario: user.id_usuario, id_tecnico: null, id_empresa: user.id_empresa, perfil: user.perfil },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
}

// Meu perfil: o próprio usuário (gerente, técnico ou Master) edita
// nome, telefone e foto. Salva de verdade e devolve o usuário como
// ficou gravado — sucesso só com confirmação do banco. Login/e-mail e
// senha NÃO mudam por aqui (só com código por e-mail, rotas abaixo).
// Foto/telefone dependem da migration 005: sem ela, 503 honesto.
router.put('/perfil', async (req, res) => {
  const idEmpresa = req.ctx.usuario.id_empresa;
  const idUsuario = req.ctx.id_usuario;
  const updates = [];
  const values = [];

  if (req.body?.nome !== undefined) {
    const nome = String(req.body.nome || '').trim();
    if (nome.length < 2 || nome.length > 255) {
      return res.status(422).json({ message: 'Informe seu nome (mínimo 2 caracteres).' });
    }
    updates.push('nome = ?');
    values.push(nome);
  }
  let telefone;
  if (req.body?.telefone !== undefined) {
    const raw = String(req.body.telefone || '').trim();
    telefone = raw ? normalizeBrazilianPhone(raw) : null;
    if (raw && !telefone) {
      return res.status(422).json({ message: 'Informe um telefone com DDD válido.' });
    }
    updates.push('telefone_normalizado = ?');
    values.push(telefone);
  }
  if (req.body?.foto_url !== undefined) {
    const foto = validateFotoUrl(req.body.foto_url);
    if (!foto.ok) return res.status(422).json({ message: foto.message });
    updates.push('foto_url = ?');
    values.push(foto.value);
  }
  if (!updates.length) {
    return res.status(400).json({ message: 'Nada para salvar.' });
  }

  try {
    await db.withTransaction(async connection => {
      await connection.execute(
        `UPDATE usuarios SET ${updates.join(', ')}
          WHERE id_usuario = ? AND id_empresa = ?`,
        [...values, idUsuario, idEmpresa]
      );
      // Técnico também tem cadastro em funcionarios: mantém nome e
      // telefone iguais nos dois lugares.
      if (req.body?.nome !== undefined || req.body?.telefone !== undefined) {
        const sets = [];
        const vals = [];
        if (req.body?.nome !== undefined) { sets.push('nome = ?'); vals.push(String(req.body.nome).trim()); }
        if (req.body?.telefone !== undefined) { sets.push('telefone_normalizado = ?'); vals.push(telefone); }
        await connection.execute(
          `UPDATE funcionarios SET ${sets.join(', ')}
            WHERE id_empresa = ? AND id_usuario = ?`,
          [...vals, idEmpresa, idUsuario]
        );
      }
    });
  } catch (error) {
    if (error && error.code === '42703') {
      return res.status(503).json({
        code: 'MIGRATION_REQUIRED',
        message: 'Foto e telefone ainda não ativados no banco: rode a migration 005_foto_usuario.sql no Supabase.',
      });
    }
    throw error;
  }

  // Relê do banco para responder exatamente o que ficou gravado.
  const rows = await db.query(
    `SELECT id_usuario, id_empresa, nome AS usuario_nome, email,
            login_normalizado, perfil, criado_em
       FROM usuarios WHERE id_usuario = ? AND id_empresa = ?`,
    [idUsuario, idEmpresa]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Usuário não encontrado.' });
  const extras = await getUsuarioPerfilExtras(idEmpresa, idUsuario);
  res.json({
    message: 'Perfil atualizado.',
    user: toApiUsuario(
      { id_usuario: idUsuario, perfil: rows[0].perfil, usuario: rows[0] },
      extras
    ),
  });
});

router.post('/codigo', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const finalidade = String(req.body?.finalidade || '');
  if (!['trocar_senha', 'trocar_login'].includes(finalidade)) {
    return res.status(400).json({ message: 'Finalidade inválida.' });
  }
  const user = await currentUser(req);
  if (!user) return res.status(404).json({ message: 'Usuário não encontrado.' });
  const senhaAtual = req.body?.senha_atual;
  if (typeof senhaAtual !== 'string' || !(await bcrypt.compare(senhaAtual, user.senha_hash))) {
    return res.status(401).json({ message: 'Senha atual incorreta.' });
  }
  let novoEmail = null;
  if (finalidade === 'trocar_login') {
    novoEmail = String(req.body?.novo_email || '').trim().toLowerCase();
    if (!isValidEmail(novoEmail)) {
      return res.status(422).json({ message: 'Informe um novo e-mail válido.' });
    }
    if (novoEmail === user.email.toLowerCase() || novoEmail === user.login_normalizado) {
      return res.status(422).json({ message: 'O novo e-mail é igual ao atual.' });
    }
    const taken = await db.query(
      `SELECT id_usuario FROM usuarios
        WHERE (login_normalizado = ? OR LOWER(email) = ?) AND id_usuario <> ?`,
      [novoEmail, novoEmail, user.id_usuario]
    );
    if (taken[0]) return res.status(409).json({ message: 'Este e-mail já está em uso.' });
  }
  if (!emailConfigured()) {
    return respondUnavailable(res, { code: 'EMAIL_NOT_CONFIGURED' });
  }
  try {
    const recent = await db.query(
      `SELECT criado_em FROM codigos_verificacao
        WHERE id_empresa = ? AND id_usuario = ? AND finalidade = ?
        ORDER BY criado_em DESC LIMIT 1`,
      [user.id_empresa, user.id_usuario, finalidade]
    );
    if (recent[0] && Date.now() - new Date(recent[0].criado_em).getTime() < 60_000) {
      return res.status(429).json({ message: 'Aguarde 1 minuto para pedir outro código.' });
    }
    const code = generateCode();
    const codeNovo = finalidade === 'trocar_login' ? generateCode() : null;
    await db.query(
      `INSERT INTO codigos_verificacao
        (id_empresa, id_usuario, finalidade, destino_email, novo_email,
         codigo_hash, codigo_novo_hash, expira_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP + INTERVAL '${EXPIRY_MINUTES} minutes')`,
      [user.id_empresa, user.id_usuario, finalidade, user.email, novoEmail,
       hashCode(code), codeNovo ? hashCode(codeNovo) : null]
    );
    const action = finalidade === 'trocar_senha' ? 'trocar sua senha' : 'trocar seu login';
    await sendEmail({
      to: user.email,
      subject: 'Código de verificação',
      text: `Você pediu para ${action}. Seu código de verificação é ${code}. `
        + `Ele expira em ${EXPIRY_MINUTES} minutos. Se não foi você, ignore este e-mail.`,
    });
    if (codeNovo) {
      await sendEmail({
        to: novoEmail,
        subject: 'Confirme seu novo e-mail de acesso',
        text: `Você pediu para usar este e-mail como login. Seu código de confirmação é ${codeNovo}. `
          + `Ele expira em ${EXPIRY_MINUTES} minutos. Se não foi você, ignore este e-mail.`,
      });
    }
    res.json({
      message: finalidade === 'trocar_login'
        ? 'Códigos enviados para o e-mail atual e para o novo e-mail.'
        : 'Código enviado para o seu e-mail atual.',
      expira_em_minutos: EXPIRY_MINUTES,
    });
  } catch (error) {
    if (respondUnavailable(res, error)) return;
    if (error.code === 'EMAIL_SEND_FAILED') {
      return res.status(502).json({ code: error.code, message: 'Não foi possível enviar o e-mail agora. Tente novamente.' });
    }
    throw error;
  }
});

async function validateCode(req, finalidade, code, codeNovo) {
  const rows = await db.query(
    `SELECT * FROM codigos_verificacao
      WHERE id_empresa = ? AND id_usuario = ? AND finalidade = ? AND usado_em IS NULL
      ORDER BY criado_em DESC LIMIT 1`,
    [req.ctx.usuario.id_empresa, req.ctx.id_usuario, finalidade]
  );
  const record = rows[0];
  if (!record) return { error: 'Nenhum código ativo. Solicite um novo código.' };
  if (new Date(record.expira_em).getTime() < Date.now()) {
    return { error: 'Código expirado. Solicite um novo código.' };
  }
  if (record.tentativas >= MAX_ATTEMPTS) {
    return { error: 'Limite de tentativas atingido. Solicite um novo código.' };
  }
  const okAtual = typeof code === 'string' && hashCode(code.trim()) === record.codigo_hash;
  const okNovo = !record.codigo_novo_hash
    || (typeof codeNovo === 'string' && hashCode(codeNovo.trim()) === record.codigo_novo_hash);
  if (!okAtual || !okNovo) {
    await db.query(
      'UPDATE codigos_verificacao SET tentativas = tentativas + 1 WHERE id_codigo = ?',
      [record.id_codigo]
    );
    return { error: 'Código incorreto.' };
  }
  return { record };
}

router.post('/senha', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const novaSenha = req.body?.nova_senha;
  if (typeof novaSenha !== 'string' || novaSenha.length < 8) {
    return res.status(422).json({ message: 'A nova senha deve ter pelo menos 8 caracteres.' });
  }
  try {
    const { record, error } = await validateCode(req, 'trocar_senha', req.body?.codigo);
    if (error) return res.status(400).json({ message: error });
    const user = await currentUser(req);
    const hash = await bcrypt.hash(novaSenha, 10);
    await db.withTransaction(async connection => {
      await connection.execute(
        'UPDATE usuarios SET senha_hash = ? WHERE id_usuario = ? AND id_empresa = ?',
        [hash, user.id_usuario, user.id_empresa]
      );
      await connection.execute(
        'UPDATE codigos_verificacao SET usado_em = CURRENT_TIMESTAMP WHERE id_codigo = ?',
        [record.id_codigo]
      );
    });
    res.json({ message: 'Senha alterada com sucesso.', token: issueToken(user) });
  } catch (error) {
    if (respondUnavailable(res, error)) return;
    throw error;
  }
});

router.post('/login', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const { record, error } = await validateCode(
      req, 'trocar_login', req.body?.codigo, req.body?.codigo_novo_email
    );
    if (error) return res.status(400).json({ message: error });
    const user = await currentUser(req);
    const novoEmail = record.novo_email;
    await db.withTransaction(async connection => {
      await connection.execute(
        `UPDATE usuarios SET email = ?, login_normalizado = ?
          WHERE id_usuario = ? AND id_empresa = ?`,
        [novoEmail, novoEmail, user.id_usuario, user.id_empresa]
      );
      await connection.execute(
        'UPDATE codigos_verificacao SET usado_em = CURRENT_TIMESTAMP WHERE id_codigo = ?',
        [record.id_codigo]
      );
    });
    res.json({
      message: 'Login alterado com sucesso. Use o novo e-mail para entrar.',
      email: novoEmail,
      token: issueToken(user),
    });
  } catch (error) {
    if (respondUnavailable(res, error)) return;
    if (error.code === '23505') {
      return res.status(409).json({ message: 'Este e-mail já está em uso.' });
    }
    throw error;
  }
});

module.exports = router;
