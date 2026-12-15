// Validação da foto do usuário (usuarios.foto_url, TEXT no PostgreSQL).
// Mesmo padrão do logotipo da empresa: vazio/null (sem foto), data URL
// de imagem (upload de até 2 MB => ~2,7 MB em base64; o frontend ainda
// redimensiona para no máx. 512px antes de enviar), URL http(s) ou
// caminho absoluto. Qualquer outra coisa é recusada com erro claro.
const MAX_FOTO_DATA_URL_LENGTH = 3_000_000;
const MAX_FOTO_URL_LENGTH = 2048;
const DATA_URL_RE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/;

function validateFotoUrl(value) {
  if (value === undefined) return { ok: true, value: undefined };
  if (value === null) return { ok: true, value: null };
  if (typeof value !== 'string') {
    return { ok: false, message: 'Foto inválida.' };
  }
  const v = value.trim();
  if (!v) return { ok: true, value: null };
  if (v.startsWith('data:')) {
    if (!DATA_URL_RE.test(v)) {
      return { ok: false, message: 'Foto inválida: envie uma imagem PNG, JPG, WEBP ou GIF.' };
    }
    if (v.length > MAX_FOTO_DATA_URL_LENGTH) {
      return { ok: false, message: 'Foto muito grande: envie uma imagem de até 2 MB.' };
    }
    return { ok: true, value: v };
  }
  if (/^https?:\/\//i.test(v) || v.startsWith('/')) {
    if (v.length > MAX_FOTO_URL_LENGTH) {
      return { ok: false, message: 'URL da foto muito longa.' };
    }
    return { ok: true, value: v };
  }
  return { ok: false, message: 'Foto inválida: envie uma imagem ou uma URL válida.' };
}

module.exports = { validateFotoUrl, MAX_FOTO_DATA_URL_LENGTH, MAX_FOTO_URL_LENGTH };
