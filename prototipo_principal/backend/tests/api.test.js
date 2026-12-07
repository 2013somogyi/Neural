const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidCpf, isValidCnpj } = require('../src/utils/validation');
const { normalizeBrazilianPhone } = require('../src/utils/normalization');
const { toApiRole, toDatabaseRole } = require('../src/utils/roles');
const { getOrderVisibilityFilter } = require('../src/services/orderVisibility');
const { splitStatements } = require('../src/db/execute_migration');
const { permissions } = require('../src/auth/permissions');
const { PLANS } = require('../src/config/plans');
const { saoPauloMonthBounds } = require('../src/utils/monthlyUsage');
const { formatarHorarios } = require('../src/utils/horarios');

test('valida documentos brasileiros sem consultar o banco', async t => {
  await t.test('aceita CPF e CNPJ com dígitos verificadores válidos', () => {
    assert.equal(isValidCpf('529.982.247-25'), true);
    assert.equal(isValidCnpj('11.222.333/0001-81'), true);
  });

  await t.test('rejeita documentos inválidos e sequências repetidas', () => {
    assert.equal(isValidCpf('111.111.111-11'), false);
    assert.equal(isValidCnpj('00.000.000/0000-00'), false);
  });
});

test('normaliza telefones para o formato persistido no schema', () => {
  assert.equal(normalizeBrazilianPhone('(11) 98765-4321'), '11987654321');
  assert.equal(normalizeBrazilianPhone('+55 11 3456-7890'), '1134567890');
  assert.equal(normalizeBrazilianPhone('123'), null);
});

test('converte perfis do schema para os nomes usados pela API', () => {
  assert.equal(toApiRole('MASTER'), 'Master');
  assert.equal(toApiRole('TECNICO'), 'Tecnico');
  assert.equal(toDatabaseRole('Gerente'), 'GERENTE');
  assert.equal(toDatabaseRole('Tecnico'), 'TECNICO');
});

test('separa os comandos SQL da migration sem quebrar valores com ponto e vírgula', () => {
  assert.deepEqual(splitStatements([
    '-- comentário',
    'USE NEURAL;',
    "UPDATE empresas SET nome = 'Assistência; Técnica' WHERE nome_juridico IS NULL;",
    ''
  ].join('\n')), [
    'USE NEURAL',
    "UPDATE empresas SET nome = 'Assistência; Técnica' WHERE nome_juridico IS NULL"
  ]);
});

test('centraliza a visibilidade de OS por perfil', () => {
  assert.deepEqual(getOrderVisibilityFilter({ perfil: 'GERENTE' }), { sql: '', values: [] });
  assert.deepEqual(getOrderVisibilityFilter({ perfil: 'MASTER' }), { sql: '', values: [] });
  assert.deepEqual(getOrderVisibilityFilter({ perfil: 'Tecnico', id_tecnico: 9 }), {
    sql: expectVisibilitySql(),
    values: [9]
  });
});

function expectVisibilitySql() {
  return ` AND (
      o.id_tecnico_responsavel IS NULL
      OR o.id_tecnico_responsavel = ?
    )`;
}

test('matriz não permite Técnico deletar recursos', () => {
  assert.equal(permissions.clientes.delete.includes('TECNICO'), false);
  assert.equal(permissions.os.delete.includes('TECNICO'), false);
  assert.equal(permissions.estoque.delete.includes('TECNICO'), false);
  assert.equal(permissions.relatórios.read.includes('TECNICO'), true);
});

test('planos possuem preços e limites esperados', () => {
  assert.equal(PLANS.BASICO.nome, 'Plano básico');
  assert.equal(PLANS.BASICO.preco_centavos, 15900);
  assert.equal(PLANS.BASICO.limite_os_mes, 100);
  assert.equal(PLANS.PRO.nome, 'Plano avançado');
  assert.equal(PLANS.PRO.preco_centavos, 25900);
  assert.equal(PLANS.PRO.limite_os_mes, null);
});

test('janela mensal usa o mês civil de America/Sao_Paulo', () => {
  const bounds = saoPauloMonthBounds(new Date('2026-03-31T23:30:00-03:00'));
  assert.equal(bounds.startUtc.toISOString(), '2026-03-01T03:00:00.000Z');
  assert.equal(bounds.endUtc.toISOString(), '2026-04-01T03:00:00.000Z');
});

test('formata horários em resumo legível', () => {
  const text = formatarHorarios([
    { dia_semana: 1, aberto: 1, abre: '08:00', fecha: '18:00' },
    { dia_semana: 2, aberto: 1, abre: '08:00', fecha: '18:00' },
    { dia_semana: 3, aberto: 1, abre: '08:00', fecha: '18:00' },
    { dia_semana: 4, aberto: 1, abre: '08:00', fecha: '18:00' },
    { dia_semana: 5, aberto: 1, abre: '08:00', fecha: '18:00' }
  ]);
  assert.match(text, /Seg.*Sex 08:00–18:00/);
});
