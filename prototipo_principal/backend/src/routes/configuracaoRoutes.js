const express = require('express');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');
const { requirePermission, getTenantId } = require('../auth/permissions');
const { requireActiveSubscription } = require('../middleware/subscription');
const { getPlan } = require('../config/plans');

// Configurações por categoria (Ordens de serviço, Estoque e compras,
// Financeiro, Notificações, Preferências) guardadas como JSONB em
// empresa_configuracoes. Antes essas telas "salvavam" só no estado do
// navegador com um timer e mostravam sucesso sem persistir nada.
// Requer a migration 003_empresa_configuracoes.sql no banco; sem a
// tabela, a rota responde 503 com instrução clara em vez de fingir.
const CATEGORIAS = ['ordens-servico', 'estoque-compras', 'financeiro', 'notificacoes', 'preferencias'];
const MAX_DADOS_LENGTH = 100_000;

const router = express.Router();
router.use(authMiddleware, requireActiveSubscription);

function tabelaAusente(error) {
  return error && error.code === '42P01';
}

function responderTabelaAusente(res) {
  return res.status(503).json({
    code: 'MIGRATION_REQUIRED',
    message: 'Configurações ainda não ativadas no banco: rode a migration 003_empresa_configuracoes.sql no Supabase.'
  });
}

// Estoque é ferramenta do plano avançado: a categoria de configurações
// dele segue a mesma trava do módulo (backend recusa, não só a tela).
function requireFeatureDaCategoria(req, res, next) {
  if (req.params.categoria !== 'estoque-compras') return next();
  if (req.ctx?.perfil === 'MASTER') return next();
  const plan = getPlan(req.ctx?.plano);
  if (!plan?.features.estoque) {
    return res.status(403).json({
      code: 'PLAN_FEATURE_REQUIRED',
      message: 'O controle de estoque faz parte do plano avançado. O gerente pode fazer upgrade em Meu perfil > Plano da empresa.',
      feature: 'estoque',
      plano_atual: plan?.codigo || 'SEM_PLANO',
      plano_necessario: 'PRO'
    });
  }
  return next();
}

router.get('/:categoria', requirePermission('configuracoes', 'read'), requireFeatureDaCategoria, async (req, res) => {
  const { categoria } = req.params;
  if (!CATEGORIAS.includes(categoria)) {
    return res.status(404).json({ message: 'Categoria de configuração não encontrada.' });
  }
  try {
    const rows = await db.query(
      'SELECT dados FROM empresa_configuracoes WHERE id_empresa=? AND categoria=?',
      [getTenantId(req), categoria]
    );
    res.json({ categoria, dados: rows[0]?.dados || null });
  } catch (error) {
    if (tabelaAusente(error)) return responderTabelaAusente(res);
    throw error;
  }
});

router.put('/:categoria', requirePermission('configuracoes', 'update'), requireFeatureDaCategoria, async (req, res) => {
  const { categoria } = req.params;
  if (!CATEGORIAS.includes(categoria)) {
    return res.status(404).json({ message: 'Categoria de configuração não encontrada.' });
  }
  const dados = req.body?.dados;
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Dados de configuração inválidos.' });
  }
  // Tipos validados: config com tipo errado quebrava outras rotas
  // (ex.: estoqueMinimoGlobal "abc" impedia cadastrar peça).
  const boolFields = ['numeracaoAutomatica', 'permitirDescontoOrcamento',
    'exigirIdentificacaoEquipamento', 'exigirDescricaoProblema',
    'controlarEstoque', 'permitirEstoqueNegativo', 'permitirDescontoOS'];
  const numFields = ['garantiaServicoDias', 'garantiaPecasDias',
    'validadeOrcamentoDias', 'estoqueMinimoGlobal', 'margemLucroDefault', 'rowsPerPage'];
  for (const field of boolFields) {
    if (dados[field] !== undefined && typeof dados[field] !== 'boolean') {
      return res.status(422).json({ code: 'VALIDATION_ERROR', message: `Configuração ${field} deve ser verdadeira ou falsa.` });
    }
  }
  for (const field of numFields) {
    if (dados[field] !== undefined && !Number.isFinite(Number(dados[field]))) {
      return res.status(422).json({ code: 'VALIDATION_ERROR', message: `Configuração ${field} deve ser um número.` });
    }
    if (dados[field] !== undefined) dados[field] = Number(dados[field]);
  }
  const serialized = JSON.stringify(dados);
  if (serialized.length > MAX_DADOS_LENGTH) {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Configuração muito grande.' });
  }
  try {
    const rows = await db.query(
      `INSERT INTO empresa_configuracoes (id_empresa, categoria, dados)
       VALUES (?, ?, ?::jsonb)
       ON CONFLICT (id_empresa, categoria) DO UPDATE
         SET dados=EXCLUDED.dados, atualizado_em=CURRENT_TIMESTAMP
       RETURNING dados`,
      [getTenantId(req), categoria, serialized]
    );
    res.json({ message: 'Configurações salvas.', categoria, dados: rows[0]?.dados || dados });
  } catch (error) {
    if (tabelaAusente(error)) return responderTabelaAusente(res);
    throw error;
  }
});

module.exports = router;
