import React, { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DashboardTab } from '../components/DashboardTab';
import { ClientesTab } from '../components/ClientesTab';
import { OSTab } from '../components/OSTab';
import { EstoqueTab } from '../components/EstoqueTab';
import { FornecedoresTab } from '../components/FornecedoresTab';
import { RelatoriosTab } from '../components/RelatoriosTab';
import { TecnicosTab } from '../components/TecnicosTab';
import { SettingsTab, PerfilEmpresaTab } from '../components/SettingsTab';
import { SuporteTab } from '../components/ConfigAndSuporteTabs';
import { canAccess } from '../auth/access';
import { EmpresasTab } from '../components/EmpresasTab';

const modules = [
  { id: 'tab-inicio', label: 'Visão geral', icon: 'fa-chart-pie', resource: 'dashboard', feature: 'dashboard' },
  { id: 'tab-clientes', label: 'Clientes', icon: 'fa-users', resource: 'clientes' },
  { id: 'tab-os', label: 'Ordens de serviço', icon: 'fa-screwdriver-wrench', resource: 'os' },
  { id: 'tab-estoque', label: 'Peças e estoque', icon: 'fa-boxes-stacked', resource: 'estoque', feature: 'estoque' },
  { id: 'tab-fornecedor', label: 'Fornecedores', icon: 'fa-truck-field', resource: 'fornecedores' },
  { id: 'tab-relatorio', label: 'Relatórios', icon: 'fa-chart-line', resource: 'relatorios' },
  { id: 'tab-tecnicos', label: 'Equipe', icon: 'fa-user-gear', resource: 'equipe' },
  { id: 'tab-empresas', label: 'Empresas', icon: 'fa-building', resource: 'empresas' }
];

const secondaryModules = [
  { id: 'tab-config', label: 'Configurações', icon: 'fa-gear', resource: 'configuracoes' },
  { id: 'tab-suporte', label: 'Suporte', icon: 'fa-circle-question', resource: 'suporte' }
];

const NOTIF_LABELS = {
  nova_os: p => `Nova OS nº ${String(p?.numero_os ?? '').padStart(4, '0')} criada`,
  os_aprovada: p => `OS nº ${String(p?.numero_os ?? '').padStart(4, '0')} aprovada`,
  os_concluida: p => `OS nº ${String(p?.numero_os ?? '').padStart(4, '0')} concluída`,
  estoque_baixo: p => `Estoque baixo: ${p?.nome || 'peça'} (saldo ${p?.saldo ?? 0})`,
};

