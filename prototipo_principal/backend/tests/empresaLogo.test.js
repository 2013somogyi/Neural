const test = require('node:test');
const assert = require('node:assert/strict');
const { validateLogoUrl } = require('../src/utils/empresaLogo');

test('logo vazio/null significa sem logotipo', () => {
  assert.deepEqual(validateLogoUrl(null), { ok: true, value: null });
  assert.deepEqual(validateLogoUrl(''), { ok: true, value: null });
  assert.deepEqual(validateLogoUrl(undefined), { ok: true, value: undefined });
});

test('aceita data URL de imagem até ~2 MB de arquivo', () => {
  const small = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(validateLogoUrl(small).ok, true);
  // 2 MB de arquivo => ~2,67 MB de base64
  const big = 'data:image/jpeg;base64,' + 'A'.repeat(2_670_000);
  assert.equal(validateLogoUrl(big).ok, true);
  const huge = 'data:image/jpeg;base64,' + 'A'.repeat(3_100_000);
  assert.equal(validateLogoUrl(huge).ok, false);
});

test('aceita URL http(s) e caminho, recusa lixo', () => {
  assert.equal(validateLogoUrl('https://exemplo.com/logo.png').ok, true);
  assert.equal(validateLogoUrl('/img/logo.png').ok, true);
  assert.equal(validateLogoUrl('logo.png').ok, false);
  assert.equal(validateLogoUrl('null').ok, false);
  assert.equal(validateLogoUrl('data:text/html;base64,PHNjcmlwdD4=').ok, false);
  assert.equal(validateLogoUrl(123).ok, false);
});
