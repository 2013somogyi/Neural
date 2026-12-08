const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('pg');
const {
  createPool,
  getConnectionString,
  getSslConfig,
  rewriteSql
} = require('../src/db/postgresCompat');

test('converte placeholders, aliases e casts mantendo contratos das consultas', () => {
  const sql = rewriteSql(
    `SELECT COUNT(*) AS totalClientes, CAST(id_cliente AS CHAR) AS codigo
       FROM clientes WHERE id_empresa = ? AND nome LIKE '?'`
  );
  assert.equal(sql,
    `SELECT COUNT(*) AS "totalClientes", CAST(id_cliente AS TEXT) AS codigo
       FROM clientes WHERE id_empresa = $1 AND nome LIKE '?'`
  );
});

test('traduz datas e intervalos usados nos dashboards e filtros de OS', () => {
  assert.equal(
    rewriteSql('SELECT DATE_ADD(?, INTERVAL 1 DAY) AS limite'),
    `SELECT ($1::date + INTERVAL '1 day') AS limite`
  );
  assert.equal(
    rewriteSql("SELECT DATE_FORMAT(concluida_em, '%Y-%m') AS mes"),
    `SELECT TO_CHAR(concluida_em, 'YYYY-MM') AS mes`
  );
  assert.equal(
    rewriteSql("SELECT DATE_FORMAT(DATE_SUB(CURRENT_DATE, INTERVAL 5 MONTH), '%Y-%m-01') AS inicio"),
    `SELECT (DATE_TRUNC('month', CURRENT_DATE - INTERVAL '5 month')) AS inicio`
  );
});

test('retorna IDs gerados e trata INSERT IGNORE como conflito idempotente', () => {
  assert.equal(
    rewriteSql('INSERT INTO ordens_servico (id_empresa) VALUES (?)'),
    'INSERT INTO ordens_servico (id_empresa) VALUES ($1) RETURNING id_os'
  );
  assert.equal(
    rewriteSql('INSERT IGNORE INTO os_status_config (id_empresa,status_base) VALUES (?,?)'),
    'INSERT INTO os_status_config (id_empresa,status_base) VALUES ($1,$2) ON CONFLICT DO NOTHING'
  );
});

test('recusa connection strings PostgreSQL malformadas com erro explícito', () => {
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://[';
  try {
    assert.throws(() => createPool(), /DATABASE_URL não é uma URL válida/);
  } finally {
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  }
});

test('usa o certificado CA configurado mantendo a validação TLS ativa', () => {
  const previousSsl = process.env.DB_SSL;
  const previousCa = process.env.DB_SSL_CA;
  process.env.DB_SSL = 'true';
  process.env.DB_SSL_CA = __filename;
  try {
    const config = getSslConfig(new URL('postgresql://user:password@localhost/postgres'));
    assert.equal(config.rejectUnauthorized, true);
    assert.match(config.ca, /converte placeholders/);
  } finally {
    if (previousSsl === undefined) delete process.env.DB_SSL;
    else process.env.DB_SSL = previousSsl;
    if (previousCa === undefined) delete process.env.DB_SSL_CA;
    else process.env.DB_SSL_CA = previousCa;
  }
});

test('aceita o certificado CA PEM diretamente em variável de ambiente', () => {
  const previousSsl = process.env.DB_SSL;
  const previousCa = process.env.DB_SSL_CA;
  const certificate = '-----BEGIN CERTIFICATE-----\ncertificado\n-----END CERTIFICATE-----';
  process.env.DB_SSL = 'true';
  process.env.DB_SSL_CA = certificate;
  try {
    const config = getSslConfig(new URL('postgresql://user:password@localhost/postgres'));
    assert.equal(config.rejectUnauthorized, true);
    assert.equal(config.ca, certificate);
  } finally {
    if (previousSsl === undefined) delete process.env.DB_SSL;
    else process.env.DB_SSL = previousSsl;
    if (previousCa === undefined) delete process.env.DB_SSL_CA;
    else process.env.DB_SSL_CA = previousCa;
  }
});

test('preserva o certificado SSL ao usar sslmode na URL PostgreSQL', () => {
  const parsedUrl = new URL(
    'postgresql://user:password@localhost/postgres?sslmode=require&application_name=neural'
  );
  const ssl = { rejectUnauthorized: true, ca: '-----BEGIN CERTIFICATE-----\nCA\n-----END CERTIFICATE-----' };
  const client = new Client({
    connectionString: getConnectionString(parsedUrl),
    ssl
  });

  assert.deepEqual(client.connectionParameters.ssl, ssl);
  assert.equal(
    new URL(getConnectionString(parsedUrl)).searchParams.get('application_name'),
    'neural'
  );
  assert.equal(new URL(getConnectionString(parsedUrl)).searchParams.has('sslmode'), false);
});
