import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { ExcelExportButton } from './ExcelExportButton';
import { TableFilterPanel, SearchClearButton } from './TableFilterPanel';
import { matchesSearch } from '../utils/search';
import { exportToExcel } from '../utils/exportExcel';
import { formatMoney } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { useVisibleRows } from '../hooks/useVisibleRows';
import { isValidBrazilianDocument, isValidBrazilianPhone, isValidEmail, maskBrazilianDocument, maskBrazilianPhone } from '../utils/validation';
import { parseClientesCsv } from '../utils/importClientesCsv';

const clientFields = [
  'nome_completo', 'cpf_cnpj', 'rg', 'telefone', 'email', 'logradouro',
  'numero', 'complemento', 'bairro', 'cidade', 'uf', 'cep', 'ponto_referencia', 'detalhes_geral'
];

export function ClientesTab({ showToast }) {
  const { user, features } = useAuth();
  const canEdit = ['Gerente', 'Tecnico', 'Master'].includes(user?.perfil);
  const canDelete = ['Gerente', 'Master'].includes(user?.perfil);
  const [clientes, setClientes] = useState([]);
  const [busca, setBusca] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const [columnFilters, setColumnFilters] = useState({ nome: '', documento: '', telefone: '', email: '' });
  const [appliedColumnFilters, setAppliedColumnFilters] = useState({ nome: '', documento: '', telefone: '', email: '' });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Modal states
  const [showNovoModal, setShowNovoModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showHistModal, setShowHistModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [selectedCliente, setSelectedCliente] = useState(null);
  const [clienteHistData, setClienteHistData] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  const [clienteForm, setClienteForm] = useState({
    nome_completo: '',
    cpf_cnpj: '',
    rg: '',
    telefone: '',
    email: '',
    logradouro: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    uf: '',
    cep: '',
    ponto_referencia: '',
    detalhes_geral: ''
  });

  const loadClientes = async (term = '') => {
    try {
      setLoading(true);
      setLoadError('');
      let url = '/clientes';
      if (term) {
        url += `?busca=${encodeURIComponent(term)}`;
      }
      const data = await apiRequest(url);
      setClientes(data);
    } catch (err) {
      setLoadError(err.message || 'Não foi possível carregar os clientes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClientes();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    setAppliedColumnFilters(Object.fromEntries(Object.entries(columnFilters).map(([k, v]) => [k, v.trim()])));
    setBuscaAplicada(busca.trim());
    loadClientes(busca);
    setFiltersOpen(false);
  };

  const handleClearBusca = () => {
    setBusca('');
    setBuscaAplicada('');
    loadClientes('');
  };

  const resetSearch = () => {
    setColumnFilters({ nome: '', documento: '', telefone: '', email: '' });
    setAppliedColumnFilters({ nome: '', documento: '', telefone: '', email: '' });
    setBusca('');
    setBuscaAplicada('');
    loadClientes('');
    setFiltersOpen(false);
  };

  // Importação de dados é do plano avançado; o backend recusa o Básico
  // mesmo se chamarem a rota direto.
  const [importando, setImportando] = useState(false);
  const importarClientes = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!features.importacao) {
      showToast('Importação de dados é do plano avançado. O gerente pode fazer upgrade em Meu perfil > Plano da empresa.', 'error');
      return;
    }
    try {
      setImportando(true);
      const clientes = parseClientesCsv(await file.text());
      const result = await apiRequest('/clientes/importar', {
        method: 'POST',
        body: JSON.stringify({ clientes })
      });
      showToast(result.message || 'Clientes importados.');
      loadClientes(buscaAplicada);
    } catch (err) {
      showToast(err.message || 'Não foi possível importar os clientes.', 'error');
    } finally {
      setImportando(false);
    }
  };

  const exportClientes = () => {
    try {
      exportToExcel({
        fileName: `clientes-${new Date().toISOString().slice(0, 10)}.xlsx`,
        sheetName: 'Clientes',
        headers: [
          'Código', 'Nome completo', 'CPF/CNPJ', 'RG', 'Telefone', 'E-mail',
          'CEP', 'Logradouro', 'Número', 'Complemento', 'Bairro', 'Cidade',
          'UF', 'Ponto de referência', 'Detalhes gerais'
        ],
        rows: clientesFiltrados.map(cliente => [
          cliente.codigo,
          cliente.nome_completo,
          cliente.cpf_cnpj,
          cliente.rg,
          cliente.telefone,
          cliente.email,
          cliente.cep,
          cliente.logradouro,
          cliente.numero,
          cliente.complemento,
          cliente.bairro,
          cliente.cidade,
          cliente.uf,
          cliente.ponto_referencia,
          cliente.detalhes_geral
        ])
      });
      showToast('Tabela de clientes exportada para Excel.');
    } catch (err) {
      showToast(`Erro ao exportar clientes: ${err.message}`, 'error');
    }
  };

  const handleSaveNovo = async (e) => {
    e.preventDefault();
    if (!validateCliente()) return;
    try {
      await apiRequest('/clientes', {
        method: 'POST',
        body: JSON.stringify(clienteForm)
      });
      showToast('Cliente cadastrado com sucesso!');
      setShowNovoModal(false);
      resetNovoForm();
      loadClientes(buscaAplicada);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const resetNovoForm = () => {
    setFormErrors({});
    setClienteForm({
      nome_completo: '',
      cpf_cnpj: '',
      rg: '',
      telefone: '',
      email: '',
      logradouro: '',
      numero: '',
      complemento: '',
      bairro: '',
      cidade: '',
      uf: '',
      cep: '',
      ponto_referencia: '',
      detalhes_geral: ''
    });
  };

  const openEdicao = (c) => {
    setSelectedCliente(c);
    setFormErrors({});
    setClienteForm({
      ...c,
      cpf_cnpj: maskBrazilianDocument(c.cpf_cnpj || ''),
      telefone: maskBrazilianPhone(c.telefone || '')
    });
    setShowEditModal(true);
  };

  const handleSaveEdicao = async (e) => {
    e.preventDefault();
    if (!validateCliente()) return;
    try {
      await apiRequest(`/clientes/${selectedCliente.id_cliente}`, {
        method: 'PUT',
        body: JSON.stringify(Object.fromEntries(
          clientFields.map(field => [field, clienteForm[field] || ''])
        ))
      });
      showToast('Cliente atualizado com sucesso!');
      setShowEditModal(false);
      loadClientes(buscaAplicada);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const validateCliente = () => {
    const errors = {};
    if (!isValidBrazilianDocument(clienteForm.cpf_cnpj)) errors.cpf_cnpj = 'Informe um CPF ou CNPJ válido.';
    if (!isValidBrazilianPhone(clienteForm.telefone)) errors.telefone = 'Informe um telefone com DDD válido.';
    if (clienteForm.email && !isValidEmail(clienteForm.email)) errors.email = 'Informe um e-mail válido.';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const updateClientField = (field, value) => {
    const maskedValue = field === 'cpf_cnpj'
      ? maskBrazilianDocument(value)
      : field === 'telefone'
        ? maskBrazilianPhone(value)
        : value;
    setClienteForm(prev => ({ ...prev, [field]: maskedValue }));
    if (formErrors[field]) setFormErrors(prev => ({ ...prev, [field]: '' }));
  };

  const hasActiveFilters = Boolean(buscaAplicada)
    || Object.values(appliedColumnFilters).some(v => v.trim());
  const clientesFiltrados = clientes.filter(c =>
    matchesSearch([c.nome_completo], appliedColumnFilters.nome) &&
    matchesSearch([c.cpf_cnpj], appliedColumnFilters.documento) &&
    matchesSearch([c.telefone], appliedColumnFilters.telefone) &&
    matchesSearch([c.email], appliedColumnFilters.email));
  const clienteRows = useVisibleRows(clientesFiltrados);
  const openHistorico = async (c) => {
    try {
      const data = await apiRequest(`/clientes/${c.id_cliente}`);
      setClienteHistData(data);
      setShowHistModal(true);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleConfirmDelete = () => {
    setShowEditModal(false);
    setShowDeleteModal(true);
  };

  const handleExecuteDelete = async () => {
    try {
      await apiRequest(`/clientes/${selectedCliente.id_cliente}`, {
        method: 'DELETE'
      });
      showToast('Cliente inativado com sucesso!');
      setShowDeleteModal(false);
      loadClientes(buscaAplicada);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <TableFilterPanel
        id="clientes-filters-panel"
        title="Clientes"
        open={filtersOpen}
        onToggle={() => setFiltersOpen(open => !open)}
        activeFilterCount={(buscaAplicada ? 1 : 0) + Object.values(appliedColumnFilters).filter(v => v.trim()).length}
        onApply={handleSearch}
        onClear={resetSearch}
        exportAction={<ExcelExportButton onClick={exportClientes} disabled={loading} locked={!features.exportacao} onLocked={() => showToast('Exportação de dados é do plano avançado. O gerente pode fazer upgrade em Meu perfil > Plano da empresa.', 'error')} />}
        action={canEdit && (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            {canDelete && (
              <label
                className="btn-dorfic-secondary flex min-h-11 cursor-pointer items-center justify-center gap-2 px-4 py-2 text-xs"
                title={features.importacao
                  ? 'Importar clientes de um arquivo CSV (nome;cpf_cnpj;telefone;email)'
                  : 'Importação de dados — recurso do plano avançado'}
              >
                <i className={`fa-solid ${features.importacao ? 'fa-file-import' : 'fa-lock'}`} aria-hidden="true"></i>
                {importando ? 'Importando…' : 'Importar CSV'}
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  disabled={importando}
                  onChange={importarClientes}
                />
              </label>
            )}
            <button
              type="button"
              onClick={() => { resetNovoForm(); setShowNovoModal(true); }}
              className="btn-dorfic flex w-full items-center justify-center gap-2 px-4 py-2 text-xs sm:w-auto"
            >
              <i className="fa-solid fa-plus" aria-hidden="true"></i> Novo Cliente
            </button>
          </div>
        )}
        search={(
          <label className="min-w-0">
            <span className="sr-only">Buscar</span>
            <span className="relative block">
              <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"></i>
              <input
                type="search"
                placeholder="Buscar por nome, código ou telefone"
                aria-label="Buscar cliente por nome, código ou telefone"
                value={busca}
                onChange={e => setBusca(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); setBuscaAplicada(busca.trim()); loadClientes(busca); } }}
                className="input-dorfic table-filter-search table-filter-search--clearable w-full py-2 text-sm"
              />
              <SearchClearButton visible={Boolean(busca)} onClear={handleClearBusca} label="Limpar busca de clientes" />
            </span>
          </label>
        )}
      >
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Nome</span>
          <input
            type="text"
            placeholder="Nome do cliente"
            value={columnFilters.nome}
            onChange={e => setColumnFilters(f => ({ ...f, nome: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">CPF/CNPJ</span>
          <input
            type="text"
            placeholder="CPF ou CNPJ"
            value={columnFilters.documento}
            onChange={e => setColumnFilters(f => ({ ...f, documento: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Telefone</span>
          <input
            type="text"
            placeholder="Telefone"
            value={columnFilters.telefone}
            onChange={e => setColumnFilters(f => ({ ...f, telefone: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">E-mail</span>
          <input
            type="text"
            placeholder="E-mail"
            value={columnFilters.email}
            onChange={e => setColumnFilters(f => ({ ...f, email: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
      </TableFilterPanel>

      {/* Table */}
      <div className="tab-card">
        <div className="tab-table-wrap">
          <table className="tab-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Nome / Nome Completo</th>
                <th>CPF/CNPJ</th>
                <th>Telefone</th>
                <th>E-mail</th>
                <th className="text-center">Ações</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr className="tab-table-state"><td colSpan="6">Carregando clientes…</td></tr>
              ) : loadError ? (
                <tr className="tab-table-state">
                  <td colSpan="6">
                    <div className="table-state-inner">
                    <span className="table-state-message text-red-600">{loadError}</span>
                    <button type="button" onClick={() => loadClientes(buscaAplicada)} className="table-state-action">
                      Tentar novamente
                    </button>
                    </div>
                  </td>
                </tr>
              ) : clientesFiltrados.length === 0 ? (
                <tr className="tab-table-state">
                  <td colSpan="6">
                    <div className="table-state-inner">
                    <span className="table-state-message">
                      {hasActiveFilters ? 'Nenhum cliente corresponde à busca e aos filtros aplicados.' : 'Nenhum cliente cadastrado.'}
                    </span>
                    {hasActiveFilters ? (
                      <button type="button" onClick={resetSearch} className="table-state-action">
                        Limpar busca e filtros
                      </button>
                    ) : canEdit && (
                      <button type="button" onClick={() => setShowNovoModal(true)} className="table-state-action">
                        Cadastrar primeiro cliente
                      </button>
                    )}
                    </div>
                  </td>
                </tr>
              ) : (
                clienteRows.visible.map(c => (
                  <tr key={c.id_cliente}>
                    <td className="td-id">{c.codigo}</td>
                    <td className="td-name">{c.nome_completo}</td>
                    <td>{c.cpf_cnpj}</td>
                    <td>{c.telefone}</td>
                    <td>{c.email}</td>
                    <td className="td-actions">
                      <button onClick={() => openHistorico(c)} className="btn-row-action btn-row-action-blue" title="Histórico">
                        <i className="fa-solid fa-clock-rotate-left"></i>
                      </button>
                      {canEdit && (
                        <button onClick={() => openEdicao(c)} className="btn-row-action" title="Editar">
                          <i className="fa-solid fa-pen"></i>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom stats bar */}
      <div className="tab-stats-bar">
        <span>CLIENTES: {String(clientes.length).padStart(3, '0')}</span>
      </div>

      {clienteRows.hasMore && (
        <button type="button" onClick={clienteRows.showMore} className="btn-dorfic-secondary w-full px-4 py-2 text-sm">
          Mostrar mais ({clienteRows.remaining} restantes)
        </button>
      )}

      {/* MODAL NOVO CLIENTE */}
      {showNovoModal && (
        <div className="modal-overlay">
          <div className="modal-box w-full max-w-3xl">
            <div className="modal-header">
              <h3 className="modal-title">
                <i className="fa-solid fa-user-plus"></i> Adicionar Novo Cliente
              </h3>
              <button onClick={() => setShowNovoModal(false)} className="modal-close" aria-label="Fechar">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="modal-body">
            <form onSubmit={handleSaveNovo} className="form-grid-2 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nome Completo:*</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  required
                  placeholder="Digite o nome completo"
                  autoComplete="name"
                  value={clienteForm.nome_completo}
                  onChange={e => setClienteForm({ ...clienteForm, nome_completo: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="cliente-cpf-cnpj" className="block font-bold text-slate-700 mb-1">CPF/CNPJ:*</label>
                <input
                  id="cliente-cpf-cnpj"
                  type="text"
                  className="input-dorfic w-full"
                  required
                  placeholder="Digite CPF ou CNPJ"
                  autoComplete="off"
                  value={clienteForm.cpf_cnpj}
                  aria-invalid={Boolean(formErrors.cpf_cnpj)}
                  aria-describedby={formErrors.cpf_cnpj ? 'cliente-cpf-cnpj-error' : undefined}
                  onInput={e => updateClientField('cpf_cnpj', e.currentTarget.value)}
                />
                {formErrors.cpf_cnpj && <p className="field-error" id="cliente-cpf-cnpj-error">{formErrors.cpf_cnpj}</p>}
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">RG:</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  placeholder="Digite o RG (opcional)"
                  value={clienteForm.rg}
                  onChange={e => setClienteForm({ ...clienteForm, rg: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="cliente-telefone" className="block font-bold text-slate-700 mb-1">Telefone:*</label>
                <input
                  id="cliente-telefone"
                  type="text"
                  className="input-dorfic w-full"
                  required
                  placeholder="(00) 00000-0000"
                  autoComplete="tel"
                  value={clienteForm.telefone}
                  aria-invalid={Boolean(formErrors.telefone)}
                  aria-describedby={formErrors.telefone ? 'cliente-telefone-error' : undefined}
                  onInput={e => updateClientField('telefone', e.currentTarget.value)}
                />
                {formErrors.telefone && <p className="field-error" id="cliente-telefone-error">{formErrors.telefone}</p>}
              </div>
              <div>
                <label htmlFor="cliente-email" className="block font-bold text-slate-700 mb-1">E-mail:</label>
                <input
                  id="cliente-email"
                  type="text"
                  inputMode="email"
                  className="input-dorfic w-full"
                  placeholder="Digite o e-mail (opcional)"
                  autoComplete="email"
                  value={clienteForm.email}
                  aria-invalid={Boolean(formErrors.email)}
                  aria-describedby={formErrors.email ? 'cliente-email-error' : undefined}
                  onInput={e => updateClientField('email', e.currentTarget.value)}
                />
                {formErrors.email && <p className="field-error" id="cliente-email-error">{formErrors.email}</p>}
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Logradouro:</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  placeholder="Digite o logradouro"
                  autoComplete="address-line1"
                  value={clienteForm.logradouro}
                  onChange={e => setClienteForm({ ...clienteForm, logradouro: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Número:</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  placeholder="Número"
                  value={clienteForm.numero}
                  onChange={e => setClienteForm({ ...clienteForm, numero: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Complemento:</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  placeholder="Complemento (opcional)"
                  value={clienteForm.complemento}
                  onChange={e => setClienteForm({ ...clienteForm, complemento: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Bairro:</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  placeholder="Digite o bairro"
                  value={clienteForm.bairro}
                  onChange={e => setClienteForm({ ...clienteForm, bairro: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cidade:</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  placeholder="Digite a cidade"
                  value={clienteForm.cidade}
                  onChange={e => setClienteForm({ ...clienteForm, cidade: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Estado (UF):</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  placeholder="UF"
                  value={clienteForm.uf}
                  onChange={e => setClienteForm({ ...clienteForm, uf: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">CEP:</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  placeholder="00000-000"
                  value={clienteForm.cep}
                  onChange={e => setClienteForm({ ...clienteForm, cep: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Ponto de Referência:</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  placeholder="Ponto de referência (opcional)"
                  value={clienteForm.ponto_referencia}
                  onChange={e => setClienteForm({ ...clienteForm, ponto_referencia: e.target.value })}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Detalhes gerais:</label>
                <textarea className="input-dorfic w-full h-16"
                  value={clienteForm.detalhes_geral || ''}
                  onChange={e => setClienteForm({ ...clienteForm, detalhes_geral: e.target.value })} />
              </div>
              <div className="md:col-span-2 pt-4 flex justify-end gap-3 border-t border-[var(--border-subtle)]">
                <button type="button" onClick={() => setShowNovoModal(false)} className="btn-dorfic-secondary px-6 py-2">
                  Cancelar
                </button>
                <button type="submit" className="btn-dorfic px-8 py-2">
                  Salvar
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDITAR CLIENTE */}
      {showEditModal && (
        <div className="modal-overlay">
          <div className="modal-box w-full max-w-3xl">
            <div className="modal-header">
              <h3 className="modal-title">
                <i className="fa-solid fa-user-pen"></i> Editar Cliente
              </h3>
              <button onClick={() => setShowEditModal(false)} className="modal-close" aria-label="Fechar">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="modal-body">
            <form onSubmit={handleSaveEdicao} className="form-grid-2 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Código:</label>
                <input type="text" className="input-dorfic w-full bg-slate-100" readOnly value={clienteForm.codigo || ''} />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nome Completo:*</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  required
                  value={clienteForm.nome_completo}
                  onChange={e => setClienteForm({ ...clienteForm, nome_completo: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="cliente-edit-cpf-cnpj" className="block font-bold text-slate-700 mb-1">CPF/CNPJ:*</label>
                <input
                  id="cliente-edit-cpf-cnpj"
                  type="text"
                  className="input-dorfic w-full"
                  required
                  value={clienteForm.cpf_cnpj}
                  aria-invalid={Boolean(formErrors.cpf_cnpj)}
                  aria-describedby={formErrors.cpf_cnpj ? 'cliente-edit-cpf-cnpj-error' : undefined}
                  onInput={e => updateClientField('cpf_cnpj', e.currentTarget.value)}
                />
                {formErrors.cpf_cnpj && <p className="field-error" id="cliente-edit-cpf-cnpj-error">{formErrors.cpf_cnpj}</p>}
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">RG:</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  value={clienteForm.rg || ''}
                  onChange={e => setClienteForm({ ...clienteForm, rg: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="cliente-edit-telefone" className="block font-bold text-slate-700 mb-1">Telefone:*</label>
                <input
                  id="cliente-edit-telefone"
                  type="text"
                  className="input-dorfic w-full"
                  required
                  value={clienteForm.telefone}
                  aria-invalid={Boolean(formErrors.telefone)}
                  aria-describedby={formErrors.telefone ? 'cliente-edit-telefone-error' : undefined}
                  onInput={e => updateClientField('telefone', e.currentTarget.value)}
                />
                {formErrors.telefone && <p className="field-error" id="cliente-edit-telefone-error">{formErrors.telefone}</p>}
              </div>
              <div>
                <label htmlFor="cliente-edit-email" className="block font-bold text-slate-700 mb-1">E-mail:</label>
                <input
                  id="cliente-edit-email"
                  type="text"
                  inputMode="email"
                  className="input-dorfic w-full"
                  value={clienteForm.email}
                  aria-invalid={Boolean(formErrors.email)}
                  aria-describedby={formErrors.email ? 'cliente-edit-email-error' : undefined}
                  onInput={e => updateClientField('email', e.currentTarget.value)}
                />
                {formErrors.email && <p className="field-error" id="cliente-edit-email-error">{formErrors.email}</p>}
              </div>

              {[
                ['logradouro', 'Logradouro'], ['numero', 'Número'],
                ['complemento', 'Complemento'], ['bairro', 'Bairro'],
                ['cidade', 'Cidade'], ['uf', 'UF'], ['cep', 'CEP'],
                ['ponto_referencia', 'Ponto de referência']
              ].map(([field, label]) => (
                <div key={field}>
                  <label className="block font-bold text-slate-700 mb-1">{label}:</label>
                  <input type="text" className="input-dorfic w-full"
                    value={clienteForm[field] || ''}
                    onChange={e => setClienteForm({ ...clienteForm, [field]: e.target.value })} />
                </div>
              ))}
              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Detalhes gerais:</label>
                <textarea className="input-dorfic w-full h-16"
                  value={clienteForm.detalhes_geral || ''}
                  onChange={e => setClienteForm({ ...clienteForm, detalhes_geral: e.target.value })} />
              </div>

              <div className="md:col-span-2 pt-4 flex justify-between gap-3 border-t border-[var(--border-subtle)]">
                {canDelete && (
                  <button type="button" onClick={handleConfirmDelete} className="btn-danger">
                    <i className="fa-solid fa-trash"></i> Deletar
                  </button>
                )}
                <div className="flex gap-2 ml-auto">
                  <button type="button" onClick={() => setShowEditModal(false)} className="btn-dorfic-secondary px-6 py-2">
                    Cancelar
                  </button>
                  <button type="submit" className="btn-dorfic px-8 py-2">
                    Salvar
                  </button>
                </div>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DELETAR CLIENTE */}
      {showDeleteModal && selectedCliente && (
        <div className="modal-overlay">
          <div className="modal-box w-full max-w-md">
            <div className="modal-body text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 text-xl">
                <i className="fa-solid fa-triangle-exclamation"></i>
              </div>
              <h3 className="modal-title justify-center mb-2 text-red-600">Deletar Cliente</h3>
              <p className="text-xs text-[var(--text-secondary)] mb-4">Certeza que deseja deletar o cliente:</p>
              <div className="form-info-box font-mono mb-6">
                {selectedCliente.codigo} | {selectedCliente.nome_completo} | {selectedCliente.telefone}
              </div>
              <div className="flex gap-3 justify-center">
                <button onClick={() => setShowDeleteModal(false)} className="btn-dorfic-secondary px-6 py-2 text-xs">
                  Voltar
                </button>
                <button onClick={handleExecuteDelete} className="btn-danger px-6 py-2">
                  <i className="fa-solid fa-trash"></i> Deletar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HISTÓRICO CLIENTE */}
      {showHistModal && clienteHistData && (
        <div className="modal-overlay">
          <div className="modal-box w-full max-w-2xl">
            <div className="modal-header">
              <h3 className="modal-title">
                <i className="fa-solid fa-clock-rotate-left"></i> Histórico do Cliente
              </h3>
              <button onClick={() => setShowHistModal(false)} className="modal-close" aria-label="Fechar">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="modal-body">
              <div className="form-info-box space-y-1 mb-4">
                <div><strong>Nome:</strong> {clienteHistData.nome_completo}</div>
                <div><strong>Código:</strong> {clienteHistData.codigo}</div>
                <div><strong>Telefone:</strong> {clienteHistData.telefone}</div>
                <div><strong>E-mail:</strong> {clienteHistData.email}</div>
              </div>

              <h4 className="font-bold text-[var(--text-primary)] text-sm mb-2">Ordens de Serviço Relacionadas:</h4>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {(!clienteHistData.os || clienteHistData.os.length === 0) ? (
                  <p className="text-xs text-[var(--text-secondary)] italic">Nenhuma OS encontrada para este cliente.</p>
                ) : (
                  clienteHistData.os.map(os => (
                    <div key={os.id_os} className="tab-card text-xs overflow-hidden">
                      <div className="flex justify-between font-bold px-3 py-2 bg-[var(--surface-muted)] border-b border-[var(--border-subtle)]">
                        <span>OS: 000{os.numero_os} | {os.data_abertura}</span>
                        <span className="text-[var(--accent-text)]">{os.status}</span>
                      </div>
                      <div className="px-3 py-2">
                        <p><strong>Equip:</strong> {os.marca} {os.modelo}</p>
                        <p><strong>Problema:</strong> {os.relato_problema}</p>
                        <p className="mt-1 font-bold">Valor: R$ {formatMoney(os.valor_liquido)}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-5 flex justify-end">
                <button onClick={() => setShowHistModal(false)} className="btn-dorfic-secondary px-6 py-2 text-xs">
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
