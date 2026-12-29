import React from 'react';

/* Botão de limpar dentro da busca visível das tabelas: um toque apaga o
   texto e desfaz a busca aplicada, mantendo os demais filtros. */
export function SearchClearButton({ visible, onClear, label }) {
  if (!visible) return null;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(event) => { event.preventDefault(); onClear(); }}
      className="table-search-clear"
    >
      <i className="fa-solid fa-xmark" aria-hidden="true"></i>
    </button>
  );
}

export function TableFilterPanel({
  id,
  title,
  open,
  onToggle,
  activeFilterCount,
  onApply,
  onClear,
  exportAction,
  action,
  search,
  children
}) {
  const actions = (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
          className="btn-dorfic-secondary flex min-w-0 flex-1 items-center justify-center gap-2 px-4 py-2 text-sm sm:flex-none"
        >
            <i className="fa-solid fa-filter" aria-hidden="true"></i>
            {activeFilterCount ? `Filtros (${activeFilterCount})` : 'Filtros'}
            <i className={`fa-solid ${open ? 'fa-chevron-up' : 'fa-chevron-down'} text-xs`} aria-hidden="true"></i>
        </button>
        {exportAction}
      </div>
      {action}
    </div>
  );

  return (
    <div className="tab-card-padded">
      {search ? (
        /* Com busca visível: título, barra de pesquisa e só depois os botões */
        <div className="flex flex-col gap-3">
          <h2 className="tab-title">{title}</h2>
          {search}
          <div className="flex sm:justify-end">{actions}</div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="tab-title">{title}</h2>
          {actions}
        </div>
      )}

      <form
        id={id}
        hidden={!open}
        onSubmit={onApply}
        className="mt-4 grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2 xl:grid-cols-6"
      >
        {children}
        <div className="flex items-end justify-end gap-2 sm:col-span-2 xl:col-span-6">
          <button type="button" onClick={onClear} className="btn-dorfic-secondary min-h-9 px-4 py-2 text-sm">
            Limpar
          </button>
          <button type="submit" className="btn-dorfic flex min-h-9 items-center justify-center gap-2 px-4 py-2 text-sm">
            <i className="fa-solid fa-check" aria-hidden="true"></i>
            Aplicar
          </button>
        </div>
      </form>
    </div>
  );
}
