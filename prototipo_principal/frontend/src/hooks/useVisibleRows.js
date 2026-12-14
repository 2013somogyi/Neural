import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

// Aplica a preferência "linhas por página" (Configurações > Preferências)
// com botão "Mostrar mais" — antes a preferência era salva e nunca usada.
export function useVisibleRows(list) {
  const { preferencias } = useAuth();
  const pageSize = Number(preferencias?.linhas_por_pagina) || 20;
  const [visibleCount, setVisibleCount] = useState(pageSize);
  useEffect(() => { setVisibleCount(pageSize); }, [pageSize, list.length]);
  return {
    visible: list.slice(0, visibleCount),
    hasMore: list.length > visibleCount,
    remaining: Math.max(0, list.length - visibleCount),
    showMore: () => setVisibleCount(count => count + pageSize),
  };
}
