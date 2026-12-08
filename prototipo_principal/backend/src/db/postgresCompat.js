const { Pool, types } = require('pg');
const fs = require('node:fs');

types.setTypeParser(1700, value => Number(value));
types.setTypeParser(20, value => {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : value;
});

const generatedIds = {
  empresas: 'id_empresa',
  usuarios: 'id_usuario',
  assinaturas: 'id_assinatura',
  clientes: 'id_cliente',
  fornecedores: 'id_fornecedor',
  funcionarios: 'id_funcionario',
  servicos: 'id_servico',
  itens_estoque: 'id_peca',
  ordens_servico: 'id_os',
  orcamentos: 'id_orcamento',
  itens_os: 'id_item_os',
  reservas_estoque: 'id_reserva',
  movimentacoes_estoque: 'id_movimentacao',
  alertas_estoque: 'id_alerta',
  minutas_compra: 'id_minuta',
  audit_logs: 'id',
  notification_outbox: 'id',
  comentarios_os: 'id_comentario',
  notificacoes: 'id_notificacao',
  os_historico_status: 'id_historico'
};

function getSslConfig(parsedUrl) {
  const configured = process.env.DB_SSL;
  const caConfig = process.env.DB_SSL_CA?.trim();
  const sslConfig = () => {
    if (!caConfig) return { rejectUnauthorized: false };
    try {
      const ca = caConfig.includes('-----BEGIN CERTIFICATE-----')
        ? caConfig.replace(/\\n/g, '\n')
        : fs.readFileSync(caConfig, 'utf8');
      return {
        rejectUnauthorized: true,
        ca
      };
    } catch (error) {
      throw new Error(`Não foi possível carregar o certificado CA definido em DB_SSL_CA: ${error.message}`);
    }
  };

  if (configured !== undefined) {
    const value = configured.trim().toLowerCase();
    if (['true', '1', 'require', 'required', 'yes'].includes(value)) {
      return sslConfig();
    }
    if (['false', '0', 'disable', 'no'].includes(value)) {
      if (caConfig) throw new Error('DB_SSL_CA não pode ser usado com DB_SSL desativado.');
      return false;
    }
    throw new Error('DB_SSL deve ser true/false, require/disable ou 1/0.');
  }

  const sslMode = parsedUrl.searchParams.get('sslmode');
  if (sslMode === 'disable') {
    if (caConfig) throw new Error('DB_SSL_CA não pode ser usado com sslmode=disable.');
    return false;
  }
  return sslConfig();
}

function getConnectionString(parsedUrl) {
  const connectionUrl = new URL(parsedUrl.toString());
  connectionUrl.searchParams.delete('sslmode');
  return connectionUrl.toString();
}

function createPool() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('Configure DATABASE_URL com a string de conexão PostgreSQL do Supabase.');
  if (!/^postgres(?:ql)?:\/\//i.test(databaseUrl)) {
    throw new Error('DATABASE_URL deve usar o protocolo postgres:// ou postgresql://.');
  }
  let parsedUrl;
  try {
    parsedUrl = new URL(databaseUrl);
  } catch {
    throw new Error(
      'DATABASE_URL não é uma URL válida. Confira host, usuário, senha e codifique caracteres especiais da senha.'
    );
  }
  if (!parsedUrl.hostname || parsedUrl.pathname.length < 2) {
    throw new Error('DATABASE_URL precisa conter o host e o nome do banco PostgreSQL.');
  }

  const connectionLimit = Number(process.env.DB_CONNECTION_LIMIT || 10);
  if (!Number.isInteger(connectionLimit) || connectionLimit < 1) {
    throw new Error('DB_CONNECTION_LIMIT deve ser um inteiro positivo.');
  }

  const ssl = getSslConfig(parsedUrl);
  return new Pool({
    // pg-connection-string otherwise replaces this SSL config with URL SSL parameters.
    connectionString: getConnectionString(parsedUrl),
    ssl,
    max: connectionLimit,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000
  });
}

