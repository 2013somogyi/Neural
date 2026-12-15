const { getPlan } = require('../config/plans');

function requireActiveSubscription(req, res, next) {
  if (req.ctx?.perfil === 'MASTER') return next();
  const subscription = req.ctx?.assinatura;
  if (!subscription || subscription.status !== 'ACTIVE') {
    return res.status(403).json({
      code: 'SUBSCRIPTION_REQUIRED',
      message: 'Sua assinatura não está ativa. Regularize o plano para continuar usando o sistema.',
      status_assinatura: subscription?.status || 'NONE',
      checkout_url: '/checkout'
    });
  }
  return next();
}

const FEATURE_LABELS = {
  dashboard: 'A Visão geral',
  estoque: 'O controle de estoque',
  relatorios: 'Os relatórios avançados',
  exportacao: 'A exportação de dados',
  importacao: 'A importação de dados'
};

function requireFeature(feature) {
  return (req, res, next) => {
    if (req.ctx?.perfil === 'MASTER') return next();
    const plan = getPlan(req.ctx?.plano);
    if (!plan?.features[feature]) {
      return res.status(403).json({
        code: 'PLAN_FEATURE_REQUIRED',
        message: `${FEATURE_LABELS[feature] || 'Este recurso'} faz parte do plano avançado. O gerente pode fazer upgrade em Meu perfil > Plano da empresa.`,
        feature,
        plano_atual: plan?.codigo || 'SEM_PLANO',
        plano_necessario: 'PRO'
      });
    }
    if (feature === 'estoque' && req.ctx?.empresa?.modelo_estoque !== 'Com Estoque') {
      return res.status(403).json({ code: 'STOCK_MODULE_DISABLED', message: 'O módulo de estoque está desativado para esta empresa (modelo \'Sem Estoque\').' });
    }
    next();
  };
}

module.exports = { requireActiveSubscription, requireFeature, FEATURE_LABELS };
