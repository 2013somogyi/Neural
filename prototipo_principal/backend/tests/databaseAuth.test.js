const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { authenticateDatabaseUser } = require('../src/services/databaseAuth');

test('autentica usuário ativo do banco por login ou e-mail com senha em usuarios', async () => {
  const senhaHash = await bcrypt.hash('senha-segura', 4);
  const expectedUser = { id_usuario: 12, senha_hash: senhaHash };
  const db = {
    async query(sql, values) {
      assert.match(sql, /u\.senha_hash/);
      assert.match(sql, /u\.login_normalizado = \? OR LOWER\(u\.email\) = \?/);
      assert.deepEqual(values, ['lucas', 'lucas']);
      return [expectedUser];
    }
  };

  assert.equal(await authenticateDatabaseUser(db, 'lucas', 'senha-segura'), expectedUser);
});

test('recusa senha incorreta e usuário sem hash salvo na tabela', async () => {
  const senhaHash = await bcrypt.hash('senha-segura', 4);
  const makeDb = user => ({ query: async () => [user] });

  assert.equal(
    await authenticateDatabaseUser(makeDb({ senha_hash: senhaHash }), 'lucas', 'errada'),
    null
  );
  assert.equal(
    await authenticateDatabaseUser(makeDb({ senha_hash: null }), 'lucas', 'senha-segura'),
    null
  );
});

test('recusa resultados ambíguos para o mesmo login ou e-mail', async () => {
  const db = { query: async () => [{}, {}] };
  assert.equal(await authenticateDatabaseUser(db, 'lucas', 'senha-segura'), null);
});
