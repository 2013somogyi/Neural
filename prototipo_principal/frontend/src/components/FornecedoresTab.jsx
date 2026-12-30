import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { ExcelExportButton } from './ExcelExportButton';
import { TableFilterPanel, SearchClearButton } from './TableFilterPanel';
import { exportToExcel } from '../utils/exportExcel';
import { matchesSearch } from '../utils/search';
import { useAuth } from '../context/AuthContext';
import { isValidCNPJ, isValidBrazilianPhone, isValidEmail, maskBrazilianDocument, maskBrazilianPhone } from '../utils/validation';

export function FornecedoresTab({ showToast }) {
  const { user, features } = useAuth();
  const canDelete = ['Gerente', 'Master'].includes(user?.perfil);
  const [fornecedores, setFornecedores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [columnFilters, setColumnFilters] = useState({ nome: '', cnpj: '', produtos: '', contato: '' });
  const [appliedColumnFilters, setAppliedColumnFilters] = useState({ nome: '', cnpj: '', produtos: '', contato: '' });
  const [showModal, setShowModal] = useState(false);
  const [selectedForn, setSelectedForn] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  const [form, setForm] = useState({
    nome_juridico: '',
    cnpj: '',
    produtos: '',
    telefone: '',
    email: ''
  });

  const loadFornecedores = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const data = await apiRequest('/fornecedores');
      setFornecedores(data);
    } catch (err) {
      setLoadError(err.message || 'Não foi possível carregar os fornecedores.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFornecedores();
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
    setColumnFilters({ nome: '', cnpj: '', produtos: '', contato: '' });
    setAppliedColumnFilters({ nome: '', cnpj: '', produtos: '', contato: '' });
    setFiltersOpen(false);
  };

  const hasActiveFilters = Boolean(appliedSearch)
    || Object.values(appliedColumnFilters).some(v => v.trim());
  const fornecedoresFiltrados = fornecedores.filter(fornecedor => matchesSearch([
    fornecedor.id_fornecedor,
    fornecedor.nome_juridico,
    fornecedor.cnpj,
    fornecedor.produtos,
    fornecedor.telefone,
    fornecedor.email
  ], appliedSearch)
    && matchesSearch([fornecedor.nome_juridico], appliedColumnFilters.nome)
    && matchesSearch([fornecedor.cnpj], appliedColumnFilters.cnpj)
    && matchesSearch([fornecedor.produtos], appliedColumnFilters.produtos)
    && matchesSearch([fornecedor.telefone, fornecedor.email], appliedColumnFilters.contato));

  const exportFornecedores = () => {
    try {
      exportToExcel({
        fileName: `fornecedores-${new Date().toISOString().slice(0, 10)}.xlsx`,
        sheetName: 'Fornecedores',
        headers: ['ID', 'Nome Jurídico', 'CNPJ', 'Produtos Fornecidos', 'Telefone', 'E-mail'],
        rows: fornecedoresFiltrados.map(fornecedor => [
          fornecedor.id_fornecedor,
          fornecedor.nome_juridico,
          fornecedor.cnpj,
          fornecedor.produtos,
          fornecedor.telefone,
          fornecedor.email
        ])
      });
      showToast('Tabela de fornecedores exportada para Excel.');
    } catch (err) {
      showToast(`Erro ao exportar fornecedores: ${err.message}`, 'error');
    }
  };

  const openNovo = () => {
    setSelectedForn(null);
    setFormErrors({});
    setForm({
      nome_juridico: '',
      cnpj: '',
      produtos: '',
      telefone: '',
      email: ''
    });
    setShowModal(true);
  };

  const openEdicao = (f) => {
    setSelectedForn(f);
    setFormErrors({});
    setForm({ ...f, cnpj: maskBrazilianDocument(f.cnpj || ''), telefone: maskBrazilianPhone(f.telefone || '') });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!isValidCNPJ(form.cnpj)) errors.cnpj = 'Informe um CNPJ válido.';
    if (form.telefone && !isValidBrazilianPhone(form.telefone)) errors.telefone = 'Informe um telefone com DDD válido.';
    if (form.email && !isValidEmail(form.email)) errors.email = 'Informe um e-mail válido.';
    setFormErrors(errors);
    if (Object.keys(errors).length) return;
    try {
      const payload = {
        nome_juridico: form.nome_juridico,
        cnpj: form.cnpj,
        produtos: form.produtos,
        telefone: form.telefone,
        email: form.email
      };

      if (selectedForn) {
        await apiRequest(`/fornecedores/${selectedForn.id_fornecedor}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showToast('Fornecedor atualizado com sucesso!');
      } else {
        await apiRequest('/fornecedores', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showToast('Fornecedor cadastrado com sucesso!');
      }
      setShowModal(false);
      loadFornecedores();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updateFormField = (field, value) => {
    const maskedValue = field === 'cnpj'
      ? maskBrazilianDocument(value)
      : field === 'telefone'
        ? maskBrazilianPhone(value)
        : value;
    setForm(prev => ({ ...prev, [field]: maskedValue }));
    if (formErrors[field]) setFormErrors(prev => ({ ...prev, [field]: '' }));
  };

  const handleDelete = async () => {
    if (!window.confirm('Certeza que deseja remover este fornecedor?')) return;
    try {
      await apiRequest(`/fornecedores/${selectedForn.id_fornecedor}`, { method: 'DELETE' });
      showToast('Fornecedor removido.');
      setShowModal(false);
      loadFornecedores();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <TableFilterPanel
        id="fornecedores-filters-panel"
        title="Fornecedores"
        open={filtersOpen}
        onToggle={() => setFiltersOpen(open => !open)}
        activeFilterCount={(appliedSearch ? 1 : 0) + Object.values(appliedColumnFilters).filter(v => v.trim()).length}
        onApply={handleApplyFilters}
        onClear={handleClearFilters}
        exportAction={<ExcelExportButton onClick={exportFornecedores} disabled={loading} locked={!features.exportacao} onLocked={() => showToast('Exportação de dados é do plano avançado. O gerente pode fazer upgrade em Meu perfil > Plano da empresa.', 'error')} />}
        action={
          <button type="button" onClick={openNovo} className="btn-dorfic flex w-full items-center justify-center gap-2 px-4 py-2 text-xs sm:w-auto">
            <i className="fa-solid fa-truck-ramp-box" aria-hidden="true"></i> Novo Fornecedor
          </button>
        }

        search={(
          <label className="min-w-0">
            <span className="sr-only">Buscar fornecedor</span>
            <span className="relative block">
              <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"></i>
              <input
                type="search"
                placeholder="Buscar fornecedor por nome, CNPJ, produto ou contato"
                aria-label="Buscar fornecedor por nome, CNPJ, produto ou contato"
                value={searchTerm}
                onChange={event => setSearchTerm(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); setAppliedSearch(searchTerm.trim()); } }}
                className="input-dorfic table-filter-search table-filter-search--clearable w-full py-2 text-sm"
              />
              <SearchClearButton visible={Boolean(searchTerm)} onClear={handleClearSearch} label="Limpar busca de fornecedores" />
            </span>
          </label>
        )}
      >
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Nome jurídico</span>
          <input
            type="text"
            placeholder="Nome jurídico"
            value={columnFilters.nome}
            onChange={e => setColumnFilters(f => ({ ...f, nome: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">CNPJ</span>
          <input
            type="text"
            placeholder="CNPJ"
            value={columnFilters.cnpj}
            onChange={e => setColumnFilters(f => ({ ...f, cnpj: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Produtos fornecidos</span>
          <input
            type="text"
            placeholder="Produto"
            value={columnFilters.produtos}
            onChange={e => setColumnFilters(f => ({ ...f, produtos: e.target.value }))}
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
        <div className="tab-table-wrap">
          <table className="tab-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Nome Jurídico</th>
                <th>CNPJ</th>
                <th>Produtos Fornecidos</th>
                <th>Contato</th>
                <th className="text-center">Ações</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr className="tab-table-state"><td colSpan="6">Carregando fornecedores…</td></tr>
              ) : loadError ? (
                <tr className="tab-table-state">
                  <td colSpan="6">
                    <div className="table-state-inner">
                    <span className="table-state-message text-red-600">{loadError}</span>
                    <button type="button" onClick={loadFornecedores} className="table-state-action">Tentar novamente</button>
                    </div>
                  </td>
                </tr>
              ) : fornecedoresFiltrados.length === 0 ? (
                <tr className="tab-table-state">
                  <td colSpan="6">
                    <div className="table-state-inner">
                    <span className="table-state-message">
                      {hasActiveFilters ? 'Nenhum fornecedor corresponde à busca e aos filtros aplicados.' : 'Nenhum fornecedor cadastrado.'}
                    </span>
                    {hasActiveFilters && (
                      <button type="button" onClick={handleClearFilters} className="table-state-action">Limpar busca e filtros</button>
                    )}
                    </div>
                  </td>
                </tr>
              ) : (
                fornecedoresFiltrados.map(f => (
                  <tr key={f.id_fornecedor}>
                    <td className="td-id">{f.id_fornecedor}</td>
                    <td className="td-name">{f.nome_juridico}</td>
                    <td>{f.cnpj}</td>
                    <td className="max-w-[150px] truncate text-xs">{f.produtos}</td>
                    <td>{f.telefone}</td>
                    <td className="td-actions">
                      <button onClick={() => openEdicao(f)} className="btn-row-action" title="Editar">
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
                <i className={`fa-solid ${selectedForn ? 'fa-pen' : 'fa-truck-ramp-box'}`}></i>
                {selectedForn ? 'Editar Fornecedor' : 'Cadastrar Fornecedor'}
              </h3>
              <button onClick={() => setShowModal(false)} className="modal-close" aria-label="Fechar">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="modal-body">
              <form id="form-fornecedor" onSubmit={handleSave} className="form-grid text-xs">
                <div className="form-field">
                  <label className="form-label form-label-required">Nome Jurídico</label>
                  <input type="text" className="input-dorfic w-full" required autoComplete="organization"
                    placeholder="Digite o nome jurídico" value={form.nome_juridico}
                    onChange={e => setForm({ ...form, nome_juridico: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="fornecedor-cnpj" className="form-label form-label-required">CNPJ</label>
                  <input id="fornecedor-cnpj" type="text" className="input-dorfic w-full" required
                    placeholder="Digite o CNPJ" value={form.cnpj}
                    aria-invalid={Boolean(formErrors.cnpj)}
                    aria-describedby={formErrors.cnpj ? 'forn-cnpj-error' : undefined}
                    onInput={e => updateFormField('cnpj', e.currentTarget.value)} />
                  {formErrors.cnpj && <p className="field-error" id="forn-cnpj-error">{formErrors.cnpj}</p>}
                </div>
                <div className="form-field">
                  <label className="form-label">Produtos Fornecidos</label>
                  <input type="text" className="input-dorfic w-full" placeholder="Ex.: Telas, baterias…"
                    value={form.produtos} onChange={e => setForm({ ...form, produtos: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="form-field">
                    <label htmlFor="fornecedor-telefone" className="form-label">Telefone</label>
                    <input id="fornecedor-telefone" type="text" className="input-dorfic w-full"
                      value={form.telefone} placeholder="(00) 00000-0000"
                      aria-invalid={Boolean(formErrors.telefone)}
                      aria-describedby={formErrors.telefone ? 'forn-tel-error' : undefined}
                      onInput={e => updateFormField('telefone', e.currentTarget.value)} />
                    {formErrors.telefone && <p className="field-error" id="forn-tel-error">{formErrors.telefone}</p>}
                  </div>
                  <div className="form-field">
                    <label htmlFor="fornecedor-email" className="form-label">E-mail</label>
                    <input id="fornecedor-email" type="text" inputMode="email" className="input-dorfic w-full"
                      autoComplete="email" placeholder="E-mail (opcional)" value={form.email}
                      aria-invalid={Boolean(formErrors.email)}
                      aria-describedby={formErrors.email ? 'forn-email-error' : undefined}
                      onInput={e => updateFormField('email', e.currentTarget.value)} />
                    {formErrors.email && <p className="field-error" id="forn-email-error">{formErrors.email}</p>}
                  </div>
                </div>
              </form>
            </div>
            <div className="modal-footer">
              {selectedForn && canDelete
                ? <button type="button" onClick={handleDelete} className="btn-danger"><i className="fa-solid fa-trash"></i> Excluir</button>
                : <div />}
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-dorfic-secondary px-6 py-2">Cancelar</button>
                <button type="submit" form="form-fornecedor" className="btn-dorfic px-8 py-2">Salvar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
