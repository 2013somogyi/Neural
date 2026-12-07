const planFeatures = {
  BASICO: [
    { text: 'Clientes, OS e fornecedores', locked: false },
    { text: 'Até 100 OS por mês', locked: false },
    { text: 'Dashboard', locked: true },
    { text: 'Estoque', locked: true }
  ],
  PRO: [
    { text: 'Clientes, OS e fornecedores', locked: false },
    { text: 'OS ilimitadas', locked: false },
    { text: 'Dashboard', locked: false },
    { text: 'Estoque', locked: false }
  ]
};

function formatPlan(plan) {
  const isBasic = plan.codigo === 'BASICO';
  const price = plan.preco_centavos / 100;

  return {
    id: plan.codigo.toLowerCase(),
    codigo: plan.codigo,
    name: isBasic ? 'Plano básico' : 'Plano avançado',
    price,
    priceLabel: `R$ ${price.toFixed(2).replace('.', ',')}`,
    description: isBasic
      ? 'Clientes, OS e fornecedores. Até 100 OS por mês.'
      : 'Tudo do Básico, Dashboard e Estoque, sem limite de OS.',
    features: planFeatures[plan.codigo],
    featured: plan.codigo === 'PRO'
  };
}

export const subscriptionPlans = [
  formatPlan({ codigo: 'BASICO', preco_centavos: 15900 }),
  formatPlan({ codigo: 'PRO', preco_centavos: 25900 })
];

export async function loadSubscriptionPlans() {
  const response = await fetch(`${import.meta.env.VITE_API_URL || '/api'}/auth/plans`);
  if (!response.ok) throw new Error('Não foi possível carregar os planos.');
  const data = await response.json();
  if (!Array.isArray(data.plans) || data.plans.length === 0) {
    throw new Error('A API não retornou planos disponíveis.');
  }
  return data.plans.map(formatPlan);
}
