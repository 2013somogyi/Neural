import { useMemo, useState } from 'react';

export function usePaginatedTable(items, linhasPorPagina = 20) {
  const [pagina, setPagina] = useState(1);
  const totalPaginas = Math.max(1, Math.ceil(items.length / linhasPorPagina));
  const safePagina = Math.min(pagina, totalPaginas);
  const pageItems = useMemo(
    () => items.slice((safePagina - 1) * linhasPorPagina, safePagina * linhasPorPagina),
    [items, safePagina, linhasPorPagina]
  );
  return { pageItems, pagina: safePagina, totalPaginas, setPagina };
}
