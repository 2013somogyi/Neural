import React from 'react';

export function ExcelExportButton({ onClick, disabled = false, label = 'Exportar tabela para Excel' }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="btn-dorfic-secondary flex h-10 w-10 shrink-0 items-center justify-center p-0 text-base disabled:cursor-not-allowed disabled:opacity-50"
    >
      <i className="fa-solid fa-file-excel text-emerald-700" aria-hidden="true"></i>
    </button>
  );
}
