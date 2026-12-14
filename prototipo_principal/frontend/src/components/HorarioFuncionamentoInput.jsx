import React from 'react';

const DIAS = ['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];

export function HorarioFuncionamentoInput({ value = [], onChange }) {
  const horarios = [...Array(7)].map((_, dia) => value.find(item => item.dia_semana === dia) || {
    dia_semana: dia, aberto: 0, abre: '08:00', fecha: '18:00'
  });
  const update = (dia, field, next) => {
    onChange(horarios.map(item => item.dia_semana === dia ? { ...item, [field]: next } : item));
  };
  const copy = source => onChange(horarios.map(item => ({
    ...item, aberto: source.aberto ? 1 : 0, abre: source.abre, fecha: source.fecha
  })));
  const weekday = () => onChange(horarios.map(item => ({
    ...item,
    aberto: item.dia_semana >= 1 && item.dia_semana <= 5 ? 1 : item.aberto,
    abre: item.dia_semana >= 1 && item.dia_semana <= 5 ? '08:00' : item.abre,
    fecha: item.dia_semana >= 1 && item.dia_semana <= 5 ? '18:00' : item.fecha
  })));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-dorfic-secondary px-3 py-2 text-xs" onClick={() => copy(horarios[1])}>Copiar para todos os dias</button>
        <button type="button" className="btn-dorfic-secondary px-3 py-2 text-xs" onClick={weekday}>Seg–Sex 08:00–18:00</button>
      </div>
      {horarios.map(item => (
        <div key={item.dia_semana} className="grid grid-cols-2 items-center gap-2 rounded-lg border border-[var(--border-subtle)] p-2 sm:grid-cols-[140px_90px_1fr_1fr] sm:border-0 sm:p-0">
          <span className="text-sm font-semibold">{DIAS[item.dia_semana]}</span>
          <label className="flex items-center justify-end gap-1.5 text-xs sm:justify-start"><input type="checkbox" checked={Boolean(item.aberto)} onChange={event => update(item.dia_semana,'aberto', event.target.checked ? 1 : 0)} /> Aberto</label>
          <input type="time" className="input-dorfic w-full min-w-0 px-2 py-1.5" value={item.abre || ''} disabled={!item.aberto} onChange={event => update(item.dia_semana,'abre',event.target.value)} />
          <input type="time" className="input-dorfic w-full min-w-0 px-2 py-1.5" value={item.fecha || ''} disabled={!item.aberto} onChange={event => update(item.dia_semana,'fecha',event.target.value)} />
        </div>
      ))}
    </div>
  );
}
