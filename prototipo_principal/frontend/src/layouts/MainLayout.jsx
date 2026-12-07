import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { DashboardTab } from '../components/DashboardTab';
import { ClientesTab } from '../components/ClientesTab';
import { OSTab } from '../components/OSTab';
import { EstoqueTab } from '../components/EstoqueTab';
import { FornecedoresTab } from '../components/FornecedoresTab';
import { RelatoriosTab } from '../components/RelatoriosTab';
import { TecnicosTab } from '../components/TecnicosTab';
import { SettingsTab } from '../components/SettingsTab';
import { SuporteTab } from '../components/ConfigAndSuporteTabs';
import { canAccess } from '../auth/access';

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

export function MainLayout({ onNavigate, showToast }) {
  const {
    user,
    empresa,
    plano,
    features,
    isDarkMode,
    toggleTheme,
    logout
  } = useAuth();
  const drawerKey = `nneural_drawer_${user?.id_usuario || user?.id_tecnico || 'anonymous'}`;
  const [activeTab, setActiveTab] = useState(
    user?.perfil === 'Gerente' && plano?.codigo === 'PRO' ? 'tab-inicio' : 'tab-os'
  );
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('nneural_drawer_anonymous') === 'collapsed');
  const [mobileOpen, setMobileOpen] = useState(false);

  const availableModules = useMemo(() => modules.filter(item => {
    if (!canAccess(user?.perfil, item.resource)) return false;
    if (item.feature && !features[item.feature]) return true;
    return true;
  }), [features, user?.perfil]);
  const availableSecondary = secondaryModules.filter(item => canAccess(user?.perfil, item.resource));
  const activeLabel = [...availableModules, ...availableSecondary].find(item => item.id === activeTab)?.label || 'Início';

  useEffect(() => {
    setCollapsed(localStorage.getItem(drawerKey) === 'collapsed');
  }, [drawerKey]);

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
    switch (activeTab) {
      case 'tab-inicio': return <DashboardTab />;
      case 'tab-clientes': return <ClientesTab showToast={showToast} />;
      case 'tab-os': return <OSTab showToast={showToast} />;
      case 'tab-estoque': return <EstoqueTab showToast={showToast} />;
      case 'tab-fornecedor': return <FornecedoresTab showToast={showToast} />;
      case 'tab-relatorio': return <RelatoriosTab showToast={showToast} />;
      case 'tab-tecnicos': return <TecnicosTab showToast={showToast} />;
      case 'tab-config': return <SettingsTab showToast={showToast} />;
      case 'tab-suporte': return <SuporteTab />;
      default: return null;
    }
  };

  const renderNavItem = item => (
    <button
      key={item.id}
      type="button"
      title={collapsed ? item.label : undefined}
      aria-label={item.label}
      aria-current={activeTab === item.id ? 'page' : undefined}
      onClick={() => selectTab(item.id)}
      className={`sidebar-btn w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition flex items-center gap-3 ${
        activeTab === item.id
          ? 'bg-orange-500 text-white shadow-sm'
          : 'text-slate-700 hover:bg-orange-50 hover:text-orange-700'
      } ${collapsed ? 'justify-center' : ''}`}
    >
      <i className={`fa-solid ${item.icon} w-5 shrink-0 text-center`} />
      {!collapsed && <span>{item.label}</span>}
    </button>
  );

  return (
    <div className="min-h-screen bg-[var(--app-bg)] text-[var(--text-primary)]">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 md:hidden"
        />
      )}

      {/* ── SIDEBAR ─────────────────────────────────────────────────────── */}
      <aside className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[var(--border-subtle)] bg-[var(--surface)] transition-all duration-200 md:translate-x-0 ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      } ${collapsed ? 'w-20' : 'w-64'}`}>

        {/* Brand header */}
        <div className={`flex h-16 shrink-0 items-center border-b border-[var(--border-subtle)] px-3 ${collapsed ? 'justify-center' : 'gap-3'}`}>
          <div className="bg-dorfic-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base font-black text-white select-none">N</div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate font-extrabold text-sm text-[var(--text-primary)]">N Neural</div>
              <div className="truncate text-xs text-[var(--text-secondary)]">{empresa?.nome_juridico || 'Sua empresa'}</div>
            </div>
          )}
          <button
            type="button"
            title={collapsed ? 'Expandir menu' : 'Recolher menu'}
            aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            onClick={() => {
              const next = !collapsed;
              setCollapsed(next);
              localStorage.setItem(drawerKey, next ? 'collapsed' : 'expanded');
            }}
            className={`hidden rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-orange-50 hover:text-orange-600 md:flex items-center justify-center ${collapsed ? 'absolute -right-3.5 top-5 bg-[var(--surface)] shadow border border-[var(--border-subtle)]' : ''}`}
          >
            <i className={`fa-solid ${collapsed ? 'fa-chevron-right' : 'fa-chevron-left'} text-xs`} />
          </button>
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setMobileOpen(false)}
            className="ml-auto rounded-lg p-2 text-[var(--text-secondary)] hover:bg-orange-50 md:hidden"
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
            onClick={() => {/* profile view inline */}}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-orange-50 transition group ${collapsed ? 'justify-center' : ''}`}
            title={collapsed ? user?.nome : undefined}
            aria-label="Perfil do usuário"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100 font-bold text-orange-800 text-sm select-none group-hover:bg-orange-200 transition">
              {(user?.nome || 'U').slice(0, 1).toUpperCase()}
            </span>
            {!collapsed && (
              <div className="min-w-0 flex-1 text-left">
                <div className="truncate text-sm font-semibold text-[var(--text-primary)]">{user?.nome}</div>
                <div className="text-xs text-[var(--text-secondary)]">{user?.perfil}</div>
              </div>
            )}
          </button>
          <button
            type="button"
            title={collapsed ? 'Sair' : undefined}
            onClick={handleLogout}
            className={`w-full mt-0.5 rounded-xl px-3 py-2 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-3 transition ${collapsed ? 'justify-center' : ''}`}
          >
            <i className="fa-solid fa-arrow-right-from-bracket w-5 text-center shrink-0" />
            {!collapsed && <span>Sair</span>}
          </button>
        </div>
      </aside>

      {/* ── MAIN CONTENT ─────────────────────────────────────────────── */}
      <div className={`min-h-screen flex flex-col transition-[padding] duration-200 ${collapsed ? 'md:pl-20' : 'md:pl-64'}`}>

        {/* Top header — no logout, no avatar, clean */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--surface)] px-4 shadow-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Abrir menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-orange-50 hover:text-orange-600 md:hidden"
            >
              <i className="fa-solid fa-bars" />
            </button>
            <h1 className="truncate text-sm font-bold text-[var(--text-primary)] sm:text-base">{activeLabel}</h1>
          </div>
          {/* Only theme toggle — no duplicate logout or avatar */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Tema ${isDarkMode ? 'escuro' : 'claro'} ativo. Alternar.`}
              title={`Alternar para tema ${isDarkMode ? 'claro' : 'escuro'}`}
              className="theme-toggle-button"
            >
              <i
                className={isDarkMode ? 'fa-solid fa-sun theme-icon text-orange-400' : 'fa-solid fa-moon theme-icon text-[var(--text-secondary)]'}
                aria-hidden="true"
              />
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          {renderActiveView()}
        </main>
      </div>
    </div>
  );
}
