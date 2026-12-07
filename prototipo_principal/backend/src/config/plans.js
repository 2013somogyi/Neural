const PLANS = Object.freeze({
  BASICO: Object.freeze({
    codigo: 'BASICO',
    nome: 'Plano básico',
    preco_centavos: 15900,
    limite_os_mes: 100,
    features: Object.freeze({ dashboard: false, estoque: false })
  }),
  PRO: Object.freeze({
    codigo: 'PRO',
    nome: 'Plano avançado',
    preco_centavos: 25900,
    limite_os_mes: null,
    features: Object.freeze({ dashboard: true, estoque: true })
  })
});

function getPlan(codigo) {
  if (!codigo) return null;
  return PLANS[String(codigo).toUpperCase()] || null;
}

module.exports = { PLANS, getPlan };
