const { digitsOnly } = require('./validation');
const { parsePhoneNumberFromString } = require('libphonenumber-js');

function normalizeBrazilianPhone(value) {
  const raw = String(value || '').trim();
  const parsed = parsePhoneNumberFromString(raw.startsWith('+') ? raw : `+55${digitsOnly(raw)}`, 'BR');
  let phone = parsed?.isValid() ? digitsOnly(parsed.nationalNumber) : null;
  if (!phone) {
    phone = digitsOnly(raw);
  }
  if (phone.startsWith('55') && [12, 13].includes(phone.length)) {
    phone = phone.slice(2);
  }
  return [10, 11].includes(phone.length) ? phone : null;
}

module.exports = { normalizeBrazilianPhone };
