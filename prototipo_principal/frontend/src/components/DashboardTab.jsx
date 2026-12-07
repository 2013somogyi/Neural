import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend
} from 'chart.js';
import { Chart } from 'react-chartjs-2';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend);

const ORDER_STATUSES = [
  { label: 'Aberta', color: 'bg-blue-500' },
  { label: 'Em Orçamento', color: 'bg-indigo-500' },
  { label: 'Aprovada', color: 'bg-violet-500' },
  { label: 'Em Atendimento', color: 'bg-orange-500' },
  { label: 'Aguardando Peças', color: 'bg-amber-500' },
  { label: 'Concluída', color: 'bg-emerald-500' },
  { label: 'Cancelada', color: 'bg-rose-500' }
];

const numberFormat = new Intl.NumberFormat('pt-BR');
const currencyFormat = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

const formatNumber = value => numberFormat.format(Number(value) || 0);
const formatCurrency = value => currencyFormat.format(Number(value) || 0);

const getComparison = (currentValue, previousValue) => {
  const current = Number(currentValue) || 0;
  const previous = Number(previousValue) || 0;

  if (previous === 0) {
    return {
      label: current > 0 ? 'Sem base no mês anterior' : 'Sem movimento nos dois meses',
      className: 'text-[var(--text-secondary)]',
      icon: 'fa-minus'
    };
  }

  const change = ((current - previous) / previous) * 100;
  return {
    label: `${change > 0 ? '+' : ''}${change.toFixed(1)}% vs mês anterior`,
    className: change >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
    icon: change > 0 ? 'fa-arrow-trend-up' : change < 0 ? 'fa-arrow-trend-down' : 'fa-minus'
  };
};

