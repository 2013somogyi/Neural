export function matchesSearch(values, searchTerm) {
  const query = String(searchTerm || '').trim().toLocaleLowerCase('pt-BR');
  if (!query) return true;
  return values.some(value => String(value ?? '').toLocaleLowerCase('pt-BR').includes(query));
}
