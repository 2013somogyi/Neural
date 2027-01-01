// Listagens com ?ativo=0 (registros inativados/excluídos) são só para
// gerente/Master. Técnico chamando a API direto recebe a lista de ativos,
// mesmo padrão em clientes, fornecedores e estoque.
function ativoDaListagem(req) {
  return req.query.ativo === '0' && ['GERENTE', 'MASTER'].includes(req.user.perfil) ? 0 : 1;
}

module.exports = { ativoDaListagem };
