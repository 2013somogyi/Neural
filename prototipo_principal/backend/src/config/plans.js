// Matriz de permissões por plano (documentação comercial):
// Básico = essencial (clientes, equipamentos/OS, fornecedores, equipe,
// controle operacional), até 100 OS/mês. Avançado = tudo do Básico +
// relatórios avançados, importação/exportação, maior capacidade
// (OS ilimitadas) e ferramentas adicionais (Visão geral e Estoque).
// Equipe (administradores e técnicos) ilimitada nos dois planos
// (decisão do Lucas, 2026-12-15): nenhum limite de usuários aqui.
const PLANS = Object.freeze({
  BASICO: Object.freeze({
    codigo: 'BASICO',
    nome: 'Plano básico',
    preco_centavos: 15900,
    limite_os_mes: 100,
    features: Object.freeze({
      dashboard: false, estoque: false, relatorios: false,
      exportacao: false, importacao: false
    })
  }),
  PRO: Object.freeze({
    codigo: 'PRO',
    nome: 'Plano avançado',
    preco_centavos: 25900,
    limite_os_mes: null,
    features: Object.freeze({
      dashboard: true, estoque: true, relatorios: true,
      exportacao: true, importacao: true
    })
  })
});

function getPlan(codigo) {
  if (!codigo) return null;
  return PLANS[String(codigo).toUpperCase()] || null;
}

module.exports = { PLANS, getPlan };
