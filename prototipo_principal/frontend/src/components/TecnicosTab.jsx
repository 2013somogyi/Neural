import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { ExcelExportButton } from './ExcelExportButton';
import { TableFilterPanel, SearchClearButton } from './TableFilterPanel';
import { formatMoney } from '../utils/format';
import { matchesSearch } from '../utils/search';
import { exportToExcel } from '../utils/exportExcel';
import { useAuth } from '../context/AuthContext';
import { formatCurrencyBRL, isValidBrazilianPhone, isValidEmail, maskBrazilianPhone, maskCurrencyBRL, parseCurrencyBRL } from '../utils/validation';

export function TecnicosTab({ showToast }) {
  const { features } = useAuth();
  const [tecnicos, setTecnicos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [columnFilters, setColumnFilters] = useState({ nome: '', login: '', cargo: '', contato: '' });
  const [appliedColumnFilters, setAppliedColumnFilters] = useState({ nome: '', login: '', cargo: '', contato: '' });
  const [showModal, setShowModal] = useState(false);
  const [selectedTec, setSelectedTec] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  const [form, setForm] = useState({
    nome: '',
    login: '',
    email: '',
    telefone: '',
    cargo: '',
    salario_fixo: '',
    senha: ''
  });

  const loadTecnicos = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const data = await apiRequest('/tecnicos');
      setTecnicos(data);
    } catch (err) {
      setLoadError(err.message || 'Não foi possível carregar a equipe.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTecnicos();
  }, []);

  const handleApplyFilters = (event) => {
    event.preventDefault();
    setAppliedSearch(searchTerm.trim());
    setAppliedColumnFilters(Object.fromEntries(Object.entries(columnFilters).map(([k, v]) => [k, v.trim()])));
    setFiltersOpen(false);
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setAppliedSearch('');
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setAppliedSearch('');
    setColumnFilters({ nome: '', login: '', cargo: '', contato: '' });
    setAppliedColumnFilters({ nome: '', login: '', cargo: '', contato: '' });
    setFiltersOpen(false);
  };

  const hasActiveFilters = Boolean(appliedSearch)
    || Object.values(appliedColumnFilters).some(v => v.trim());
  const tecnicosFiltrados = tecnicos.filter(tecnico => matchesSearch([
    tecnico.id_tecnico,
    tecnico.nome,
    tecnico.login,
    tecnico.cargo,
    tecnico.email,
    tecnico.telefone
  ], appliedSearch)
    && matchesSearch([tecnico.nome], appliedColumnFilters.nome)
    && matchesSearch([tecnico.login], appliedColumnFilters.login)
    && matchesSearch([tecnico.cargo], appliedColumnFilters.cargo)
    && matchesSearch([tecnico.telefone, tecnico.email], appliedColumnFilters.contato));

  const exportTecnicos = () => {
    try {
      exportToExcel({
        fileName: `tecnicos-${new Date().toISOString().slice(0, 10)}.xlsx`,
        sheetName: 'Técnicos',
        headers: [
          'ID Técnico', 'Nome', 'Login', 'E-mail', 'Telefone',
          'Cargo', 'Salário Fixo (R$)'
        ],
        rows: tecnicosFiltrados.map(tecnico => [
          tecnico.id_tecnico,
          tecnico.nome,
          tecnico.login,
          tecnico.email,
          tecnico.telefone,
          tecnico.cargo,
          Number(tecnico.salario_fixo || 0)
        ])
      });
      showToast('Tabela de técnicos exportada para Excel.');
    } catch (err) {
      showToast(`Erro ao exportar técnicos: ${err.message}`, 'error');
    }
  };

  const openNovo = () => {
    setSelectedTec(null);
    setFormErrors({});
    setForm({
      nome: '',
      login: '',
      email: '',
      telefone: '',
      cargo: '',
      salario_fixo: '',
      senha: ''
    });
    setShowModal(true);
  };

  const openEdicao = (t) => {
    setSelectedTec(t);
    setFormErrors({});
    setForm({
      nome: t.nome,
      login: t.login,
      email: t.email || '',
      telefone: t.telefone || '',
      cargo: t.cargo || '',
      salario_fixo: t.salario_fixo === null || t.salario_fixo === undefined ? '' : formatCurrencyBRL(t.salario_fixo),
      senha: ''
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!isValidEmail(form.email)) errors.email = 'Informe um e-mail válido.';
    if (form.telefone && !isValidBrazilianPhone(form.telefone)) errors.telefone = 'Informe um telefone com DDD válido.';
    setFormErrors(errors);
    if (Object.keys(errors).length) return;
    try {
      const payload = {
        ...form,
        salario_fixo: form.salario_fixo ? parseCurrencyBRL(form.salario_fixo) : null
      };
      if (selectedTec && !payload.senha) delete payload.senha;
      if (selectedTec) {
        await apiRequest(`/tecnicos/${selectedTec.id_tecnico}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showToast('Técnico atualizado com sucesso!');
      } else {
        await apiRequest('/tecnicos', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showToast('Técnico cadastrado com sucesso!');
      }
      setShowModal(false);
      loadTecnicos();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updateFormField = (field, value) => {
    const maskedValue = field === 'telefone'
      ? maskBrazilianPhone(value)
      : field === 'salario_fixo'
        ? maskCurrencyBRL(value)
        : value;
    setForm(prev => ({ ...prev, [field]: maskedValue }));
    if (formErrors[field]) setFormErrors(prev => ({ ...prev, [field]: '' }));
  };

  const handleDelete = async () => {
    if (!window.confirm('Certeza que deseja inativar este técnico?')) return;
    try {
      await apiRequest(`/tecnicos/${selectedTec.id_tecnico}`, { method: 'DELETE' });
      showToast('Técnico inativado com sucesso.', 'error');
      setShowModal(false);
      loadTecnicos();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <TableFilterPanel
        id="tecnicos-filters-panel"
        title="Técnicos / Usuários (TECNICO)"
        open={filtersOpen}
        onToggle={() => setFiltersOpen(open => !open)}
        activeFilterCount={(appliedSearch ? 1 : 0) + Object.values(appliedColumnFilters).filter(v => v.trim()).length}
        onApply={handleApplyFilters}
        onClear={handleClearFilters}
        exportAction={<ExcelExportButton onClick={exportTecnicos} disabled={loading} locked={!features.exportacao} onLocked={() => showToast('Exportação de dados é do plano avançado. O gerente pode fazer upgrade em Meu perfil > Plano da empresa.', 'error')} />}
        action={
          <button type="button" onClick={openNovo} className="btn-dorfic flex w-full items-center justify-center gap-2 px-4 py-2 text-xs sm:w-auto">
            <i className="fa-solid fa-user-plus" aria-hidden="true"></i> Novo Técnico
          </button>
        }

        search={(
          <label className="min-w-0">
            <span className="sr-only">Buscar técnico</span>
            <span className="relative block">
              <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"></i>
              <input
                type="search"
                placeholder="Buscar técnico por nome, login, cargo ou contato"
                aria-label="Buscar técnico por nome, login, cargo ou contato"
                value={searchTerm}
                onChange={event => setSearchTerm(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); setAppliedSearch(searchTerm.trim()); } }}
                className="input-dorfic table-filter-search table-filter-search--clearable w-full py-2 text-sm"
              />
              <SearchClearButton visible={Boolean(searchTerm)} onClear={handleClearSearch} label="Limpar busca de equipe" />
            </span>
          </label>
        )}
      >
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Nome</span>
          <input
            type="text"
            placeholder="Nome"
            value={columnFilters.nome}
            onChange={e => setColumnFilters(f => ({ ...f, nome: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Login</span>
          <input
            type="text"
            placeholder="Login"
            value={columnFilters.login}
            onChange={e => setColumnFilters(f => ({ ...f, login: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Cargo</span>
          <input
            type="text"
            placeholder="Cargo"
            value={columnFilters.cargo}
            onChange={e => setColumnFilters(f => ({ ...f, cargo: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Contato</span>
          <input
            type="text"
            placeholder="Telefone ou e-mail"
            value={columnFilters.contato}
            onChange={e => setColumnFilters(f => ({ ...f, contato: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
      </TableFilterPanel>

      <div className="tab-card">
        {loadError && (
          <div role="alert" className="feedback-banner feedback-error mx-4 mt-4">
            <i className="fa-solid fa-circle-xmark mr-2" />
            <span className="flex-1">{loadError}</span>
            <button type="button" onClick={loadTecnicos} className="btn-dorfic-secondary min-h-11 shrink-0 px-3 py-1.5 text-xs ml-2">
              Tentar novamente
            </button>
          </div>
        )}
        <div className="tab-table-wrap">
        <table className="tab-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nome</th>
              <th>Login</th>
              <th>Cargo</th>
              <th>Salário Fixo</th>
              <th className="text-center">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr className="tab-table-state"><td colSpan="6">Carregando técnicos…</td></tr>
            ) : loadError ? (
              <tr className="tab-table-state"><td colSpan="6">Não foi possível carregar os técnicos.</td></tr>
            ) : tecnicosFiltrados.length === 0 ? (
              <tr className="tab-table-state">
                <td colSpan="6">
                  <div className="table-state-inner">
                  <span className="table-state-message">
                    {hasActiveFilters ? 'Nenhum técnico corresponde à busca e aos filtros aplicados.' : 'Nenhum técnico cadastrado.'}
                  </span>
                  {hasActiveFilters && (
                    <button type="button" onClick={handleClearFilters} className="table-state-action">Limpar busca e filtros</button>
                  )}
                  </div>
                </td>
              </tr>
            ) : (
              tecnicosFiltrados.map(t => (
                <tr key={t.id_tecnico}>
                  <td className="td-id">{t.id_tecnico}</td>
                  <td className="td-name">{t.nome}</td>
                  <td className="font-mono text-xs text-[var(--accent-text)]">{t.login}</td>
                  <td>{t.cargo}</td>
                  <td className="sensitive-value">R$ {formatMoney(t.salario_fixo)}</td>
                  <td className="td-actions">
                    <button onClick={() => openEdicao(t)} className="btn-row-action" title="Editar">
                      <i className="fa-solid fa-pen"></i>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-box w-full max-w-lg">
            <div className="modal-header">
              <h3 className="modal-title">
                <i className={`fa-solid ${selectedTec ? 'fa-user-pen' : 'fa-user-plus'}`}></i>
                {selectedTec ? 'Editar Técnico' : 'Cadastrar Técnico'}
              </h3>
              <button onClick={() => setShowModal(false)} className="modal-close" aria-label="Fechar">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="modal-body">
              <form id="form-tecnico" onSubmit={handleSave} className="form-grid text-xs">
                <div className="form-field">
                  <label className="form-label form-label-required">Nome Completo</label>
                  <input type="text" className="input-dorfic w-full" required autoComplete="name"
                    placeholder="Digite o nome completo" value={form.nome}
                    onChange={e => setForm({ ...form, nome: e.target.value })} />
                </div>
                <div className="form-field">
                  <label className="form-label form-label-required">Login</label>
                  <input type="text" className="input-dorfic w-full" required autoComplete="username"
                    placeholder="Digite o login" value={form.login}
                    onChange={e => setForm({ ...form, login: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="tecnico-email" className="form-label form-label-required">E-mail</label>
                  <input id="tecnico-email" type="text" inputMode="email" className="input-dorfic w-full"
                    required autoComplete="email" value={form.email}
                    aria-invalid={Boolean(formErrors.email)}
                    aria-describedby={formErrors.email ? 'tec-email-error' : undefined}
                    onInput={e => updateFormField('email', e.currentTarget.value)} />
                  {formErrors.email && <p className="field-error" id="tec-email-error">{formErrors.email}</p>}
                </div>
                <div className="form-field">
                  <label htmlFor="tecnico-telefone" className="form-label">Telefone</label>
                  <input id="tecnico-telefone" type="text" className="input-dorfic w-full"
                    autoComplete="tel" placeholder="(00) 00000-0000" value={form.telefone}
                    aria-invalid={Boolean(formErrors.telefone)}
                    aria-describedby={formErrors.telefone ? 'tec-tel-error' : undefined}
                    onInput={e => updateFormField('telefone', e.currentTarget.value)} />
                  {formErrors.telefone && <p className="field-error" id="tec-tel-error">{formErrors.telefone}</p>}
                </div>
                <div className="form-grid-2">
                  <div className="form-field">
                    <label className="form-label">Cargo</label>
                    <input type="text" className="input-dorfic w-full" value={form.cargo}
                      onChange={e => setForm({ ...form, cargo: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label htmlFor="tecnico-salario" className="form-label">Salário Fixo (R$)</label>
                    <input id="tecnico-salario" type="text" inputMode="decimal" className="input-dorfic w-full"
                      value={form.salario_fixo} aria-label="Salário fixo em reais"
                      onInput={e => updateFormField('salario_fixo', e.currentTarget.value)} />
                  </div>
                </div>
                <div className="form-field">
                  <label className="form-label">
                    Senha {selectedTec ? '(deixe em branco para manter)' : <span className="text-red-500">*</span>}
                  </label>
                  <input type="password" className="input-dorfic w-full" required={!selectedTec}
                    autoComplete="new-password" minLength={8}
                    placeholder={selectedTec ? 'Deixe em branco para manter' : 'Mínimo de 8 caracteres'}
                    value={form.senha} onChange={e => setForm({ ...form, senha: e.target.value })} />
                </div>
              </form>
            </div>
            <div className="modal-footer">
              {selectedTec
                ? <button type="button" onClick={handleDelete} className="btn-danger"><i className="fa-solid fa-user-slash"></i> Inativar</button>
                : <div />}
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-dorfic-secondary px-6 py-2">Cancelar</button>
                <button type="submit" form="form-tecnico" className="btn-dorfic px-8 py-2">Salvar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
