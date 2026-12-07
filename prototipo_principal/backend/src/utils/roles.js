const databaseToApiRole = Object.freeze({
  MASTER: 'Master',
  GERENTE: 'Gerente',
  TECNICO: 'Tecnico'
});

const apiToDatabaseRole = Object.freeze({
  Master: 'MASTER',
  Gerente: 'GERENTE',
  Tecnico: 'TECnico'.replace('TECnico', 'TECNICO')
});

function toApiRole(role) {
  return databaseToApiRole[String(role || '').toUpperCase()] || null;
}

function toDatabaseRole(role) {
  return apiToDatabaseRole[String(role || '')] || null;
}

module.exports = { toApiRole, toDatabaseRole };
