const db = require('../db/database');
const { toApiRole } = require('./roles');

// Dados do perfil do próprio usuário que não vêm no JOIN principal do
// middleware de autenticação: foto/telefone (colunas da migration 005)
// e cargo/telefone do cadastro de funcionário (técnico).
// A consulta é separada de propósito: se a migration 005 ainda não foi
// rodada, só a foto/telefone ficam indisponíveis (erro honesto ao
// salvar) — o restante do sistema não quebra.
async function getUsuarioPerfilExtras(idEmpresa, idUsuario) {
  let fotoUrl = null;
  let telefoneUsuario = null;
  let migrationPendente = false;
  try {
    const rows = await db.query(
      'SELECT foto_url, telefone_normalizado FROM usuarios WHERE id_usuario = ? AND id_empresa = ?',
      [idUsuario, idEmpresa]
    );
    fotoUrl = rows[0]?.foto_url || null;
    telefoneUsuario = rows[0]?.telefone_normalizado || null;
  } catch (error) {
    if (error && error.code === '42703') {
      migrationPendente = true;
    } else {
      throw error;
    }
  }
  const funcionarios = await db.query(
    `SELECT cargo, telefone_normalizado FROM funcionarios
      WHERE id_empresa = ? AND id_usuario = ?`,
    [idEmpresa, idUsuario]
  );
  const funcionario = funcionarios[0] || null;
  return {
    foto_url: fotoUrl,
    telefone: telefoneUsuario || funcionario?.telefone_normalizado || null,
    cargo: funcionario?.cargo || null,
    foto_migration_pendente: migrationPendente,
  };
}

// Formato do usuário que o frontend usa (sessão e Meu perfil).
function toApiUsuario(ctx, extras) {
  const row = ctx.usuario;
  return {
    id_usuario: ctx.id_usuario,
    id_empresa: row.id_empresa,
    nome: row.usuario_nome || row.nome,
    email: row.email,
    login: row.login_normalizado,
    perfil: toApiRole(ctx.perfil),
    cargo: extras?.cargo || toApiRole(ctx.perfil),
    telefone: extras?.telefone || null,
    foto_url: extras?.foto_url || null,
    foto_migration_pendente: Boolean(extras?.foto_migration_pendente),
    criado_em: row.criado_em || null,
  };
}

module.exports = { getUsuarioPerfilExtras, toApiUsuario };
