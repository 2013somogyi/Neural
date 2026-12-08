const bcrypt = require('bcryptjs');
const db = require('../db/database');

async function main() {
  const login = String(process.env.MASTER_LOGIN || '').trim().toLowerCase();
  const senha = process.env.MASTER_PASSWORD;
  const nome = String(process.env.MASTER_NAME || 'Master N Neural').trim();
  if (!login || !senha) throw new Error('Defina MASTER_LOGIN e MASTER_PASSWORD.');
  if (senha.length < 12) throw new Error('MASTER_PASSWORD deve ter pelo menos 12 caracteres.');

  await db.withTransaction(async connection => {
    const [companies] = await connection.execute(
      `SELECT id_empresa FROM empresas WHERE interna::text IN ('1', 'true') LIMIT 1`
    );
    let companyId = companies[0]?.id_empresa;
    if (!companyId) {
      const [company] = await connection.execute(
        `INSERT INTO empresas (nome,nome_juridico,cnpj_normalizado,email,telefone_normalizado,interna,ativo)
         VALUES ('N Neural – Sistema','N Neural – Sistema','00000000000000','master@nneural.local','00000000000',?,?)`,
        [1, 1]
      );
      companyId = company.insertId;
    }
    const hash = bcrypt.hashSync(senha, 12);
    await connection.execute(
      `INSERT INTO usuarios (id_empresa,nome,email,login_normalizado,senha_hash,perfil,ativo)
       VALUES (?,?,?,?,?,'MASTER',1)
       ON CONFLICT (login_normalizado) DO UPDATE
         SET nome=EXCLUDED.nome,senha_hash=EXCLUDED.senha_hash,perfil='MASTER',ativo=EXCLUDED.ativo`,
      [companyId,nome,`${login}@master.local`,login,hash]
    );
  });
  console.log('Usuário Master criado ou atualizado.');
  await db.close();
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
