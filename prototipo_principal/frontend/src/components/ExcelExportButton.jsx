import React from 'react';

// Exportação de dados é do plano avançado: no Básico o botão continua
// visível, mas com cadeado e o caminho do upgrade ao tocar.
export function ExcelExportButton({ onClick, disabled = false, locked = false, onLocked, label = 'Exportar tabela para Excel' }) {
  if (locked) {
    const lockedLabel = 'Exportação de dados — recurso do plano avançado';
    return (
      <button
        type="button"
        aria-label={lockedLabel}
        title={lockedLabel}
        onClick={onLocked}
        className="btn-dorfic-secondary flex h-10 w-10 shrink-0 items-center justify-center p-0 text-base opacity-70"
      >
        <i className="fa-solid fa-lock text-slate-500" aria-hidden="true"></i>
      </button>
    );
  }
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