function NotificacoesBell({ onOpenOS, onOpenEstoque }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const load = async () => {
    try {
      const r = await apiRequest('/notificacoes');
      setItems(r.notificacoes || []);
      setNaoLidas(r.naoLidas || 0);
    } catch { /* sino é complementar */ }
  };
  useEffect(() => { load(); }, []);
  const abrir = async (n) => {
    try {
      if (!n.lida_em) await apiRequest(`/notificacoes/${n.id_notificacao}/lida`, { method: 'PUT' });
    } catch { /* segue para a tela */ }
    setOpen(false);
    load();
    if (n.referencia_tipo === 'peca') onOpenEstoque();
    else onOpenOS();
  };
  const marcarTodas = async () => {
    try {
      await apiRequest('/notificacoes/lidas', { method: 'PUT' });
      load();
    } catch { /* mantém como está */ }
  };
  return (
    <div className="relative">
      <button type="button" aria-label={`Notificações${naoLidas ? ` (${naoLidas} não lidas)` : ''}`}
        onClick={() => { setOpen(o => !o); load(); }}
        className="relative flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-orange-50 hover:text-orange-600">
        <i className="fa-solid fa-bell" aria-hidden="true" />
        {naoLidas > 0 && (
          <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold text-white">
            {naoLidas > 9 ? '9+' : naoLidas}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-30 w-[min(20rem,85vw)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-2 shadow-xl">
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-sm font-bold">Notificações</span>
            {naoLidas > 0 && (
              <button type="button" onClick={marcarTodas} className="text-xs font-bold text-orange-700 hover:underline">
                Marcar todas como lidas
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-2 py-3 text-sm text-[var(--text-secondary)]">Nenhuma notificação.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {items.map(n => (
                <li key={n.id_notificacao}>
                  <button type="button" onClick={() => abrir(n)}
                    className={`w-full rounded-xl px-2 py-2 text-left text-sm hover:bg-orange-50 ${n.lida_em ? 'text-[var(--text-secondary)]' : 'font-semibold text-[var(--text-primary)]'}`}>
                    {(NOTIF_LABELS[n.tipo] || (() => n.tipo))(n.payload)}
                    <span className="block text-xs font-normal text-[var(--text-secondary)]">
                      {new Date(n.criada_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function MainLayout({ onNavigate, showToast }) {
  const {
    user,
    empresa,
    plano,
    features,
    uso,
    isDarkMode,
    toggleTheme,
    logout
  } = useAuth();
  const [activeTab, setActiveTab] = useState(
    user?.perfil === 'Master' ? 'tab-empresas'
      : user?.perfil === 'Gerente' && plano?.codigo === 'PRO' ? 'tab-inicio' : 'tab-os'
  );
  const [collapsed, setCollapsed] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const sidebarCollapsed = collapsed && !mobileOpen;

  const availableModules = useMemo(() => modules.filter(item => {
    if (!canAccess(user?.perfil, item.resource)) return false;
    if (item.feature && !features[item.feature]) return false;
    return true;
  }), [features, user?.perfil]);
  const availableSecondary = secondaryModules.filter(item => canAccess(user?.perfil, item.resource));
  const activeLabel = activeTab === 'tab-perfil' ? 'Perfil da empresa'
    : [...availableModules, ...availableSecondary].find(item => item.id === activeTab)?.label || 'Início';

  const handleLogout = () => {
    logout();
    showToast('Sessão encerrada.');
    onNavigate('landing');
  };

  const selectTab = id => {
    setActiveTab(id);
    setMobileOpen(false);
  };

  const renderActiveView = () => {
    const item = [...modules, ...secondaryModules].find(m => m.id === activeTab);
    if (item && (!canAccess(user?.perfil, item.resource)
      || (item.feature && !features[item.feature]))) {
      return (
        <div className="tab-card p-6 text-sm">
          <p className="font-bold">Este módulo não está disponível no seu plano/perfil atual.</p>
          <p className="mt-1 text-[var(--text-secondary)]">
            {plano?.codigo === 'BASICO'
              ? 'Dashboard e Estoque fazem parte do plano PRO. Fale com o suporte para fazer upgrade.'
              : 'Fale com o gerente da empresa se precisar de acesso.'}
          </p>
        </div>
      );
    }
    switch (activeTab) {
      case 'tab-inicio': return <DashboardTab />;
      case 'tab-clientes': return <ClientesTab showToast={showToast} />;
      case 'tab-os': return <OSTab showToast={showToast} />;
      case 'tab-estoque': return <EstoqueTab showToast={showToast} />;
      case 'tab-fornecedor': return <FornecedoresTab showToast={showToast} />;
      case 'tab-relatorio': return <RelatoriosTab showToast={showToast} />;
      case 'tab-tecnicos': return <TecnicosTab showToast={showToast} />;
      case 'tab-empresas': return <EmpresasTab showToast={showToast} />;
      case 'tab-config': return <SettingsTab showToast={showToast} />;
      case 'tab-perfil': return <PerfilEmpresaTab showToast={showToast} />;
      case 'tab-suporte': return <SuporteTab />;
      default: return null;
    }
  };

  const renderNavItem = item => (
    <button
      key={item.id}
      type="button"
      title={sidebarCollapsed ? item.label : undefined}
      aria-label={item.label}
      aria-current={activeTab === item.id ? 'page' : undefined}
      onClick={() => selectTab(item.id)}
      className={`sidebar-btn flex min-h-11 w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition flex items-center gap-3 ${
        activeTab === item.id
          ? 'bg-orange-500 text-white shadow-sm'
          : 'text-slate-700 hover:bg-orange-50 hover:text-orange-700'
      } ${sidebarCollapsed ? 'justify-center' : ''}`}
    >
      <i className={`fa-solid ${item.icon} w-5 shrink-0 text-center`} />
      {!sidebarCollapsed && <span>{item.label}</span>}
    </button>
  );

  return (
    <div className="min-h-dvh bg-[var(--app-bg)] text-[var(--text-primary)]">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 md:hidden"
        />
      )}

      {/* ── SIDEBAR ─────────────────────────────────────────────────────── */}
      <aside
        aria-hidden={collapsed && !mobileOpen}
        inert={collapsed && !mobileOpen}
        className={`fixed inset-y-0 left-0 z-40 flex w-[min(16rem,85vw)] flex-col border-r border-[var(--border-subtle)] bg-[var(--surface)] transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'md:-translate-x-full' : 'md:translate-x-0'}`}
      >

        {/* Brand header */}
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-[var(--border-subtle)] px-3">
          <img className="h-9 w-9 shrink-0 rounded-xl object-cover select-none" src="/img/icon-192.png" alt="Logo Neural" />
          <div className="min-w-0 flex-1">
            <div className="truncate font-extrabold text-sm text-[var(--text-primary)]">Neural</div>
            <div className="truncate text-xs text-[var(--text-secondary)]">{empresa?.nome_juridico || 'Sua empresa'}</div>
          </div>
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setMobileOpen(false)}
            className="ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-orange-50 md:hidden"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {/* Nav items */}
        <nav aria-label="Navegação principal" className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {availableModules.map(renderNavItem)}
          <div className="my-2 mx-2 border-t border-[var(--border-subtle)]" />
          {availableSecondary.map(renderNavItem)}
        </nav>

        {/* Profile footer — single consolidated identity + single Sair */}
        <div className={`shrink-0 border-t border-[var(--border-subtle)] p-2`}>
          <button
            type="button"
            onClick={() => selectTab('tab-perfil')}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-orange-50 transition group ${sidebarCollapsed ? 'justify-center' : ''} ${activeTab === 'tab-perfil' ? 'bg-orange-50' : ''}`}
            title={sidebarCollapsed ? 'Perfil da empresa' : undefined}
            aria-label="Perfil da empresa"
            aria-current={activeTab === 'tab-perfil' ? 'page' : undefined}
          >
            {empresa?.logo_url ? (
              <img src={empresa.logo_url} alt="" aria-hidden="true"
                className="h-9 w-9 shrink-0 rounded-full object-cover select-none" />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100 font-bold text-orange-800 text-sm select-none group-hover:bg-orange-200 transition">
                {(empresa?.nome || empresa?.nome_juridico || user?.nome || 'E').slice(0, 1).toUpperCase()}
              </span>
            )}
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1 text-left">
                <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {empresa?.nome || empresa?.nome_juridico || 'Perfil da empresa'}
                </div>
                <div className="truncate text-xs text-[var(--text-secondary)]">
                  {user?.nome} · {user?.perfil}
                </div>
              </div>
            )}
          </button>
          <button
            type="button"
            title={sidebarCollapsed ? 'Sair' : undefined}
            onClick={handleLogout}
            className={`w-full mt-0.5 rounded-xl px-3 py-2 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-3 transition ${sidebarCollapsed ? 'justify-center' : ''}`}
          >
            <i className="fa-solid fa-arrow-right-from-bracket w-5 text-center shrink-0" />
            {!sidebarCollapsed && <span>Sair</span>}
          </button>
        </div>
      </aside>

      {/* ── MAIN CONTENT ─────────────────────────────────────────────── */}
      <div className={`min-h-dvh flex min-w-0 flex-col transition-[padding] duration-200 ${collapsed ? 'md:pl-0' : 'md:pl-64'}`}>

        {/* Top header — no logout, no avatar, clean */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--surface)] px-4 shadow-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label={collapsed ? 'Abrir menu' : 'Recolher menu'}
              title={collapsed ? 'Abrir menu' : 'Recolher menu'}
              onClick={() => {
                if (window.matchMedia('(min-width: 768px)').matches) {
                  setCollapsed(!collapsed);
                } else {
                  setMobileOpen(true);
                }
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-orange-50 hover:text-orange-600"
            >
              <i className="fa-solid fa-bars" />
            </button>
            <h1 className="truncate text-sm font-bold text-[var(--text-primary)] sm:text-base">{activeLabel}</h1>
          </div>
          {/* Only theme toggle — no duplicate logout or avatar */}
          <div className="flex items-center gap-2">
            <NotificacoesBell
              onOpenOS={() => selectTab('tab-os')}
              onOpenEstoque={() => selectTab(features.estoque ? 'tab-estoque' : 'tab-os')}
            />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Tema ${isDarkMode ? 'escuro' : 'claro'} ativo. Alternar.`}
              title={`Alternar para tema ${isDarkMode ? 'claro' : 'escuro'}`}
              className="theme-toggle-button flex h-11 w-11 items-center justify-center"
            >
              <i
                className={isDarkMode ? 'fa-solid fa-sun theme-icon text-orange-400' : 'fa-solid fa-moon theme-icon text-[var(--text-secondary)]'}
                aria-hidden="true"
              />
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          {plano?.codigo === 'BASICO' && uso?.limite && uso.usado >= uso.limite * 0.8 && (
            <div className="mb-4 rounded-2xl border border-orange-300 bg-orange-50 p-3 text-sm text-orange-900" role="status">
              <strong>Plano BÁSICO:</strong> {uso.usado} de {uso.limite} OS usadas neste mês.
              {uso.usado >= uso.limite
                ? ' O limite foi atingido — novas OS ficam bloqueadas até o próximo mês ou upgrade para o PRO (fale com o suporte).'
                : ' Ao atingir o limite, novas OS ficam bloqueadas até o próximo mês ou upgrade para o PRO.'}
            </div>
          )}
          {renderActiveView()}
        </main>
      </div>
    </div>
  );
}
