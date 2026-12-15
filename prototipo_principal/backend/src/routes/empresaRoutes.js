const express = require('express');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');
const { requirePermission, getTenantId } = require('../auth/permissions');
const { requireActiveSubscription } = require('../middleware/subscription');
const { getPlan } = require('../config/plans');
const { digitsOnly, isValidCnpj, isValidEmail } = require('../utils/validation');
const { normalizeBrazilianPhone } = require('../utils/normalization');
const { validateLogoUrl } = require('../utils/empresaLogo');
const { saoPauloMonthBounds } = require('../utils/monthlyUsage');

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
  if (modelo && !['Com Estoque', 'Sem Estoque'].includes(modelo)) {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Modelo de estoque inválido.' });
  }
  if (req.body.uf && !/^[A-Za-z]{2}$/.test(String(req.body.uf).trim())) {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Informe a UF com 2 letras.' });
  }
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

  // CNPJ é obrigatório no schema (NOT NULL): limpar é recusado com
  // mensagem clara, em vez de estourar 500 no banco.
  let cnpj = null;
  const cnpjEnviado = req.body.cnpj !== undefined;
  if (cnpjEnviado && String(req.body.cnpj).trim() === '') {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'O CNPJ da empresa é obrigatório e não pode ser removido.' });
  }
  if (cnpjEnviado) {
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
      // Campo omitido preserva o valor atual; campo enviado vazio limpa
      // (exceto CNPJ/logo/modelo, tratados à parte).
      `UPDATE empresas SET
        nome=CASE WHEN ? THEN ? ELSE nome END,
        nome_juridico=CASE WHEN ? THEN ? ELSE nome_juridico END,
        cnpj_normalizado=CASE WHEN ? THEN ? ELSE cnpj_normalizado END,
        email=CASE WHEN ? THEN ? ELSE email END,
        telefone_normalizado=CASE WHEN ? THEN ? ELSE telefone_normalizado END,
        logradouro=CASE WHEN ? THEN ? ELSE logradouro END,
        numero=CASE WHEN ? THEN ? ELSE numero END,
        complemento=CASE WHEN ? THEN ? ELSE complemento END,
        bairro=CASE WHEN ? THEN ? ELSE bairro END,
        cidade=CASE WHEN ? THEN ? ELSE cidade END,
        uf=CASE WHEN ? THEN ? ELSE uf END,
        cep=CASE WHEN ? THEN ? ELSE cep END,
        horario_funcionamento=CASE WHEN ? THEN ? ELSE horario_funcionamento END,
        modelo_estoque=COALESCE(?,modelo_estoque),
        logo_url=CASE WHEN ? THEN ? ELSE logo_url END,
        atualizado_em=CURRENT_TIMESTAMP
       WHERE id_empresa=?
       RETURNING *`,
      [
        req.body.nome !== undefined, nomeFantasia,
        req.body.nome_juridico !== undefined || req.body.nome !== undefined, nomeJuridico,
        cnpjEnviado, cnpj,
        req.body.email !== undefined, email,
        telefoneRaw !== undefined, telefone,
        req.body.logradouro !== undefined, req.body.logradouro || null,
        req.body.numero !== undefined, req.body.numero || null,
        req.body.complemento !== undefined, req.body.complemento || null,
        req.body.bairro !== undefined, req.body.bairro || null,
        req.body.cidade !== undefined, req.body.cidade || null,
        req.body.uf !== undefined, req.body.uf ? String(req.body.uf).trim().toUpperCase() : null,
        req.body.cep !== undefined, cepDigits || null,
        req.body.horario_funcionamento !== undefined, req.body.horario_funcionamento || null,
        modelo || null,
        logo.value !== undefined, logo.value ?? null,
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
  // Troca de plano pelo Meu perfil: só gerente (e Master, como antes);
  // técnico nem chega aqui (requirePermission empresa/update) e a API
  // recusa. O checkout do sistema ainda é SIMULADO (rotulado na tela,
  // sem cobrança real) — por isso a troca exige a confirmação explícita
  // desse checkout simulado, nunca acontece em silêncio. Quando a
  // cobrança real existir, este é o ponto que passa a exigir o
  // pagamento confirmado (webhook) antes de aplicar o plano.
  const idEmpresa = getTenantId(req);
  const plan = getPlan(req.body.plano);
  if (!plan) return res.status(400).json({ code: 'INVALID_PLAN', message: 'Plano inválido.' });
  const atual = getPlan(req.ctx.plano);
  if (atual && atual.codigo === plan.codigo) {
    return res.status(400).json({ code: 'SAME_PLAN', message: 'Sua empresa já está neste plano.' });
  }
  const upgrade = !atual || plan.preco_centavos > atual.preco_centavos;
  if (upgrade && req.ctx.perfil !== 'MASTER' && req.body.pagamento_simulado !== true) {
    return res.status(402).json({
      code: 'PLAN_CHANGE_REQUIRES_CHECKOUT',
      message: 'Confirme a troca no checkout (simulado) para mudar de plano.'
    });
  }
  // Downgrade que estoura o limite do plano menor é bloqueado sem
  // apagar nada: a empresa já usou mais OS neste mês do que o Básico
  // permite.
  if (plan.limite_os_mes) {
    const { startUtc: start, endUtc: end } = saoPauloMonthBounds();
    const rows = await db.query(
      'SELECT COUNT(*) total FROM ordens_servico WHERE id_empresa=? AND aberta_em>=? AND aberta_em<?',
      [idEmpresa, start, end]
    );
    const usado = Number(rows[0].total);
    if (usado > plan.limite_os_mes) {
      return res.status(409).json({
        code: 'PLAN_DOWNGRADE_LIMIT',
        message: `Não dá para voltar ao ${plan.nome} agora: sua empresa já registrou ${usado} OS neste mês e o limite dele é ${plan.limite_os_mes} OS/mês. Nada foi alterado.`,
        usado,
        limite: plan.limite_os_mes
      });
    }
  }
  const changed = await db.withTransaction(async connection => {
    const [result] = await connection.execute(
      `UPDATE assinaturas SET plano=? WHERE id_empresa=? AND status='ACTIVE'`,
      [plan.codigo, idEmpresa]
    );
    if (!result.affectedRows) return false;
    // O modelo de estoque acompanha o plano: sem isto, quem fazia
    // upgrade continuava com 'Sem Estoque' e o módulo pago seguia
    // bloqueado; no downgrade ele desliga sem apagar peça nenhuma.
    await connection.execute(
      `UPDATE empresas SET modelo_estoque=? WHERE id_empresa=?`,
      [plan.features.estoque ? 'Com Estoque' : 'Sem Estoque', idEmpresa]
    );
    return true;
  });
  if (!changed) {
    return res.status(409).json({ code: 'NO_ACTIVE_SUBSCRIPTION', message: 'Empresa sem assinatura ativa para trocar de plano.' });
  }
  res.json({ message: `Plano alterado para ${plan.nome}.`, plano: plan });
});

router.get('/assinatura/uso', requirePermission('empresa', 'read'), async (req, res) => {
  const idEmpresa = getTenantId(req);
  const plan = getPlan(req.ctx.plano);
  const { startUtc: start, endUtc: end } = saoPauloMonthBounds();
  const rows = await db.query(
    'SELECT COUNT(*) total FROM ordens_servico WHERE id_empresa=? AND aberta_em>=? AND aberta_em<?',
    [idEmpresa, start, end]
  );
  res.json({ usado: Number(rows[0].total), limite: plan?.limite_os_mes || null });
});

module.exports = router;
