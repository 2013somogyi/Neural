// Leitura do CSV de importação de clientes (plano avançado).
// Aceita separador ';' ou ',', cabeçalho em português ou nos nomes dos
// campos, e valores entre aspas. A validação de verdade (documento,
// telefone, duplicados) é do backend, linha a linha.
const HEADER_MAP = {
  nome: 'nome_completo',
  nome_completo: 'nome_completo',
  cliente: 'nome_completo',
  cpf: 'cpf_cnpj',
  cnpj: 'cpf_cnpj',
  cpf_cnpj: 'cpf_cnpj',
  documento: 'cpf_cnpj',
  rg: 'rg',
  telefone: 'telefone',
  celular: 'telefone',
  whatsapp: 'telefone',
  email: 'email',
  'e-mail': 'email',
  cep: 'cep',
  logradouro: 'logradouro',
  endereco: 'logradouro',
  endereço: 'logradouro',
  rua: 'logradouro',
  numero: 'numero',
  número: 'numero',
  complemento: 'complemento',
  bairro: 'bairro',
  cidade: 'cidade',
  uf: 'uf',
  estado: 'uf',
  ponto_referencia: 'ponto_referencia',
  'ponto de referência': 'ponto_referencia',
  detalhes_geral: 'detalhes_geral',
  observacoes: 'detalhes_geral',
  observações: 'detalhes_geral'
};

function splitLine(line, separator) {
  const cells = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"' && line[i + 1] === '"') { current += '"'; i += 1; }
      else if (char === '"') inQuotes = false;
      else current += char;
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === separator) {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseClientesCsv(text) {
  const lines = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter(line => line.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('Arquivo vazio ou sem linhas de clientes. Use um CSV com cabeçalho: nome;cpf_cnpj;telefone');
  }
  const separator = lines[0].includes(';') ? ';' : ',';
  const headers = splitLine(lines[0], separator)
    .map(header => HEADER_MAP[header.trim().toLowerCase()] || null);
  if (!headers.includes('nome_completo') || !headers.includes('cpf_cnpj') || !headers.includes('telefone')) {
    throw new Error('Cabeçalho não reconhecido. O CSV precisa das colunas nome, cpf_cnpj e telefone (e-mail e endereço são opcionais).');
  }
  const clientes = [];
  for (const line of lines.slice(1)) {
    const cells = splitLine(line, separator);
    const cliente = {};
    headers.forEach((field, index) => {
      if (field && cells[index]) cliente[field] = cells[index];
    });
    if (Object.keys(cliente).length > 0) clientes.push(cliente);
  }
  if (clientes.length === 0) {
    throw new Error('Nenhuma linha de cliente encontrada no arquivo.');
  }
  return clientes;
}
