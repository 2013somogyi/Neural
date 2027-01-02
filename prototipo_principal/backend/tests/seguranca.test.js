const test = require('node:test');
const assert = require('node:assert/strict');
const { rateLimiter, clientIpFromRequest } = require('../src/middleware/rateLimiter');
const { ativoDaListagem } = require('../src/utils/listagemAtivo');
const { isValidText, isValidNonNegativeNumber } = require('../src/utils/validation');

// Regressão da fase tester de 2026-12-31: o limite de tentativas usava o
// X-Forwarded-For inteiro como chave, então trocar o prefixo do cabeçalho
// a cada tentativa furava o limite de login. A chave é o último item,
// acrescentado pelo proxy.
test('clientIpFromRequest usa o último item do X-Forwarded-For', () => {
  assert.equal(
    clientIpFromRequest({ headers: { 'x-forwarded-for': '1.2.3.4, 203.0.113.9' }, socket: {} }),
    '203.0.113.9'
  );
  assert.equal(
    clientIpFromRequest({ headers: { 'x-forwarded-for': '203.0.113.9' }, socket: {} }),
    '203.0.113.9'
  );
  assert.equal(
    clientIpFromRequest({ headers: {}, socket: { remoteAddress: '127.0.0.1' } }),
    '127.0.0.1'
  );
});

test('rateLimiter não é furado trocando o prefixo do X-Forwarded-For', () => {
  const limiter = rateLimiter({ windowMs: 60000, max: 3, message: 'limite' });
  const run = (forwarded) => {
    let status = 200;
    const req = {
      headers: { 'x-forwarded-for': forwarded },
      socket: { remoteAddress: '10.0.0.1' },
      baseUrl: '/api/auth',
      path: '/login'
    };
    const res = { status(code) { status = code; return this; }, json() { return this; } };
    let nextCalled = false;
    limiter(req, res, () => { nextCalled = true; });
    return nextCalled ? 200 : status;
  };
  assert.equal(run('198.51.100.1, 203.0.113.9'), 200);
  assert.equal(run('198.51.100.2, 203.0.113.9'), 200);
  assert.equal(run('198.51.100.3, 203.0.113.9'), 200);
  assert.equal(run('198.51.100.4, 203.0.113.9'), 429);
});

// Regressão da fase tester de 2027-01-01 (isolamento/autorização): a
// listagem de fornecedores aceitava ?ativo=0 de qualquer perfil, então
// técnico via fornecedores inativados chamando a API direto, diferente
// de clientes e estoque. Inativos são só para gerente/Master.
test('ativoDaListagem: inativos só para gerente/Master', () => {
  const req = (perfil, ativo) => ({ query: { ativo }, user: { perfil } });
  assert.equal(ativoDaListagem(req('TECNICO', '0')), 1);
  assert.equal(ativoDaListagem(req('GERENTE', '0')), 0);
  assert.equal(ativoDaListagem(req('MASTER', '0')), 0);
  assert.equal(ativoDaListagem(req('GERENTE', undefined)), 1);
  assert.equal(ativoDaListagem(req('TECNICO', '1')), 1);
});


// Regressão da fase tester de 2027-01-02 (validação/injeção/XSS):
// campos de texto aceitavam objeto/array/booleano chamando a API
// direto (virava "[object Object]" gravado ou erro interno 500) e
// texto gigante estourava a coluna; números aceitavam true/[]/[5]
// via Number() e null gravava null em coluna NOT NULL.
test('isValidText recusa tipo errado e texto gigante', () => {
  assert.equal(isValidText('Cliente Teste'), true);
  assert.equal(isValidText(123), true);
  assert.equal(isValidText({ nome: 'x' }), false);
  assert.equal(isValidText(['x']), false);
  assert.equal(isValidText(true), false);
  assert.equal(isValidText(null), false);
  assert.equal(isValidText('a'.repeat(256)), false);
  assert.equal(isValidText('a'.repeat(255)), true);
  assert.equal(isValidText('a'.repeat(101), 100), false);
});

test('isValidNonNegativeNumber recusa tipo errado e negativo', () => {
  assert.equal(isValidNonNegativeNumber(0), true);
  assert.equal(isValidNonNegativeNumber('12.50'), true);
  assert.equal(isValidNonNegativeNumber(-1), false);
  assert.equal(isValidNonNegativeNumber('-1'), false);
  assert.equal(isValidNonNegativeNumber(true), false);
  assert.equal(isValidNonNegativeNumber([]), false);
  assert.equal(isValidNonNegativeNumber([5]), false);
  assert.equal(isValidNonNegativeNumber({}), false);
  assert.equal(isValidNonNegativeNumber(null), false);
  assert.equal(isValidNonNegativeNumber(''), false);
  assert.equal(isValidNonNegativeNumber('abc'), false);
});
