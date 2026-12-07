const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');

function splitStatements(sql) {
  const source = sql.replace(/^\uFEFF/, '');
  const statements = [];
  let statement = '';
  let quote = null;
  let lineComment = false;
  let blockComment = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    const next = source[index + 1];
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
  const dbName = process.env.DB_NAME;
  if (!dbName || !process.env.DB_USER) throw new Error('Configure DB_NAME e DB_USER.');
  if (dbName.toLowerCase() !== 'neural') throw new Error(`A migration só pode ser aplicada à base NEURAL.`);

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: dbName,
    timezone: 'Z',
    multipleStatements: false
  });
  let lockAcquired = false;
  try {
    await connection.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         migration_id VARCHAR(120) NOT NULL,
         checksum CHAR(64) NOT NULL,
         applied_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
         PRIMARY KEY (migration_id)
       ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
    );
    const [lockRows] = await connection.execute('SELECT GET_LOCK(?, 0) AS acquired', [`neural:migrations:${dbName}`]);
    lockAcquired = lockRows[0]?.acquired === 1;
    if (!lockAcquired) throw new Error('Outra execução de migration está ativa.');

    const migrationsDirectory = path.join(__dirname, 'migrations');
    const files = (await fs.readdir(migrationsDirectory))
      .filter(file => /^\d+.+\.sql$/i.test(file))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    for (const file of files) {
      const migrationId = file.replace(/\.sql$/i, '');
      const sql = await fs.readFile(path.join(migrationsDirectory, file), 'utf8');
      const checksum = crypto.createHash('sha256').update(sql).digest('hex');
      const [rows] = await connection.execute(
        'SELECT checksum FROM schema_migrations WHERE migration_id = ?',
        [migrationId]
      );
      if (rows[0]) {
        if (rows[0].checksum !== checksum) throw new Error(`Migration ${migrationId} já aplicada foi alterada.`);
        console.log(`Migration ${migrationId} já aplicada.`);
        continue;
      }
      for (const statement of splitStatements(sql)) await connection.query(statement);
      await connection.execute(
        'INSERT INTO schema_migrations (migration_id, checksum) VALUES (?, ?)',
        [migrationId, checksum]
      );
      console.log(`Migration ${migrationId} concluída.`);
    }
  } finally {
    if (lockAcquired) await connection.execute('SELECT RELEASE_LOCK(?)', [`neural:migrations:${dbName}`]);
    await connection.end();
  }
}

if (require.main === module) {
  runMigration().catch(error => {
    console.error(`Falha ao executar migration: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { splitStatements, runMigration };
