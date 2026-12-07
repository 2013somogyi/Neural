import React, { useEffect, useState } from 'react';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip
} from 'chart.js';
import { Chart } from 'react-chartjs-2';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/format';

ChartJS.register(
  BarController,
  BarElement,
  CategoryScale,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip
);

export function DashboardTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { isDarkMode } = useAuth();

  const loadDashboard = async () => {
    try {
      const res = await apiRequest('/dashboard');
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <div className="p-6 text-sm text-slate-500">Carregando Dashboard...</div>;

  const faturamento = data ? `R$ ${formatMoney(data.faturamentoTotal).replace('.', ',')}` : 'R$ 0,00';
  const monthlyMetrics = (data?.graficoMensal || []).map(item => ({
    label: item.label,
    revenue: Number(item.faturamento || 0),
    closedOrders: Number(item.osFechadas || 0)
  }));
  const chartTextColor = isDarkMode ? '#cbd5e1' : '#475569';
  const chartGridColor = isDarkMode ? 'rgba(148, 163, 184, 0.18)' : 'rgba(71, 85, 105, 0.14)';
  const chartData = {
    labels: monthlyMetrics.map(item => item.label),
    datasets: [
      {
        type: 'bar',
        label: 'OS fechadas',
        data: monthlyMetrics.map(item => item.closedOrders),
        yAxisID: 'orders',
        backgroundColor: isDarkMode ? 'rgba(52, 211, 153, 0.68)' : 'rgba(5, 150, 105, 0.68)',
        borderColor: isDarkMode ? '#34d399' : '#059669',
        borderRadius: 6,
        maxBarThickness: 30
      },
      {
        type: 'line',
        label: 'Faturamento',
        data: monthlyMetrics.map(item => item.revenue),
        yAxisID: 'revenue',
        borderColor: isDarkMode ? '#fb923c' : '#ea580c',
        backgroundColor: isDarkMode ? 'rgba(251, 146, 60, 0.12)' : 'rgba(234, 88, 12, 0.1)',
        pointBackgroundColor: isDarkMode ? '#fdba74' : '#c2410c',
        pointBorderColor: isDarkMode ? '#1e293b' : '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 4,
        tension: 0.35,
        fill: true
      }
    ]
  };
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: chartTextColor, usePointStyle: true, padding: 18 }
      },
      tooltip: {
        callbacks: {
          label: context => context.dataset.yAxisID === 'revenue'
            ? ` ${context.dataset.label}: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(context.parsed.y)}`
            : ` ${context.dataset.label}: ${context.parsed.y}`
        }
      }
    },
    scales: {
      x: {
        ticks: { color: chartTextColor },
        grid: { display: false }
      },
      revenue: {
        type: 'linear',
        position: 'left',
        beginAtZero: true,
        ticks: {
          color: chartTextColor,
          callback: value => new Intl.NumberFormat('pt-BR', {
            notation: 'compact',
            maximumFractionDigits: 1
          }).format(value)
        },
        grid: { color: chartGridColor }
      },
      orders: {
        type: 'linear',
        position: 'right',
        beginAtZero: true,
        ticks: { color: chartTextColor, precision: 0 },
        grid: { drawOnChartArea: false }
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Dashboard de Vendas</h1>
          <p className="text-xs text-slate-500">Última Atualização: {new Date().toLocaleDateString('pt-BR')}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => window.print()} className="btn-dorfic-secondary text-xs px-4 py-2 flex items-center gap-2">
            <i className="fa-solid fa-print"></i> Imprimir
          </button>
          <button onClick={() => alert('Exportando relatório financeiro em PDF/Excel...')} className="btn-dorfic text-xs px-4 py-2 flex items-center gap-2">
            <i className="fa-solid fa-download"></i> Baixar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-dorfic-card p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase">Faturamento (Mês)</p>
              <h2 className="sensitive-value text-3xl font-extrabold text-orange-600 mt-2">{faturamento}</h2>
            </div>
            <div className="bg-emerald-100 text-emerald-700 p-3 rounded-xl">
              <i className="fa-solid fa-dollar-sign text-xl"></i>
            </div>
          </div>
          <p className="text-xs text-emerald-600 font-bold mt-4">
            <i className="fa-solid fa-arrow-up"></i> +12.5% em relação ao mês anterior
          </p>
        </div>

        <div className="bg-dorfic-card p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase">Ordens de Serviço</p>
              <h2 className="text-3xl font-extrabold text-slate-800 mt-2">{data?.qtdOS || 0}</h2>
            </div>
            <div className="bg-orange-100 text-orange-700 p-3 rounded-xl">
              <i className="fa-solid fa-clipboard-list text-xl"></i>
            </div>
          </div>
          <p className="text-xs text-slate-500 font-bold mt-4">0,0% em relação ao mês anterior</p>
        </div>

        <div className="bg-dorfic-card p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase">Garantias Ativas</p>
              <h2 className="text-3xl font-extrabold text-blue-600 mt-2">{data?.garantiasAtivas || 0}</h2>
            </div>
            <div className="bg-blue-100 text-blue-700 p-3 rounded-xl">
              <i className="fa-solid fa-shield-halved text-xl"></i>
            </div>
          </div>
          <p className="text-xs text-blue-600 font-bold mt-4">Dentro do prazo regulamentar</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border-2 border-orange-100 shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-slate-800 text-lg">Resumo de Vendas & Desempenho</h3>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500">Período: últimos 6 meses</span>
            <button className="btn-dorfic-secondary text-xs px-3 py-1 flex items-center gap-1">
              <i className="fa-solid fa-share-nodes"></i> Compartilhar
            </button>
          </div>
        </div>
        <div className="dashboard-chart-container rounded-xl border border-orange-200 bg-orange-50/50 p-3 dark:border-slate-700 dark:bg-slate-900/40">
          <Chart
            type="bar"
            data={chartData}
            options={chartOptions}
            aria-label="Faturamento e ordens de serviço concluídas nos últimos seis meses"
          />
        </div>
      </div>
    </div>
  );
}
