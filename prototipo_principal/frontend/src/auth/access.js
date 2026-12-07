export function canAccess(profile, resource) {
  const matrix = {
    dashboard: ['Gerente','Master'],
    clientes: ['Gerente','Tecnico','Master'],
    os: ['Gerente','Tecnico','Master'],
    fornecedores: ['Gerente','Tecnico','Master'],
    estoque: ['Gerente','Tecnico','Master'],
    relatorios: ['Gerente','Tecnico','Master'],
    equipe: ['Gerente','Master'],
    configuracoes: ['Gerente','Master'],
    empresas: ['Master'],
    suporte: ['Gerente','Tecnico','Master']
  };
  return matrix[resource]?.includes(profile) || false;
}
