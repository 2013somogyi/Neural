// Validação do logotipo da empresa (empresas.logo_url, TEXT no PostgreSQL).
// Aceita: vazio/null (sem logotipo), data URL de imagem (upload de
// Configurações, arquivo de até 2 MB => ~2,7 MB em base64), URL http(s)
// ou caminho absoluto. Qualquer outra coisa é recusada com erro claro,
// em vez de ser salva quebrada ou ignorada em silêncio.
const MAX_LOGO_DATA_URL_LENGTH = 3_000_000;
const MAX_LOGO_URL_LENGTH = 2048;
const DATA_URL_RE = /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=\s]+$/;

function validateLogoUrl(value) {
  if (value === undefined) return { ok: true, value: undefined };
  if (value === null) return { ok: true, value: null };
  if (typeof value !== 'string') {
    return { ok: false, message: 'Logotipo inválido.' };
  }
  const v = value.trim();
  if (!v) return { ok: true, value: null };
  if (v.startsWith('data:')) {
    if (!DATA_URL_RE.test(v)) {
      return { ok: false, message: 'Logotipo inválido: envie uma imagem PNG, JPG, WEBP, GIF ou SVG.' };
    }
    if (v.length > MAX_LOGO_DATA_URL_LENGTH) {
      return { ok: false, message: 'Logotipo muito grande: envie uma imagem de até 2 MB.' };
    }
    return { ok: true, value: v };
  }
  if (/^https?:\/\//i.test(v) || v.startsWith('/')) {
    if (v.length > MAX_LOGO_URL_LENGTH) {
      return { ok: false, message: 'URL do logotipo muito longa.' };
    }
    return { ok: true, value: v };
  }
  return { ok: false, message: 'Logotipo inválido: envie uma imagem ou uma URL válida.' };
}

module.exports = { validateLogoUrl, MAX_LOGO_DATA_URL_LENGTH, MAX_LOGO_URL_LENGTH };
