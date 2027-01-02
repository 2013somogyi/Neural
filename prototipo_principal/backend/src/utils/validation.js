const cpfCnpj = require('cpf-cnpj-validator');
const validator = require('validator');

function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '');
}

function isValidCnpj(value) {
  return cpfCnpj.cnpj.isValid(digitsOnly(value));
}

function isValidCpf(value) {
  return cpfCnpj.cpf.isValid(digitsOnly(value));
}

function isValidEmail(value) {
  return validator.isEmail(String(value || '').trim());
}

// Fase tester 2027-01-02 (validação de entrada): campo de texto só
// aceita texto (ou número finito, convertido) dentro do tamanho da
// coluna. Objeto/array/booleano vindos da API viravam "[object
// Object]" gravado ou erro interno 500 no banco; texto gigante
// estourava o VARCHAR e também virava 500 em vez de 400 honesto.
function isValidText(value, maxLength = 255) {
  if (typeof value === 'number') return Number.isFinite(value);
  return typeof value === 'string' && value.trim().length <= maxLength;
}

// Número não negativo só de número ou texto numérico: Number(true),
// Number([]) e Number([5]) convertiam tipo errado em 1/0/5, e
// Number(null) em 0 gravando null em coluna NOT NULL.
function isValidNonNegativeNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0;
  if (typeof value !== 'string' || !value.trim()) return false;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0;
}

module.exports = {
  digitsOnly, isValidCnpj, isValidCpf, isValidEmail,
  isValidText, isValidNonNegativeNumber
};
