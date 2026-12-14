import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  LineController,
  BarController,
  Filler,
  Tooltip,
  Legend
} from 'chart.js';
import { Chart } from 'react-chartjs-2';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, LineController, BarController, Filler, Tooltip, Legend);

const ORDER_STATUSES = [
  { label: 'Aberta', color: '#3b82f6' },
  { label: 'Em Orçamento', color: '#6366f1' },
  { label: 'Aprovada', color: '#8b5cf6' },
  { label: 'Em Atendimento', color: '#f97316' },
  { label: 'Aguardando Peças', color: '#f59e0b' },
  { label: 'Concluída', color: '#10b981' },
  { label: 'Cancelada', color: '#f43f5e' }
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
      tone: 'neutral',
      icon: 'fa-minus'
    };
  }

  const change = ((current - previous) / previous) * 100;
  return {
    label: `${change > 0 ? '+' : ''}${change.toFixed(1).replace('.', ',')}% vs mês anterior`,
    tone: change > 0 ? 'up' : change < 0 ? 'down' : 'neutral',
    icon: change > 0 ? 'fa-arrow-trend-up' : change < 0 ? 'fa-arrow-trend-down' : 'fa-minus'
  };
};

function OverviewSkeleton() {
  return (
    <div className="overview" role="status" aria-live="polite" aria-label="Carregando visão geral">
      <div className="overview-skeleton overview-skeleton--title" />
      <div className="overview-kpis">
        {[0, 1, 2, 3].map(i => <div key={i} className={`overview-skeleton overview-skeleton--kpi${i === 0 ? ' overview-kpi--featured' : ''}`} />)}
      </div>
      <div className="overview-main">
        <div className="overview-skeleton overview-skeleton--chart" />
        <div className="overview-skeleton overview-skeleton--side" />
      </div>
      <span className="overview-sr-only">Carregando visão geral...</span>
    </div>
  );
}

