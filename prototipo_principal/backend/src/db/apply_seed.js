'use strict';
const mysql = require('mysql2/promise');
const fs = require('node:fs');
const path = require('node:path');

const seedPath = path.join(__dirname, '../../../infoTestes/seed_demo.sql');

async function main() {
  const raw = fs.readFileSync(seedPath, 'utf8');

  // Strip single-line SQL comments and split on semicolons
  const stmts = raw
    .replace(/--[^\n]*/g, '')
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  const c = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
  });

  let ok = 0;
  for (const stmt of stmts) {
    try {
      const [r] = await c.query(stmt);
      ok++;
      if (/^SELECT/i.test(stmt)) {
        console.log(JSON.stringify(r, null, 2));
      } else {
        console.log('[ok]', stmt.slice(0, 70).replace(/\s+/g, ' '));
      }
    } catch (e) {
      console.error('[FAIL]', e.message.slice(0, 150));
      console.error('  stmt:', stmt.slice(0, 120));
      await c.end();
      process.exitCode = 1;
      return;
    }
  }

  console.log('\nSeed completo. Total de statements:', ok);
  await c.end();
}

main().catch(e => { console.error('FATAL:', e.message); process.exitCode = 1; });
