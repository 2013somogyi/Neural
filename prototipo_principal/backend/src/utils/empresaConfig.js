// Lê configurações por categoria (empresa_configuracoes) com defaults.
// Tabela ausente (migration 003 pendente) ou sem linha: usa os padrões,
// para as regras de negócio nunca quebrarem por falta de configuração.
async function getEmpresaConfig(db, idEmpresa, categoria, defaults = {}) {
  try {
    const rows = await db.query(
      'SELECT dados FROM empresa_configuracoes WHERE id_empresa=? AND categoria=?',
      [idEmpresa, categoria]
    );
    const dados = rows[0]?.dados;
    return { ...defaults, ...(dados && typeof dados === 'object' ? dados : {}) };
  } catch (error) {
    if (error && error.code === '42P01') return { ...defaults };
    throw error;
  }
}

const OS_CONFIG_DEFAULTS = {
  numeracaoAutomatica: true,
  garantiaPecasDias: 90,
  garantiaServicoDias: 90,
  validadeOrcamentoDias: 15,
  permitirDescontoOrcamento: true,
  exigirIdentificacaoEquipamento: false,
  exigirDescricaoProblema: true,
  rodapeImpressao: '',
  termosPadrao: '',
};

const ESTOQUE_CONFIG_DEFAULTS = {
  controlarEstoque: true,
  permitirEstoqueNegativo: false,
  estoqueMinimoGlobal: 2,
  metodoCusto: 'media',
};

const FINANCEIRO_CONFIG_DEFAULTS = {
  margemLucroDefault: 40,
  permitirDescontoOS: true,
  activePayments: { pix: true, dinheiro: true, cartao_debito: true, cartao_credito: true, boleto: false },
};

// FKs compostas (id_empresa, id_usuario): o Master pertence à empresa
// interna, então gravar o id dele num tenant viola a FK. Para o Master,
// registra em nome do gerente da empresa operada.
async function tenantActorId(executor, req) {
  if (req.ctx?.perfil !== 'MASTER') return req.user.id_usuario;
  const rows = await executor(
    `SELECT id_usuario FROM usuarios
      WHERE id_empresa = ? AND ativo::text IN ('1', 'true')
      ORDER BY CASE perfil WHEN 'GERENTE' THEN 0 ELSE 1 END, id_usuario
      LIMIT 1`,
    [req.user.id_empresa]
  );
  const list = Array.isArray(rows[0]) ? rows[0] : rows;
  return list[0]?.id_usuario || null;
}

// Notificação in-app fora da transação principal: se a tabela não
// existir ou falhar, a operação principal já commitada não é perdida.
async function notifyInApp(db, idEmpresa, evento, referenciaTipo, referenciaId, payload) {
  try {
    const cfg = await getEmpresaConfig(db, idEmpresa, 'notificacoes', {});
    if (cfg[evento]?.inApp === false) return;
    const usuarios = await db.query(
      `SELECT id_usuario FROM usuarios
        WHERE id_empresa = ? AND ativo::text IN ('1', 'true')
          AND perfil IN ('GERENTE', 'MASTER')`,
      [idEmpresa]
    );
    for (const u of usuarios) {
      await db.query(
        `INSERT INTO notificacoes (id_empresa, id_usuario, tipo, referencia_tipo, referencia_id, payload)
         VALUES (?, ?, ?, ?, ?, ?::jsonb)`,
        [idEmpresa, u.id_usuario, evento, referenciaTipo, referenciaId, JSON.stringify(payload)]
      );
    }
  } catch (error) {
    console.error('Falha ao gerar notificação in-app:', error.message);
  }
}

module.exports = {
  notifyInApp,
  getEmpresaConfig,
  tenantActorId,
  OS_CONFIG_DEFAULTS,
  ESTOQUE_CONFIG_DEFAULTS,
  FINANCEIRO_CONFIG_DEFAULTS,
};
