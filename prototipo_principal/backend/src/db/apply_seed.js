'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { createPool, rewriteSql } = require('./postgresCompat');
const { splitStatements } = require('./execute_migration');

const seedPath = path.join(__dirname, '../../../infoTestes/seed_demo.sql');

async function main() {
  const raw = await fs.readFile(seedPath, 'utf8');
  const statements = splitStatements(raw).filter(statement =>
    !/^(USE|SET\s+NAMES|SET\s+FOREIGN_KEY_CHECKS|START\s+TRANSACTION|BEGIN|COMMIT)\b/i.test(statement)
  );
  const pool = createPool();
  let client;

  try {
    client = await pool.connect();
    await client.query('BEGIN');
    for (const statement of statements) {
      try {
        const result = await client.query(rewriteSql(statement));
        if (/^SELECT\b/i.test(statement)) console.log(JSON.stringify(result.rows, null, 2));
      } catch (error) {
        throw new Error(`Falha no seed "${statement.slice(0, 100).replace(/\s+/g, ' ')}": ${error.message}`, { cause: error });
      }
    }

    for (const [table, column] of [
      ['empresas', 'id_empresa'],
      ['usuarios', 'id_usuario'],
      ['assinaturas', 'id_assinatura'],
      ['clientes', 'id_cliente'],
      ['fornecedores', 'id_fornecedor'],
      ['funcionarios', 'id_funcionario'],
      ['servicos', 'id_servico'],
      ['itens_estoque', 'id_peca'],
      ['ordens_servico', 'id_os'],
      ['orcamentos', 'id_orcamento'],
      ['itens_os', 'id_item_os'],
      ['reservas_estoque', 'id_reserva'],
      ['movimentacoes_estoque', 'id_movimentacao'],
      ['alertas_estoque', 'id_alerta'],
      ['minutas_compra', 'id_minuta'],
      ['audit_logs', 'id'],
      ['notification_outbox', 'id'],
      ['comentarios_os', 'id_comentario'],
      ['notificacoes', 'id_notificacao'],
      ['os_historico_status', 'id_historico']
    ]) {
      await client.query(
        `SELECT setval(pg_get_serial_sequence($1, $2),
                       COALESCE(MAX(${column}), 1),
                       MAX(${column}) IS NOT NULL)
           FROM ${table}`,
        [`public.${table}`, column]
      );
    }
    await client.query('COMMIT');
    console.log(`Seed Supabase concluído. Total de statements: ${statements.length}`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    if (client) client.release();
    await pool.end();
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(`Falha ao aplicar seed: ${error.message}`);
    process.exitCode = 1;
  });
}
