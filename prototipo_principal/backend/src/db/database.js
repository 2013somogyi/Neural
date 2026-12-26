const { createPool, execute, query } = require('./postgresCompat');

let pool = null;
let poolClosed = false;

function getPool() {
  if (poolClosed) throw new Error('Cannot use a pool after calling end on the pool');
  if (!pool) pool = createPool();
  return pool;
}

async function close() {
  if (poolClosed || !pool) return;
  poolClosed = true;
  await pool.end();
}

const requiredTables = [
  'empresas', 'usuarios', 'assinaturas', 'clientes', 'fornecedores', 'funcionarios',
  'servicos', 'itens_estoque', 'ordens_servico', 'orcamentos', 'itens_os',
  'reservas_estoque', 'movimentacoes_estoque', 'alertas_estoque', 'minutas_compra',
  'itens_minuta_compra', 'audit_logs', 'notification_outbox', 'comentarios_os',
  'notificacoes', 'os_historico_status', 'empresa_horarios', 'preferencias_usuario',
  'os_status_config', 'schema_migrations'
];

const requiredColumns = {
  empresas: ['nome_juridico', 'logradouro', 'numero', 'modelo_estoque'],
  usuarios: ['login_normalizado', 'perfil', 'senha_hash'],
  clientes: ['cpf_cnpj', 'rg', 'ponto_referencia'],
  fornecedores: ['produtos'],
  funcionarios: ['telefone_normalizado', 'cargo', 'salario_fixo'],
  itens_estoque: ['categoria'],
  ordens_servico: [
    'tipo_documento', 'prioridade', 'id_tecnico_responsavel', 'prazo_garantia_dias',
    'condicoes_equipamento', 'acessorios', 'observacoes_tecnico', 'local_atendimento',
    'data_aprovacao', 'data_agendamento', 'data_fim_garantia', 'termo_garantia',
    'assinatura_cliente_url', 'data_assinatura'
  ]
};

async function initialize() {
  try {
    const pool = getPool();
    await pool.query('SELECT 1');
    const tableResult = await pool.query(
      `SELECT table_name AS "TABLE_NAME"
         FROM information_schema.tables
        WHERE table_schema = current_schema()
          AND table_name = ANY($1::text[])`,
      [requiredTables]
    );
    const existingTables = new Set(tableResult.rows.map(row => row.TABLE_NAME));
    const missingTables = requiredTables.filter(table => !existingTables.has(table));

    const columnTables = Object.keys(requiredColumns);
    const columnResult = await pool.query(
      `SELECT table_name AS "TABLE_NAME", column_name AS "COLUMN_NAME"
         FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = ANY($1::text[])`,
      [columnTables]
    );
    const existingColumns = new Set(
      columnResult.rows.map(row => `${row.TABLE_NAME}.${row.COLUMN_NAME}`)
    );
    const missingColumns = Object.entries(requiredColumns)
      .flatMap(([table, columns]) => columns
        .filter(column => !existingColumns.has(`${table}.${column}`))
        .map(column => `${table}.${column}`));

    if (missingTables.length || missingColumns.length) {
      const problems = [
        missingTables.length ? `tabelas ausentes: ${missingTables.join(', ')}` : null,
        missingColumns.length ? `colunas ausentes: ${missingColumns.join(', ')}` : null
      ].filter(Boolean).join('; ');
      throw new Error(
        `Schema incompatível no PostgreSQL/Supabase (${problems}). ` +
        'Para banco existente, aplique backend/src/db/supabase_existing_db_patch.sql no SQL Editor; ' +
        'schema.sql é apenas para bancos vazios.'
      );
    }

    console.log('Conectado ao PostgreSQL do Supabase e schema validado.');
  } catch (error) {
    const details = error.code === 'SELF_SIGNED_CERT_IN_CHAIN'
      ? `${error.message} Configure DB_SSL_CA com o certificado raiz do projeto Supabase.`
      : error.message || error.code || error.name;
    const wrapped = new Error(`Falha ao conectar ou validar o schema do PostgreSQL: ${details}`, { cause: error });
    wrapped.code = 'DB_UNAVAILABLE';
    wrapped.status = 503;
    console.error(wrapped.message);
    throw wrapped;
  }
}

let _ready = null;

function getReady() {
  if (!_ready) {
    // Não cacheia a falha: se o banco estiver pausado/indisponível na
    // subida do servidor, a próxima requisição tenta inicializar de
    // novo — sem isso, o login ficava em erro até reiniciar o processo,
    // mesmo depois de o banco voltar.
    _ready = initialize().catch(error => {
      _ready = null;
      throw error;
    });
  }
  return _ready;
}

async function withTransaction(work) {
  await getReady();
  const pool = getPool();
  const client = await pool.connect();
  const connection = { execute: (sql, values) => execute(client, sql, values) };
  try {
    await client.query('BEGIN');
    const result = await work(connection);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  get pool() { return getPool(); },
  get ready() { return getReady(); },
  query: (sql, values) => query(getPool(), sql, values),
  withTransaction,
  close
};
