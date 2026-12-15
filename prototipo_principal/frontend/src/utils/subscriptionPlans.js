// Matriz conforme a documentação comercial: Básico é o essencial
// (clientes, equipamentos/OS, fornecedores, equipe, controle
// operacional); Avançado adiciona relatórios avançados,
// importação/exportação, maior capacidade e ferramentas adicionais.
// Decisão do Lucas (2026-12-15): equipe (administradores e técnicos)
// ilimitada nos dois planos — acesso de equipe não é diferencial.
const planFeatures = {
  BASICO: [
    { text: 'Clientes, equipamentos e ordens de serviço', locked: false },
    { text: 'Fornecedores e controle operacional', locked: false },
    { text: 'Equipe ilimitada (administradores e técnicos)', locked: false },
    { text: 'Até 100 OS por mês', locked: false },
    { text: 'Visão geral e controle de estoque', locked: true },
    { text: 'Relatórios avançados (PDF/Excel)', locked: true },
    { text: 'Importação e exportação de dados', locked: true }
  ],
  PRO: [
    { text: 'Tudo do plano básico', locked: false },
    { text: 'Equipe ilimitada (administradores e técnicos)', locked: false },
    { text: 'OS ilimitadas', locked: false },
    { text: 'Visão geral e controle de estoque', locked: false },
    { text: 'Relatórios avançados (PDF/Excel)', locked: false },
    { text: 'Importação e exportação de dados', locked: false }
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
      ? 'O essencial para organizar clientes, equipamentos e atendimentos. Até 100 OS por mês.'
      : 'Tudo do básico, com relatórios avançados, importação/exportação e OS ilimitadas.',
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
