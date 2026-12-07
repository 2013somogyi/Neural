function formatarHorarios(horarios) {
  if (!Array.isArray(horarios) || !horarios.length) return '';
  const nomes = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
  const abertas = horarios.filter(item => item.aberto && item.abre && item.fecha);
  if (!abertas.length) return 'Fechado';
  const byTime = {};
  for (const item of abertas) {
    const key = `${item.abre}|${item.fecha}`;
    byTime[key] ||= [];
    byTime[key].push(Number(item.dia_semana));
  }
  return Object.entries(byTime).map(([key, days]) => {
    const [abre, fecha] = key.split('|');
    const sorted = [...days].sort((a,b) => a-b);
    let start = sorted[0];
    const ranges = [];
    let end = start;
    for (let i=1;i<=sorted.length;i+=1) {
      const next = sorted[i];
      if (next === end + 1) end = next;
      else {
        ranges.push(start === end ? nomes[start] : `${nomes[start]}–${nomes[end]}`);
        start = next;
        end = next;
      }
    }
    return `${ranges.join(', ')} ${abre}–${fecha}`;
  }).join(' · ');
}

module.exports = { formatarHorarios };
