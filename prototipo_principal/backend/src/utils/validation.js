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

module.exports = { digitsOnly, isValidCnpj, isValidCpf, isValidEmail };
