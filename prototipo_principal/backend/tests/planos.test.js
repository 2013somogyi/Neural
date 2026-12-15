const test = require('node:test');
const assert = require('node:assert/strict');
const { PLANS, getPlan } = require('../src/config/plans');
const { requireFeature } = require('../src/middleware/subscription');

// Matriz conforme a documentação comercial: Básico é o essencial
// (clientes, equipamentos/OS, fornecedores, equipe, controle
// operacional) até 100 OS/mês; Avançado adiciona relatórios
// avançados, importação/exportação, maior capacidade e ferramentas
// adicionais (Visão geral e Estoque).
test('matriz de permissões por plano', () => {
  assert.deepEqual({ ...PLANS.BASICO.features }, {
    dashboard: false,
    estoque: false,
    relatorios: false,
    exportacao: false,
    importacao: false
  });
  assert.deepEqual({ ...PLANS.PRO.features }, {
    dashboard: true,
    estoque: true,
    relatorios: true,
    exportacao: true,
    importacao: true
  });
  assert.equal(PLANS.BASICO.preco_centavos, 15900);
  assert.equal(PLANS.PRO.preco_centavos, 25900);
  assert.equal(PLANS.BASICO.limite_os_mes, 100);
  assert.equal(PLANS.PRO.limite_os_mes, null);
  assert.equal(getPlan('basico').codigo, 'BASICO');
  assert.equal(getPlan('inexistente'), null);
});

function runFeature(feature, ctx) {
  return new Promise(resolve => {
    const req = { ctx };
    const res = {
      statusCode: null,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; resolve({ req, res: this, nextCalled: false }); }
    };
    requireFeature(feature)(req, res, () => resolve({ req, res, nextCalled: true }));
  });
}

test('requireFeature recusa o Básico e libera o Avançado', async () => {
  for (const feature of ['dashboard', 'estoque', 'relatorios', 'exportacao', 'importacao']) {
    const basico = await runFeature(feature, {
      perfil: 'GERENTE', plano: 'BASICO', empresa: { modelo_estoque: 'Com Estoque' }
    });
    assert.equal(basico.nextCalled, false, feature);
    assert.equal(basico.res.statusCode, 403, feature);
    assert.equal(basico.res.body.code, 'PLAN_FEATURE_REQUIRED', feature);
    assert.match(basico.res.body.message, /plano avançado/, feature);

    const avancado = await runFeature(feature, {
      perfil: 'GERENTE', plano: 'PRO', empresa: { modelo_estoque: 'Com Estoque' }
    });
    assert.equal(avancado.nextCalled, true, feature);
  }
});

test('requireFeature: Master passa, sem plano é recusado', async () => {
  const master = await runFeature('relatorios', { perfil: 'MASTER', plano: null });
  assert.equal(master.nextCalled, true);

  const semPlano = await runFeature('relatorios', { perfil: 'GERENTE', plano: null });
  assert.equal(semPlano.nextCalled, false);
  assert.equal(semPlano.res.body.plano_atual, 'SEM_PLANO');
});
