const bcrypt = require('bcryptjs');

async function authenticateDatabaseUser(db, login, password) {
  const users = await db.query(
    `SELECT u.id_usuario, u.id_empresa, u.nome, u.login_normalizado,
            u.senha_hash, u.perfil, f.id_funcionario AS id_tecnico,
            f.cargo, e.nome_juridico, e.nome AS nome_empresa,
            e.modelo_estoque
       FROM usuarios u
       JOIN empresas e ON e.id_empresa = u.id_empresa
        AND e.ativo::text IN ('1', 'true')
       LEFT JOIN funcionarios f
         ON f.id_empresa = u.id_empresa AND f.id_usuario = u.id_usuario
        AND f.ativo::text IN ('1', 'true')
      WHERE u.ativo::text IN ('1', 'true')
        AND (u.login_normalizado = ? OR LOWER(u.email) = ?)
      LIMIT 2`,
    [login, login]
  );
  if (users.length !== 1) return null;

  const [user] = users;
  if (!user.senha_hash || !(await bcrypt.compare(password, user.senha_hash))) return null;
  return user;
}

module.exports = { authenticateDatabaseUser };