export function DashboardTab() {
  const { isDarkMode } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // A aba remonta a cada abertura (troca de seção no MainLayout), então
  // buscar no montar = dados frescos toda vez que a Visão geral carrega,
  // sem botão de atualizar. O retry só existe no estado de erro.
  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setData(await apiRequest('/dashboard'));
    } catch (error) {
      setLoadError(error.message || 'Não foi possível carregar os dados da visão geral.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiRequest('/dashboard')
      .then(response => { if (!cancelled) setData(response); })
      .catch(error => { if (!cancelled) setLoadError(error.message || 'Não foi possível carregar os dados da visão geral.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const chartColors = useMemo(() => ({
    text: isDarkMode ? '#94a3b8' : '#64748b',
    grid: isDarkMode ? 'rgba(148, 163, 184, 0.12)' : 'rgba(100, 116, 139, 0.12)',
    revenue: isDarkMode ? '#fb923c' : '#ea580c',
    revenueFill: isDarkMode ? 'rgba(251, 146, 60, 0.16)' : 'rgba(249, 115, 22, 0.12)',
    orders: isDarkMode ? 'rgba(253, 186, 116, 0.55)' : 'rgba(249, 115, 22, 0.38)'
  }), [isDarkMode]);

  const chartData = useMemo(() => ({
    labels: data?.graficoMensal?.map(item => item.label) || [],
    datasets: [
      {
        type: 'line',
        label: 'Faturamento concluído',
        data: data?.graficoMensal?.map(item => Number(item.faturamento) || 0) || [],
        borderColor: chartColors.revenue,
        backgroundColor: chartColors.revenueFill,
        fill: true,
        pointBackgroundColor: chartColors.revenue,
        pointBorderColor: isDarkMode ? '#1e293b' : '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 3.5,
        pointHoverRadius: 5.5,
        borderWidth: 2.5,
        tension: 0.38,
        yAxisID: 'y'
      },
      {
        type: 'bar',
        label: 'OS concluídas',
        data: data?.graficoMensal?.map(item => Number(item.osFechadas) || 0) || [],
        backgroundColor: chartColors.orders,
        hoverBackgroundColor: chartColors.revenue,
        borderRadius: 6,
        maxBarThickness: 24,
        yAxisID: 'y1'
      }
    ]
  }), [data, chartColors, isDarkMode]);

  const chartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: chartColors.text, usePointStyle: true, pointStyle: 'circle', boxWidth: 7, boxHeight: 7, padding: 16, font: { size: 11, weight: '600' } }
      },
      tooltip: {
        backgroundColor: isDarkMode ? '#0f172a' : '#1e293b',
        titleFont: { weight: '700' },
        padding: 12,
        cornerRadius: 10,
        callbacks: {
          label(context) {
            const value = Number(context.parsed.y) || 0;
            return ` ${context.dataset.label}: ${context.dataset.type === 'line' ? formatCurrency(value) : formatNumber(value)}`;
          }
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: chartColors.text, maxRotation: 0, font: { size: 11, weight: '600' } }
      },
      y: {
        beginAtZero: true,
        position: 'left',
        border: { display: false },
        grid: { color: chartColors.grid },
        ticks: {
          color: chartColors.text,
          maxTicksLimit: 5,
          font: { size: 11 },
          callback: value => new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
        }
      },
      y1: {
        beginAtZero: true,
        position: 'right',
        border: { display: false },
        grid: { drawOnChartArea: false },
        ticks: { color: chartColors.text, precision: 0, maxTicksLimit: 5, font: { size: 11 } }
      }
    }
  }), [chartColors, isDarkMode]);

  if (loading && !data) return <OverviewSkeleton />;

  if (!data) {
    return (
      <div className="overview">
        <header className="overview-header">
          <div>
            <h1 className="overview-title">Visão geral</h1>
            <p className="overview-subtitle">Indicadores operacionais e financeiros da sua empresa.</p>
          </div>
        </header>
        <section className="overview-card overview-error" role="alert">
          <span className="overview-error-icon"><i className="fas fa-triangle-exclamation" aria-hidden="true"></i></span>
          <div className="overview-error-text">
            <h2>Não foi possível carregar a visão geral</h2>
            <p>{loadError || 'Tente novamente em instantes.'}</p>
          </div>
          <button type="button" onClick={loadDashboard} disabled={loading} className="btn-dorfic-secondary overview-retry">
            <i className={`fas fa-rotate ${loading ? 'animate-spin' : ''}`} aria-hidden="true"></i>
            Tentar novamente
          </button>
        </section>
      </div>
    );
  }

  const orderStatusCounts = new Map((data.osPorStatus || []).map(item => [item.status, Number(item.total) || 0]));
  const statusTotal = [...orderStatusCounts.values()].reduce((total, count) => total + count, 0);
  const stockControlEnabled = data.empresa?.modelo_estoque !== 'Sem Estoque';
  const chartHasMovement = (data.graficoMensal || []).some(item => Number(item.faturamento) > 0 || Number(item.osFechadas) > 0);

  const metrics = [
    {
      label: 'Faturamento concluído no mês',
      value: formatCurrency(data.faturamentoMes),
      comparison: getComparison(data.faturamentoMes, data.faturamentoMesAnterior),
      icon: 'fa-sack-dollar',
      featured: true
    },
    {
      label: 'OS concluídas no mês',
      value: formatNumber(data.osFechadasMes),
      comparison: getComparison(data.osFechadasMes, data.osFechadasMesAnterior),
      icon: 'fa-clipboard-check'
    },
    {
      label: 'OS em andamento',
      value: formatNumber(data.osEmAberto),
      helper: 'Não concluídas ou canceladas',
      icon: 'fa-screwdriver-wrench'
    },
    {
      label: 'Garantias ativas',
      value: formatNumber(data.garantiasAtivas),
      helper: 'Concluídas dentro do prazo',
      icon: 'fa-shield-halved'
    }
  ];

  const baseStats = [
    { label: 'Clientes ativos', value: formatNumber(data.totalClientes), icon: 'fa-users' },
    { label: 'Técnicos ativos', value: formatNumber(data.totalTecnicos), icon: 'fa-user-gear' },
    { label: 'OS registradas', value: formatNumber(data.qtdOS), icon: 'fa-layer-group' }
  ];
  if (stockControlEnabled) {
    baseStats.push({ label: 'Peças cadastradas', value: formatNumber(data.totalPecas), icon: 'fa-boxes-stacked' });
  }

  const alerts = [
    {
      label: 'Aguardando peças',
      count: Number(data.osAguardandoPecas) || 0,
      description: 'Ordens paradas nesta etapa do atendimento.',
      icon: 'fa-box-open'
    },
    {
      label: 'Sem atualização há 7+ dias',
      count: Number(data.osSemAtualizacao) || 0,
      description: 'OS em andamento sem atualização recente.',
      icon: 'fa-clock'
    }
  ];
  if (stockControlEnabled) {
    alerts.push({
      label: 'Estoque no mínimo ou abaixo',
      count: Number(data.itensAbaixoMinimo) || 0,
      description: 'Itens que podem exigir reposição.',
      icon: 'fa-triangle-exclamation'
    });
  }
  const attentionTotal = alerts.reduce((total, alert) => total + alert.count, 0);

  return (
    <div className="overview">
      <header className="overview-header">
        <div>
          <h1 className="overview-title">Visão geral</h1>
          <p className="overview-subtitle">Indicadores operacionais e financeiros da sua empresa.</p>
        </div>
      </header>

      {loadError && (
        <div className="feedback-banner feedback-error" role="alert">
          <i className="fa-solid fa-circle-xmark mr-2" />
          <span className="flex-1">Falha ao carregar os indicadores: {loadError}</span>
          <button type="button" onClick={loadDashboard} className="shrink-0 font-semibold underline underline-offset-2 ml-3">
            Tentar novamente
          </button>
        </div>
      )}

      <section className="overview-kpis" aria-label="Indicadores principais">
        {metrics.map(metric => (
          <article key={metric.label} className={`overview-kpi${metric.featured ? ' overview-kpi--featured' : ''}`}>
            <div className="overview-kpi-top">
              <span className="overview-kpi-icon"><i className={`fas ${metric.icon}`} aria-hidden="true"></i></span>
              <p className="overview-kpi-label">{metric.label}</p>
            </div>
            <p className="overview-kpi-value">{metric.value}</p>
            {metric.comparison ? (
              <p className={`overview-kpi-note overview-kpi-note--${metric.comparison.tone}`}>
                <i className={`fas ${metric.comparison.icon}`} aria-hidden="true"></i>
                {metric.comparison.label}
              </p>
            ) : (
              <p className="overview-kpi-note">{metric.helper}</p>
            )}
          </article>
        ))}
      </section>

      <div className="overview-main">
        <section className="overview-card overview-chart-card" aria-labelledby="monthly-chart-title">
          <div className="overview-card-head">
            <div>
              <h2 id="monthly-chart-title" className="overview-card-title">Desempenho mensal</h2>
              <p className="overview-card-subtitle">Faturamento e ordens concluídas nos últimos seis meses.</p>
            </div>
            <span className="overview-card-icon"><i className="fas fa-chart-line" aria-hidden="true"></i></span>
          </div>
          {chartHasMovement ? (
            <div className="overview-chart" role="img" aria-label="Gráfico de faturamento e OS concluídas">
              <Chart type="bar" data={chartData} options={chartOptions} />
            </div>
          ) : (
            <div className="overview-empty">
              <span className="overview-empty-icon"><i className="fas fa-chart-line" aria-hidden="true"></i></span>
              <p className="overview-empty-title">Ainda sem movimento</p>
              <p className="overview-empty-text">Quando uma OS for concluída, o faturamento e as conclusões aparecem aqui mês a mês.</p>
            </div>
          )}
        </section>

        <section className="overview-card" aria-labelledby="order-status-title">
          <div className="overview-card-head">
            <div>
              <h2 id="order-status-title" className="overview-card-title">Ordens por status</h2>
              <p className="overview-card-subtitle">{formatNumber(statusTotal)} OS registradas</p>
            </div>
            <span className="overview-card-icon"><i className="fas fa-list-check" aria-hidden="true"></i></span>
          </div>
          {statusTotal > 0 ? (
            <div className="overview-status-list">
              {ORDER_STATUSES.map(status => {
                const count = orderStatusCounts.get(status.label) || 0;
                const percentage = (count / statusTotal) * 100;
                return (
                  <div key={status.label} className="overview-status-row">
                    <span className="overview-status-dot" style={{ background: status.color }} aria-hidden="true" />
                    <span className="overview-status-label">{status.label}</span>
                    <span className="overview-status-bar" aria-hidden="true">
                      <span style={{ width: `${percentage}%`, background: status.color }} />
                    </span>
                    <span className="overview-status-count">{formatNumber(count)}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overview-empty">
              <span className="overview-empty-icon"><i className="fas fa-clipboard-list" aria-hidden="true"></i></span>
              <p className="overview-empty-title">Nenhuma OS registrada</p>
              <p className="overview-empty-text">As ordens de serviço aparecem aqui separadas por status.</p>
            </div>
          )}
        </section>
      </div>

      <div className="overview-bottom">
        <section className="overview-card" aria-labelledby="attention-title">
          <div className="overview-card-head">
            <div>
              <h2 id="attention-title" className="overview-card-title">Pontos de atenção</h2>
              <p className="overview-card-subtitle">
                {attentionTotal > 0 ? 'Situações que podem exigir ação da equipe.' : 'Nada exigindo ação agora.'}
              </p>
            </div>
            <span className={`overview-card-icon${attentionTotal > 0 ? ' overview-card-icon--alert' : ''}`}>
              <i className={`fas ${attentionTotal > 0 ? 'fa-bell' : 'fa-circle-check'}`} aria-hidden="true"></i>
            </span>
          </div>
          <div className="overview-alerts">
            {alerts.map(alert => (
              <div key={alert.label} className={`overview-alert${alert.count > 0 ? ' overview-alert--active' : ''}`}>
                <span className="overview-alert-icon"><i className={`fas ${alert.icon}`} aria-hidden="true"></i></span>
                <div className="overview-alert-text">
                  <p className="overview-alert-label">{alert.label}</p>
                  <p className="overview-alert-desc">{alert.count ? alert.description : 'Nenhum item nesta situação.'}</p>
                </div>
                <span className="overview-alert-count">{formatNumber(alert.count)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="overview-card" aria-labelledby="base-title">
          <div className="overview-card-head">
            <div>
              <h2 id="base-title" className="overview-card-title">Sua base hoje</h2>
              <p className="overview-card-subtitle">Cadastros ativos da empresa.</p>
            </div>
            <span className="overview-card-icon"><i className="fas fa-database" aria-hidden="true"></i></span>
          </div>
          <div className="overview-base">
            {baseStats.map(stat => (
              <div key={stat.label} className="overview-base-item">
                <span className="overview-base-icon"><i className={`fas ${stat.icon}`} aria-hidden="true"></i></span>
                <span className="overview-base-value">{stat.value}</span>
                <span className="overview-base-label">{stat.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default DashboardTab;
