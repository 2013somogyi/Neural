const test = require('node:test');
const assert = require('node:assert/strict');
const { validateFotoUrl } = require('../src/utils/fotoUsuario');

test('foto do usuário: aceita vazio, data URL de imagem, http(s) e caminho', () => {
  assert.deepEqual(validateFotoUrl(undefined), { ok: true, value: undefined });
  assert.deepEqual(validateFotoUrl(null), { ok: true, value: null });
  assert.deepEqual(validateFotoUrl('  '), { ok: true, value: null });
  assert.equal(validateFotoUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==').ok, true);
  assert.equal(validateFotoUrl('data:image/png;base64,iVBORw0KGgo=').ok, true);
  assert.equal(validateFotoUrl('https://exemplo.com/foto.jpg').ok, true);
  assert.equal(validateFotoUrl('/img/foto.jpg').ok, true);
});

test('foto do usuário: recusa inválida, SVG e grande demais', () => {
  assert.equal(validateFotoUrl('data:text/html;base64,PHNjcmlwdD4=').ok, false);
  assert.equal(validateFotoUrl('data:image/svg+xml;base64,PHN2Zz4=').ok, false);
  assert.equal(validateFotoUrl('javascript:alert(1)').ok, false);
  assert.equal(validateFotoUrl(123).ok, false);
  const grande = 'data:image/jpeg;base64,' + 'A'.repeat(3_000_001);
  assert.equal(validateFotoUrl(grande).ok, false);
});
