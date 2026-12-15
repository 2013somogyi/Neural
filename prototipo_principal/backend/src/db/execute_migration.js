const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createPool, rewriteSql } = require('./postgresCompat');

function splitStatements(sql) {
  const source = sql.replace(/^\uFEFF/, '');
  const statements = [];
  let statement = '';
  let quote = null;
  let dollarQuote = null;
  let lineComment = false;
  let blockComment = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    const next = source[index + 1];
    if (dollarQuote) {
      // Bloco DO $$ ... $$ (migration 006): ponto e vírgula interno
      // não separa comandos.
      if (source.startsWith(dollarQuote, index)) {
        statement += dollarQuote;
        index += dollarQuote.length - 1;
        dollarQuote = null;
      } else {
        statement += character;
      }
      continue;
    }
    if (lineComment) {
      if (character === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (character === '*' && next === '/') {
        blockComment = false;
        index += 1;
      }
      continue;
    }
    if (quote) {
      statement += character;
      if (character === '\\' && quote !== '`' && next) {
        statement += next;
        index += 1;
      } else if (character === quote) {
        if (next === quote) {
          statement += next;
          index += 1;
        } else quote = null;
      }
      continue;
    }
    if ((character === '-' && next === '-' && /\s/.test(source[index + 2] || ' '))
      || character === '#') {
      lineComment = true;
      index += character === '-' ? 1 : 0;
    } else if (character === '/' && next === '*') {
      blockComment = true;
      index += 1;
    } else if (character === '\'' || character === '"' || character === '`') {
      quote = character;
      statement += character;
    } else if (character === '$'
      && /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.test(source.slice(index))) {
      dollarQuote = source.slice(index).match(/^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/)[0];
      statement += dollarQuote;
      index += dollarQuote.length - 1;
    } else if (character === ';') {
      if (statement.trim()) statements.push(statement.trim());
      statement = '';
    } else {
      statement += character;
    }
  }
  if (quote) throw new Error('Arquivo SQL terminou com uma string sem fechar.');
  if (blockComment) throw new Error('Arquivo SQL terminou com comentário sem fechar.');
  if (statement.trim()) statements.push(statement.trim());
  return statements;
}

async function runMigration() {
  const pool = createPool();
  let connection;
  let transactionOpen = false;
  try {
    connection = await pool.connect();
    await connection.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         migration_id VARCHAR(120) PRIMARY KEY,
         checksum CHAR(64) NOT NULL,
         applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`
    );
    await connection.query('BEGIN');
    transactionOpen = true;
    const lockResult = await connection.query(
      'SELECT pg_try_advisory_xact_lock(hashtextextended($1, 0)) AS acquired',
      ['neural:supabase:migrations']
    );
    if (!lockResult.rows[0].acquired) throw new Error('Outra execução de migration está ativa.');

    const migrationsDirectory = path.join(__dirname, 'migrations');
    const files = (await fs.readdir(migrationsDirectory))
      .filter(file => /^\d+.+\.sql$/i.test(file))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const completed = [];

    for (const file of files) {
      const migrationId = file.replace(/\.sql$/i, '');
      const sql = await fs.readFile(path.join(migrationsDirectory, file), 'utf8');
      const checksum = crypto.createHash('sha256')
        .update(sql.replace(/\r\n/g, '\n'))
        .digest('hex');
      const { rows } = await connection.query(
        'SELECT checksum FROM schema_migrations WHERE migration_id = $1',
        [migrationId]
      );
      if (rows[0]) {
        if (rows[0].checksum !== checksum) throw new Error(`Migration ${migrationId} já aplicada foi alterada.`);
        completed.push(`Migration ${migrationId} já aplicada.`);
        continue;
      }
      for (const statement of splitStatements(sql)) {
        await connection.query(rewriteSql(statement));
      }
      await connection.query(
        'INSERT INTO schema_migrations (migration_id, checksum) VALUES ($1, $2)',
        [migrationId, checksum]
      );
      completed.push(`Migration ${migrationId} concluída.`);
    }
    await connection.query('COMMIT');
    transactionOpen = false;
    completed.forEach(message => console.log(message));
  } catch (error) {
    if (connection && transactionOpen) await connection.query('ROLLBACK');
    throw error;
  } finally {
    if (connection) connection.release();
    await pool.end();
  }
}

if (require.main === module) {
  runMigration().catch(error => {
    console.error(`Falha ao executar migration: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { splitStatements, runMigration };
