import React from 'react';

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
  children
}) {
  return (
    <div className="rounded-2xl border-2 border-orange-100 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-black uppercase tracking-wide text-orange-600">{title}</h2>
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
      </div>

      <form
        id={id}
        hidden={!open}
        onSubmit={onApply}
        className="mt-4 grid grid-cols-1 gap-3 border-t border-orange-100 pt-4 sm:grid-cols-2 xl:grid-cols-6"
      >
        {children}
        <div className="flex items-end justify-end gap-2 sm:col-span-2 xl:col-span-6">
          <button
            type="button"
            onClick={onClear}
            className="btn-dorfic-secondary min-h-10 px-4 py-2 text-sm"
          >
            Limpar
          </button>
          <button type="submit" className="btn-dorfic flex min-h-10 items-center justify-center gap-2 px-4 py-2 text-sm">
            <i className="fa-solid fa-check" aria-hidden="true"></i>
            Aplicar
          </button>
        </div>
      </form>
    </div>
  );
}