export function DashboardTab() {
  const { isDarkMode } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);

  const requestDashboard = useCallback(() => apiRequest('/dashboard'), []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    try {
      const response = await requestDashboard();
      setData(response);
      setLastUpdatedAt(new Date());
    } catch (error) {
      setLoadError(error.message || 'Não foi possível carregar os dados da visão geral.');
    } finally {
      setLoading(false);
    }
  }, [requestDashboard]);

  useEffect(() => {
    let cancelled = false;

    requestDashboard()
      .then(response => {
        if (cancelled) return;
        setData(response);
        setLastUpdatedAt(new Date());
      })
      .catch(error => {
        if (!cancelled) setLoadError(error.message || 'Não foi possível carregar os dados da visão geral.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [requestDashboard]);

  const chartColors = useMemo(() => ({
    text: isDarkMode ? '#cbd5e1' : '#475569',
    grid: isDarkMode ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.14)',
    revenue: isDarkMode ? '#60a5fa' : '#2563eb',
    orders: isDarkMode ? '#34d399' : '#059669'
  }), [isDarkMode]);

  const chartData = useMemo(() => ({
    labels: data?.graficoMensal?.map(item => item.label) || [],
    datasets: [
      {
        type: 'line',
        label: 'Faturamento concluído',
        data: data?.graficoMensal?.map(item => Number(item.faturamento) || 0) || [],
        borderColor: chartColors.revenue,
        backgroundColor: chartColors.revenue,
        pointBackgroundColor: chartColors.revenue,
        pointRadius: 3,
        pointHoverRadius: 5,
        borderWidth: 3,
        tension: 0.35,
        yAxisID: 'y'
      },
      {
        type: 'bar',
        label: 'OS concluídas',
        data: data?.graficoMensal?.map(item => Number(item.osFechadas) || 0) || [],
        backgroundColor: chartColors.orders,
        borderRadius: 5,
        maxBarThickness: 26,
        yAxisID: 'y1'
      }
    ]
  }), [data, chartColors]);

  const chartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: chartColors.text, usePointStyle: true, boxWidth: 8, padding: 18 }
      },
      tooltip: {
        callbacks: {
          label(context) {
            const value = Number(context.parsed.y) || 0;
            return `${context.dataset.label}: ${context.dataset.type === 'line' ? formatCurrency(value) : formatNumber(value)}`;
          }
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: chartColors.text, maxRotation: 0 }
      },
      y: {
        beginAtZero: true,
        position: 'left',
        grid: { color: chartColors.grid },
        ticks: {
          color: chartColors.text,
          callback: value => new Intl.NumberFormat('pt-BR', {
            notation: 'compact',
            maximumFractionDigits: 1
          }).format(value)
        }
      },
      y1: {
        beginAtZero: true,
        position: 'right',
        grid: { drawOnChartArea: false },
        ticks: { color: chartColors.text, precision: 0 }
      }
    }
  }), [chartColors]);

  if (loading && !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
        <div className="flex items-center gap-3 text-[var(--text-secondary)]">
          <i className="fas fa-spinner fa-spin" aria-hidden="true"></i>
          <span>Carregando visão geral...</span>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <section className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200" role="alert">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Não foi possível carregar a visão geral</h2>
            <p className="mt-1 text-sm">{loadError || 'Tente novamente em instantes.'}</p>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-current px-4 py-2 text-sm font-semibold transition hover:bg-rose-100 dark:hover:bg-rose-900/40"
          >
            <i className="fas fa-rotate" aria-hidden="true"></i>
            Tentar novamente
          </button>
        </div>
      </section>
    );
  }

  const revenueComparison = getComparison(data.faturamentoMes, data.faturamentoMesAnterior);
  const closedOrdersComparison = getComparison(data.osFechadasMes, data.osFechadasMesAnterior);
  const orderStatusCounts = new Map((data.osPorStatus || []).map(item => [item.status, Number(item.total) || 0]));
  const statusTotal = [...orderStatusCounts.values()].reduce((total, count) => total + count, 0);
  const stockControlEnabled = data.empresa?.modelo_estoque !== 'Sem Estoque';

  const metrics = [
    {
      label: 'Faturamento concluído no mês',
      value: formatCurrency(data.faturamentoMes),
      comparison: revenueComparison,
      icon: 'fa-sack-dollar',
      iconStyle: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
    },
    {
      label: 'OS concluídas no mês',
      value: formatNumber(data.osFechadasMes),
      comparison: closedOrdersComparison,
      icon: 'fa-clipboard-check',
      iconStyle: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
    },
    {
      label: 'OS em andamento',
      value: formatNumber(data.osEmAberto),
      helper: 'Ordens não concluídas ou canceladas',
      icon: 'fa-screwdriver-wrench',
      iconStyle: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
    },
    {
      label: 'Garantias ativas',
      value: formatNumber(data.garantiasAtivas),
      helper: 'OS concluídas dentro do prazo de garantia',
      icon: 'fa-shield-halved',
      iconStyle: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
    }
  ];

  const alerts = [
    {
      label: 'Aguardando peças',
      count: Number(data.osAguardandoPecas) || 0,
      description: 'Ordens paradas nesta etapa do atendimento.',
      icon: 'fa-box-open',
      tone: 'amber'
    },
    {
      label: 'Sem atualização há 7+ dias',
      count: Number(data.osSemAtualizacao) || 0,
      description: 'OS em andamento sem atualização recente.',
      icon: 'fa-clock',
      tone: 'rose'
    }
  ];

  if (stockControlEnabled) {
    alerts.push({
      label: 'Estoque no mínimo ou abaixo',
      count: Number(data.itensAbaixoMinimo) || 0,
      description: 'Itens que podem exigir reposição.',
      icon: 'fa-boxes-stacked',
      tone: 'blue'
    });
  }

  const alertToneStyles = {
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
    rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
    blue: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Visão geral</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Indicadores operacionais e financeiros da sua empresa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {lastUpdatedAt && (
            <span className="text-xs text-[var(--text-secondary)]">
              Atualizado {lastUpdatedAt.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
            </span>
          )}
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--surface-muted)] disabled:cursor-wait disabled:opacity-60"
          >
            <i className={`fas fa-rotate ${loading ? 'animate-spin' : ''}`} aria-hidden="true"></i>
            {loading ? 'Atualizando...' : 'Atualizar'}
          </button>
        </div>
      </header>

      {loadError && (
        <div className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <span>Falha ao atualizar os indicadores: {loadError}</span>
          <button type="button" onClick={loadDashboard} className="shrink-0 font-semibold underline underline-offset-2">
            Tentar novamente
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4" aria-label="Indicadores principais">
        {metrics.map(metric => (
          <article key={metric.label} className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--text-secondary)]">{metric.label}</p>
                <p className="mt-2 break-words text-2xl font-bold tracking-tight text-[var(--text-primary)]">{metric.value}</p>
              </div>
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${metric.iconStyle}`}>
                <i className={`fas ${metric.icon}`} aria-hidden="true"></i>
              </span>
            </div>
            {metric.comparison ? (
              <p className={`mt-4 flex items-center gap-1.5 text-xs font-medium ${metric.comparison.className}`}>
                <i className={`fas ${metric.comparison.icon}`} aria-hidden="true"></i>
                {metric.comparison.label}
              </p>
            ) : (
              <p className="mt-4 text-xs text-[var(--text-secondary)]">{metric.helper}</p>
            )}
          </article>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 shadow-sm sm:p-6 xl:col-span-2" aria-labelledby="monthly-chart-title">
          <div className="mb-5">
            <h2 id="monthly-chart-title" className="text-lg font-semibold text-[var(--text-primary)]">Desempenho mensal</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">Faturamento e ordens concluídas nos últimos seis meses.</p>
          </div>
          <div className="dashboard-chart-container h-[300px] w-full sm:h-[340px]" role="img" aria-label="Gráfico de faturamento e ordens de serviço concluídas nos últimos seis meses">
            <Chart type="bar" data={chartData} options={chartOptions} />
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 shadow-sm sm:p-6" aria-labelledby="order-status-title">
          <div className="mb-5">
            <h2 id="order-status-title" className="text-lg font-semibold text-[var(--text-primary)]">Ordens por status</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{formatNumber(statusTotal)} OS não excluídas</p>
          </div>
          <div className="space-y-4">
            {ORDER_STATUSES.map(status => {
              const count = orderStatusCounts.get(status.label) || 0;
              const percentage = statusTotal ? (count / statusTotal) * 100 : 0;

              return (
                <div key={status.label}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <span className="truncate text-[var(--text-secondary)]">{status.label}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-[var(--text-primary)]">{formatNumber(count)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                    <div className={`h-full rounded-full transition-[width] duration-500 ${status.color}`} style={{ width: `${percentage}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section aria-labelledby="attention-title">
        <div className="mb-4">
          <h2 id="attention-title" className="text-lg font-semibold text-[var(--text-primary)]">Pontos de atenção</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Acompanhe situações que podem exigir uma ação da equipe.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {alerts.map(alert => (
            <article key={alert.label} className="flex min-w-0 items-start gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${alertToneStyles[alert.tone]}`}>
                <i className={`fas ${alert.icon}`} aria-hidden="true"></i>
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--text-secondary)]">{alert.label}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">{formatNumber(alert.count)}</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {alert.count ? alert.description : 'Nenhum item nesta situação.'}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default DashboardTab;