function rewriteSql(sql) {
  let text = sql.trim().replace(/;+\s*$/, '');
  const ignoredConflict = /^\s*INSERT\s+IGNORE\s+INTO\b/i.test(text);
  text = text.replace(/^\s*INSERT\s+IGNORE\s+INTO\b/i, 'INSERT INTO');

  text = text
    .replace(/UTC_TIMESTAMP(?:\(\d+\))?/gi, 'CURRENT_TIMESTAMP')
    .replace(/DATE_FORMAT\(DATE_SUB\(CURRENT_DATE,\s*INTERVAL\s+(\d+)\s+MONTH\),\s*'%Y-%m-01'\)/gi,
      "(DATE_TRUNC('month', CURRENT_DATE - INTERVAL '$1 month'))")
    .replace(/DATE_SUB\((CURRENT_TIMESTAMP|CURRENT_DATE),\s*INTERVAL\s+(\d+)\s+(DAY|MONTH)\)/gi,
      '($1 - INTERVAL \'$2 $3\')')
    .replace(/DATE_ADD\(LAST_DAY\(CURRENT_DATE\),\s*INTERVAL\s+1\s+DAY\)/gi,
      "(DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month')")
    .replace(/DATE_ADD\(CURRENT_DATE,\s*INTERVAL\s+\?\s+DAY\)/gi,
      "(CURRENT_DATE + (? * INTERVAL '1 day'))")
    .replace(/DATE_ADD\(\?,\s*INTERVAL\s+1\s+DAY\)/gi,
      "(?::date + INTERVAL '1 day')")
    .replace(/DATE_FORMAT\(([^(),]+),\s*'%Y-%m'\)/gi, "TO_CHAR($1, 'YYYY-MM')")
    .replace(/CAST\(([^()]+)\s+AS\s+CHAR\)/gi, 'CAST($1 AS TEXT)')
    .replace(/`([^`]+)`/g, '"$1"')
    .replace(/\bAS\s+([A-Za-z_][A-Za-z0-9_]*)/g, (match, alias) =>
      /[a-z]/.test(alias) && /[A-Z]/.test(alias) ? `AS "${alias}"` : match);

  let parameterIndex = 0;
  let quote = null;
  let lineComment = false;
  let blockComment = false;
  let converted = '';
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];
    if (lineComment) {
      converted += character;
      if (character === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      converted += character;
      if (character === '*' && next === '/') {
        converted += next;
        index += 1;
        blockComment = false;
      }
      continue;
    }
    if (quote) {
      converted += character;
      if (character === '\\' && quote === '\'' && next) {
        converted += next;
        index += 1;
      } else if (character === quote) {
        if (next === quote) {
          converted += next;
          index += 1;
        } else quote = null;
      }
      continue;
    }
    if (character === '-' && next === '-') {
      converted += character + next;
      index += 1;
      lineComment = true;
    } else if (character === '/' && next === '*') {
      converted += character + next;
      index += 1;
      blockComment = true;
    } else if (character === '\'' || character === '"') {
      quote = character;
      converted += character;
    } else if (character === '?') {
      parameterIndex += 1;
      converted += `$${parameterIndex}`;
    } else {
      converted += character;
    }
  }

  const insert = converted.match(/^\s*INSERT\s+INTO\s+([a-z_][a-z0-9_]*)\b/i);
  const idColumn = insert && generatedIds[insert[1].toLowerCase()];
  if (ignoredConflict) converted += ' ON CONFLICT DO NOTHING';
  if (idColumn && !/\bRETURNING\b/i.test(converted)) {
    converted += ` RETURNING ${idColumn}`;
  }
  return converted;
}

function resultMetadata(result, insertId = null) {
  return {
    affectedRows: result.rowCount || 0,
    ...(insertId === null ? {} : { insertId })
  };
}

async function execute(client, sql, values = []) {
  const result = await client.query(rewriteSql(sql), values);
  const insertId = result.rows[0] && Object.values(result.rows[0])[0];
  if (/^\s*SELECT\b/i.test(sql.trim())) return [result.rows, result.fields];
  return [resultMetadata(result, insertId), result.fields];
}

async function query(pool, sql, values = []) {
  const result = await pool.query(rewriteSql(sql), values);
  const rows = result.rows;
  const insertId = result.rows[0] && Object.values(result.rows[0])[0];
  Object.defineProperties(rows, {
    affectedRows: { value: result.rowCount || 0 },
    ...(insertId === undefined ? {} : { insertId: { value: insertId } })
  });
  return rows;
}

module.exports = { createPool, execute, query, rewriteSql, getSslConfig, getConnectionString };
