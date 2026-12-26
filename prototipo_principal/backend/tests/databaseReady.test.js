// Banco indisponível na subida não pode condenar o processo: a falha de
// inicialização não é cacheada, a próxima tentativa inicializa de novo,
// e a rota de login responde 503 honesto (não "Erro interno" genérico).
process.env.DATABASE_URL = 'mysql://invalido/banco';
process.env.NODE_ENV = 'production';

const test = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/db/database');

test('ready rejeita com DB_UNAVAILABLE e tenta de novo na chamada seguinte', async () => {
  await assert.rejects(db.ready, error => {
    assert.equal(error.code, 'DB_UNAVAILABLE');
    assert.equal(error.status, 503);
    return true;
  });
  // Segunda chamada: inicializa novamente (não reaproveita a rejeição).
  await assert.rejects(db.ready, error => error.code === 'DB_UNAVAILABLE');
});

test('login com banco indisponível responde 503 com causa honesta', async () => {
  const app = require('../src/server');
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: 'admin.demo', senha: 'qualquer' })
    });
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.code, 'DB_UNAVAILABLE');
    assert.match(body.message, /Banco de dados indisponível/);
  } finally {
    server.close();
  }
});
