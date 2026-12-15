import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { ExcelExportButton } from './ExcelExportButton';
import { TableFilterPanel } from './TableFilterPanel';
import { formatMoney } from '../utils/format';
import { exportToExcel } from '../utils/exportExcel';
import { mapOrdersToExcelRows, orderExcelHeaders } from '../utils/orderExcelRows';
import { useAuth } from '../context/AuthContext';
import { useVisibleRows } from '../hooks/useVisibleRows';
import { formatCurrencyBRL, maskCurrencyBRL, parseCurrencyBRL } from '../utils/validation';

const STATUS_TRANSICOES = {
  'Aberta': ['Em Orçamento', 'Cancelada'],
  'Em Orçamento': ['Aprovada', 'Cancelada'],
  'Aprovada': ['Em Atendimento', 'Cancelada'],
  'Em Atendimento': ['Aguardando Peças', 'Concluída', 'Cancelada'],
  'Aguardando Peças': ['Em Atendimento', 'Cancelada'],
  'Concluída': [],
  'Cancelada': []
};
const formatarNumeroOS = (n) => String(n ?? '').padStart(4, '0');

export function OSTab({ showToast }) {
  const { user, features } = useAuth();
  const canEdit = ['Gerente', 'Tecnico', 'Master'].includes(user?.perfil);
  const canDelete = ['Gerente', 'Master'].includes(user?.perfil);
  const [osList, setOsList] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [tecnicos, setTecnicos] = useState([]);
  const [filtroStatus, setFiltroStatus] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [busca, setBusca] = useState('');
  const [appliedFilters, setAppliedFilters] = useState({ status: '', tipo: '', data_inicio: '', data_fim: '', busca: '' });
  const [osConfig, setOsConfig] = useState({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Modal states
  const [showNovaModal, setShowNovaModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedOS, setSelectedOS] = useState(null);
  const [osComments, setOsComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [savingComment, setSavingComment] = useState(false);

  const [osForm, setOsForm] = useState({
    id_cliente: '',
    tipo_documento: 'OS',
    prioridade: 'Média',
    equipamento_tipo: '',
    marca: '',
    modelo: '',
    numero_serie: '',
    relato_problema: '',
    id_tecnico_responsavel: '',
    prazo_garantia_dias: '',
    status: 'Aberta',
    valor_total: '',
    valor_desconto: '',
    numero_os: ''
  });

  const loadAuxiliaryData = async () => {
    try {
      const cliData = await apiRequest('/clientes');
      setClientes(cliData);
      if (['Gerente', 'Master'].includes(user?.perfil)) setTecnicos(await apiRequest('/tecnicos'));
      else setTecnicos(await apiRequest('/tecnicos/opcoes'));
    } catch (err) {
      showToast(err.message || 'Não foi possível carregar os dados auxiliares da OS.', 'error');
    }
  };

  const loadOS = async (overrides = {}) => {
    try {
      setLoading(true);
      setLoadError('');
      const filters = { ...appliedFilters, ...overrides };
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      const query = params.toString();
      const url = query ? `/os?${query}` : '/os';
      const data = await apiRequest(url);
      setOsList(data);
    } catch (err) {
      setLoadError(err.message || 'Não foi possível carregar as ordens de serviço.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAuxiliaryData();
    loadOS();
    apiRequest('/configuracoes/ordens-servico')
      .then(r => setOsConfig(r?.dados || {}))
      .catch(() => {});
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const applied = {
      status: filtroStatus, tipo: filtroTipo,
      data_inicio: dataInicio, data_fim: dataFim, busca: busca.trim()
    };
    setAppliedFilters(applied);
    loadOS(applied);
    setFiltersOpen(false);
  };

  const handleClearFilters = () => {
    setFiltroStatus('');
    setFiltroTipo('');
    setDataInicio('');
    setDataFim('');
    setBusca('');
    const cleared = { status: '', tipo: '', data_inicio: '', data_fim: '', busca: '' };
    setAppliedFilters(cleared);
    loadOS(cleared);
    setFiltersOpen(false);
  };

  const resetNovoForm = () => {
    setOsForm({
      id_cliente: '',
      tipo_documento: 'OS',
      prioridade: 'Média',
      equipamento_tipo: '',
      marca: '',
      modelo: '',
      numero_serie: '',
      relato_problema: '',
      id_tecnico_responsavel: '',
      prazo_garantia_dias: '',
      status: 'Aberta',
      valor_total: '',
      valor_desconto: '',
      numero_os: ''
    });
  };

  const handleSaveNova = async (e) => {
    e.preventDefault();
    try {
      const { numero_os, ...rest } = osForm;
      const payload = {
        ...rest,
        valor_total: parseCurrencyBRL(osForm.valor_total),
        valor_desconto: parseCurrencyBRL(osForm.valor_desconto),
        ...(osConfig.numeracaoAutomatica === false && numero_os !== ''
          ? { numero_os: Number(numero_os) } : {})
      };
      const newOS = await apiRequest('/os', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      showToast(`Ordem de Serviço criada com sucesso! (Nº ${formatarNumeroOS(newOS.numero_os)})`);
      setShowNovaModal(false);
      loadOS();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const loadOSComments = async (osId) => {
    setLoadingComments(true);
    try {
      setOsComments(await apiRequest(`/os/${osId}/comentarios`));
    } catch (err) {
      showToast(err.message || 'Não foi possível carregar os comentários da OS.', 'error');
    } finally {
      setLoadingComments(false);
    }
  };

  const openEdicao = (osItem) => {
    setSelectedOS(osItem);
    setOsComments([]);
    setNewComment('');
    setOsForm({
      id_cliente: osItem.id_cliente,
      tipo_documento: osItem.tipo_documento || 'OS',
      prioridade: osItem.prioridade || 'Média',
      equipamento_tipo: osItem.equipamento_tipo || '',
      marca: osItem.marca || '',
      modelo: osItem.modelo || '',
      numero_serie: osItem.numero_serie || '',
      relato_problema: osItem.relato_problema || '',
      id_tecnico_responsavel: osItem.id_tecnico_responsavel || '',
      prazo_garantia_dias: osItem.prazo_garantia_dias ?? '',
      status: osItem.status || 'Aberta',
      valor_total: formatCurrencyBRL(osItem.valor_total ?? 0),
      valor_desconto: formatCurrencyBRL(osItem.valor_desconto ?? 0)
    });
    setShowEditModal(true);
    loadOSComments(osItem.id_os);
  };

  const handleSaveComment = async () => {
    const texto = newComment.trim();
    if (!selectedOS || !texto || savingComment) return;

    setSavingComment(true);
    try {
      const comment = await apiRequest(`/os/${selectedOS.id_os}/comentarios`, {
        method: 'POST',
        body: JSON.stringify({ texto })
      });
      setOsComments(current => [...current, comment]);
      setNewComment('');
      showToast('Comentário adicionado à OS.');
    } catch (err) {
      showToast(err.message || 'Não foi possível adicionar o comentário.', 'error');
    } finally {
      setSavingComment(false);
    }
  };

  const handleSaveEdicao = async (e) => {
    e.preventDefault();
    try {
      // Campos que o backend aceita no PUT /os/:id
      // 'relato_problema' NÃO está em allowedUpdateFields — não enviar
      const updateFields = [
        'tipo_documento', 'prioridade', 'equipamento_tipo', 'marca', 'modelo',
        'numero_serie', 'prazo_garantia_dias', 'status',
        'valor_total', 'valor_desconto'
      ];
      if (['Admin', 'Gerente', 'Master'].includes(user?.perfil)) {
        updateFields.push('id_tecnico_responsavel');
      }

      const total = parseCurrencyBRL(osForm.valor_total);
      const desconto = parseCurrencyBRL(osForm.valor_desconto);
      if (desconto > total) {
        showToast('O desconto não pode ser maior que o valor total.', 'error');
        return;
      }
      const updates = {};
      for (const field of updateFields) {
        const raw = osForm[field];

        if (field === 'valor_total' || field === 'valor_desconto') {
          updates[field] = parseCurrencyBRL(raw);
          continue;
        }

        if (field === 'prazo_garantia_dias') {
          if (raw === '' || raw === null || raw === undefined) {
            showToast('Informe o prazo de garantia em dias (0 a 365).', 'error');
            return;
          }
          const days = Number(raw);
          if (!Number.isInteger(days) || days < 0 || days > 365) {
            showToast('O prazo de garantia deve ficar entre 0 e 365 dias.', 'error');
            return;
          }
          updates[field] = days;
          continue;
        }

        if (field === 'id_tecnico_responsavel') {
          // Vazio desatribui de verdade (null explícito).
          updates[field] = raw && String(raw).trim() !== '' ? raw : null;
          continue;
        }

        // Texto vazio limpa o campo (null explícito), não é omitido.
        updates[field] = raw !== null && raw !== undefined && String(raw).trim() !== ''
          ? raw : null;
      }
      // equipamento_tipo é obrigatório no banco: não permite limpar.
      if (!updates.equipamento_tipo) {
        showToast('Informe o tipo de equipamento.', 'error');
        return;
      }

      await apiRequest(`/os/${selectedOS.id_os}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      showToast('Ordem de Serviço atualizada com sucesso!');
      setShowEditModal(false);
      loadOS();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteOS = async () => {
    if (!window.confirm('Certeza que deseja remover esta Ordem de Serviço?')) return;
    try {
      await apiRequest(`/os/${selectedOS.id_os}`, { method: 'DELETE' });
      showToast('Ordem de Serviço removida.');
      setShowEditModal(false);
      loadOS();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const descontoMaiorQueTotal = parseCurrencyBRL(osForm.valor_desconto) > parseCurrencyBRL(osForm.valor_total);
  const calcLiquido = () => {
    const total = parseCurrencyBRL(osForm.valor_total);
    const desc = parseCurrencyBRL(osForm.valor_desconto);
    return (total - desc).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const updateCurrencyField = (field, value) => {
    setOsForm(prev => ({ ...prev, [field]: maskCurrencyBRL(value) }));
  };
  const hasActiveFilters = Object.values(appliedFilters).some(v => String(v).trim());
  const activeFilterCount = Object.values(appliedFilters).filter(v => String(v).trim()).length;

  const osRows = useVisibleRows(osList);
  const exportOrders = async () => {
    try {
      const currentOrderIds = new Set(osList.map(os => String(os.id_os)));
      const needsOriginLookup = osList.some(os => (
        os.os_garantia_origem_id && !currentOrderIds.has(String(os.os_garantia_origem_id))
      ));
      const allOrders = needsOriginLookup ? await apiRequest('/os') : osList;
      exportToExcel({
        fileName: `ordens-servico-${new Date().toISOString().slice(0, 10)}.xlsx`,
        sheetName: 'Ordens de Serviço',
        headers: orderExcelHeaders,
        rows: mapOrdersToExcelRows(osList, clientes, allOrders)
      });
      showToast('Tabela de ordens de serviço exportada para Excel.');
    } catch (err) {
      showToast(`Erro ao exportar ordens de serviço: ${err.message}`, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <TableFilterPanel
        id="os-filters-panel"
        title="Ordem de Serviço (O.S)"
        open={filtersOpen}
        onToggle={() => setFiltersOpen(open => !open)}
        activeFilterCount={activeFilterCount}
        onApply={handleSearch}
        onClear={handleClearFilters}
        exportAction={<ExcelExportButton onClick={exportOrders} disabled={loading} locked={!features.exportacao} onLocked={() => showToast('Exportação de dados é do plano avançado. O gerente pode fazer upgrade em Meu perfil > Plano da empresa.', 'error')} />}
        action={canEdit && (
          <button
            type="button"
            onClick={() => { resetNovoForm(); setShowNovaModal(true); }}
            className="btn-dorfic flex w-full items-center justify-center gap-2 px-4 py-2 text-xs sm:w-auto"
          >
            <i className="fa-solid fa-file-circle-plus"></i> Nova O.S.
          </button>
        )}
      >
        <label className="min-w-0 sm:col-span-2 xl:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Buscar</span>
          <span className="relative block">
            <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"></i>
            <input
              type="search"
              placeholder="Nº da OS ou cliente"
              value={busca}
              onChange={e => setBusca(e.target.value)}
              className="input-dorfic table-filter-search w-full py-2 text-sm"
            />
          </span>
        </label>

        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Status</span>
          <select
            value={filtroStatus}
            onChange={e => setFiltroStatus(e.target.value)}
            className="input-dorfic w-full py-2 text-sm"
          >
            <option value="">Todos</option>
            <option value="Aberta">Aberta</option>
            <option value="Em Orçamento">Em Orçamento</option>
            <option value="Aprovada">Aprovada</option>
            <option value="Em Atendimento">Em Atendimento</option>
            <option value="Aguardando Peças">Aguardando Peças</option>
            <option value="Concluída">Concluída</option>
            <option value="Cancelada">Cancelada</option>
          </select>
        </label>

        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Tipo</span>
          <select
            value={filtroTipo}
            onChange={e => setFiltroTipo(e.target.value)}
            className="input-dorfic w-full py-2 text-sm"
          >
            <option value="">Todos</option>
            <option value="OS">OS</option>
            <option value="Orçamento">Orçamento</option>
          </select>
        </label>

        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">De</span>
          <input
            type="date"
            aria-label="Data de abertura inicial"
            value={dataInicio}
            onChange={e => setDataInicio(e.target.value)}
            max={dataFim || undefined}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>

        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Até</span>
          <input
            type="date"
            aria-label="Data de abertura final"
            value={dataFim}
            onChange={e => setDataFim(e.target.value)}
            min={dataInicio || undefined}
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
                <th>Nº OS</th>
                <th>Tipo</th>
                <th>Cliente</th>
                <th>Equipamento</th>
                <th>Status</th>
                <th>Valor Líquido</th>
                <th className="text-center">Ações</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr className="tab-table-state"><td colSpan="7">Carregando Ordens de Serviço…</td></tr>
              ) : loadError ? (
                <tr className="tab-table-state">
                  <td colSpan="7">
                    <span className="text-red-600">{loadError}</span>
                    <button type="button" onClick={() => loadOS()} className="ml-3 font-bold underline text-[var(--accent-text)]">
                      Tentar novamente
                    </button>
                  </td>
                </tr>
              ) : osList.length === 0 ? (
                <tr className="tab-table-state">
                  <td colSpan="7">
                    {hasActiveFilters ? 'Nenhuma OS corresponde aos filtros aplicados.' : 'Nenhuma ordem de serviço encontrada.'}
                    {!hasActiveFilters && canEdit && (
                      <button type="button" onClick={() => { resetNovoForm(); setShowNovaModal(true); }} className="ml-2 font-bold text-[var(--accent-text)] underline">Criar primeira OS</button>
                    )}
                  </td>
                </tr>
              ) : (
                osRows.visible.map(o => {
                  const statusClass = {
                    'Aberta': 'status-aberta',
                    'Em Orçamento': 'status-orcamento',
                    'Aprovada': 'status-aprovada',
                    'Em Atendimento': 'status-atendimento',
                    'Aguardando Peças': 'status-pecas',
                    'Concluída': 'status-concluida',
                    'Cancelada': 'status-cancelada'
                  }[o.status] || 'status-default';

                  return (
                    <tr key={o.id_os}>
                      <td className="font-mono font-bold text-[var(--text-primary)]">{formatarNumeroOS(o.numero_os)}</td>
                      <td>{o.tipo_documento}</td>
                      <td className="td-name">{o.cliente ? o.cliente.nome_completo : 'N/A'}</td>
                      <td>{o.marca} {o.modelo}</td>
                      <td>
                        <span className={`status-badge ${statusClass}`}>{o.status}</span>
                      </td>
                      <td className="td-money-positive">R$ {formatMoney(o.valor_liquido)}</td>
                      <td className="td-actions">
                        <button onClick={() => openEdicao(o)} className="btn-row-action" title="Editar">
                          <i className="fa-solid fa-pen"></i>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {osRows.hasMore && (
        <button type="button" onClick={osRows.showMore} className="btn-dorfic-secondary w-full px-4 py-2 text-sm">
          Mostrar mais ({osRows.remaining} restantes)
        </button>
      )}

      {/* MODAL NOVA OS */}
      {showNovaModal && (
        <div className="modal-overlay">
          <div className="modal-box w-full max-w-3xl">
            <div className="modal-header">
              <h3 className="modal-title"><i className="fa-solid fa-file-circle-plus"></i> Abrir Nova Ordem de Serviço</h3>
              <button onClick={() => setShowNovaModal(false)} className="modal-close" aria-label="Fechar"><i className="fa-solid fa-xmark"></i></button>
            </div>
            <div className="modal-body">
            <form onSubmit={handleSaveNova} className="form-grid-2 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cliente:*</label>
                <select
                  className="input-dorfic w-full"
                  required
                  value={osForm.id_cliente}
                  onChange={e => setOsForm({ ...osForm, id_cliente: e.target.value })}
                >
                  <option value="">Selecione um cliente...</option>
                  {clientes.map(c => (
                    <option key={c.id_cliente} value={c.id_cliente}>
                      {c.codigo} - {c.nome_completo}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Tipo Documento:*</label>
                <select
                  className="input-dorfic w-full"
                  required
                  value={osForm.tipo_documento}
                  onChange={e => setOsForm({ ...osForm, tipo_documento: e.target.value })}
                >
                  <option value="Orçamento">Orçamento</option>
                  <option value="OS">OS</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Equipamento Tipo:*</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  placeholder="Ex: Notebook / Celular"
                  required
                  value={osForm.equipamento_tipo}
                  onChange={e => setOsForm({ ...osForm, equipamento_tipo: e.target.value })}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Marca / Modelo:*</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    className="input-dorfic w-1/2"
                    placeholder="Marca"
                    required
                    value={osForm.marca}
                    onChange={e => setOsForm({ ...osForm, marca: e.target.value })}
                  />
                  <input
                    type="text"
                    className="input-dorfic w-1/2"
                    placeholder="Modelo"
                    required
                    value={osForm.modelo}
                    onChange={e => setOsForm({ ...osForm, modelo: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Número de Série:</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  placeholder="Número de série (opcional)"
                  value={osForm.numero_serie}
                  onChange={e => setOsForm({ ...osForm, numero_serie: e.target.value })}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Prioridade:*</label>
                <select
                  className="input-dorfic w-full"
                  required
                  value={osForm.prioridade}
                  onChange={e => setOsForm({ ...osForm, prioridade: e.target.value })}
                >
                  <option value="Baixa">Baixa</option>
                  <option value="Média">Média</option>
                  <option value="Alta">Alta</option>
                  <option value="Urgente">Urgente</option>
                </select>
              </div>

              {['Gerente', 'Master'].includes(user?.perfil) && <div>
                <label className="block font-bold text-slate-700 mb-1">Técnico Responsável:</label>
                <select
                  className="input-dorfic w-full"
                  value={osForm.id_tecnico_responsavel}
                  onChange={e => setOsForm({ ...osForm, id_tecnico_responsavel: e.target.value })}
                >
                  <option value="">Sem técnico atribuído</option>
                  {tecnicos.map(t => (
                    <option key={t.id_tecnico} value={t.id_tecnico}>
                      {t.nome}
                    </option>
                  ))}
                </select>
              </div>}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Prazo Garantia (Dias):</label>
                <input
                  type="number"
                  className="input-dorfic w-full"
                  value={osForm.prazo_garantia_dias}
                  onChange={e => setOsForm({ ...osForm, prazo_garantia_dias: e.target.value })}
                />
              </div>

              {osConfig.numeracaoAutomatica === false && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Número da OS (manual):</label>
                  <input type="number" min="1" step="1" className="input-dorfic w-full"
                    placeholder="Vazio = próximo número"
                    value={osForm.numero_os}
                    onChange={e => setOsForm({ ...osForm, numero_os: e.target.value })} />
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Valor Total (R$):</label>
                <input type="text" inputMode="decimal" className="input-dorfic w-full"
                  value={osForm.valor_total}
                  onInput={e => updateCurrencyField('valor_total', e.currentTarget.value)} />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Desconto (R$):</label>
                <input type="text" inputMode="decimal" className="input-dorfic w-full"
                  value={osForm.valor_desconto}
                  onInput={e => updateCurrencyField('valor_desconto', e.currentTarget.value)} />
                {descontoMaiorQueTotal && (
                  <p className="field-error">O desconto não pode ser maior que o valor total.</p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Relato do Problema:*</label>
                <textarea
                  className="input-dorfic w-full h-16"
                  required
                  placeholder="Aparelho não liga após queda..."
                  value={osForm.relato_problema}
                  onChange={e => setOsForm({ ...osForm, relato_problema: e.target.value })}
                ></textarea>
              </div>

              <div className="md:col-span-2 pt-4 flex justify-end gap-3 border-t border-[var(--border-subtle)]">
                <button type="button" onClick={() => setShowNovaModal(false)} className="btn-dorfic-secondary px-6 py-2">
                  Cancelar
                </button>
                <button type="submit" className="btn-dorfic px-8 py-2">
                  Gerar OS
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDITAR OS */}
      {showEditModal && selectedOS && (
        <div className="modal-overlay">
          <div className="modal-box w-full max-w-3xl">
            <div className="modal-header">
              <h3 className="modal-title"><i className="fa-solid fa-screwdriver-wrench"></i> OS Nº {formatarNumeroOS(selectedOS.numero_os)}</h3>
              <button onClick={() => setShowEditModal(false)} className="modal-close" aria-label="Fechar"><i className="fa-solid fa-xmark"></i></button>
            </div>
            <div className="modal-body">
            <form id="form-edit-os" onSubmit={handleSaveEdicao} className="form-grid-2 text-xs">
              <fieldset disabled={!canEdit} className="contents">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status:</label>
                  <select
                    className="input-dorfic w-full"
                    value={osForm.status}
                    onChange={e => setOsForm({ ...osForm, status: e.target.value })}
                  >
                    <option value={selectedOS.status}>{selectedOS.status} (atual)</option>
                    {(STATUS_TRANSICOES[selectedOS.status] || []).map(status => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Tipo Documento:</label>
                <select
                  className="input-dorfic w-full"
                  value={osForm.tipo_documento}
                  onChange={e => setOsForm({ ...osForm, tipo_documento: e.target.value })}
                >
                  <option value="Orçamento">Orçamento</option>
                  <option value="OS">OS</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Prioridade:</label>
                <select
                  className="input-dorfic w-full"
                  value={osForm.prioridade}
                  onChange={e => setOsForm({ ...osForm, prioridade: e.target.value })}
                >
                  <option value="Baixa">Baixa</option>
                  <option value="Média">Média</option>
                  <option value="Alta">Alta</option>
                  <option value="Urgente">Urgente</option>
                </select>
              </div>

              {['Gerente', 'Master'].includes(user?.perfil) && <div>
                <label className="block font-bold text-slate-700 mb-1">Técnico Responsável:</label>
                <select
                  className="input-dorfic w-full"
                  value={osForm.id_tecnico_responsavel}
                  onChange={e => setOsForm({ ...osForm, id_tecnico_responsavel: e.target.value })}
                >
                  <option value="">Sem técnico atribuído</option>
                  {tecnicos.map(t => (
                    <option key={t.id_tecnico} value={t.id_tecnico}>
                      {t.nome}
                    </option>
                  ))}
                </select>
              </div>}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Cliente:</label>
                <input type="text" className="input-dorfic w-full" readOnly
                  value={selectedOS.cliente?.nome_completo || ''} />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Equipamento Tipo:*</label>
                <input type="text" className="input-dorfic w-full" required
                  value={osForm.equipamento_tipo}
                  onChange={e => setOsForm({ ...osForm, equipamento_tipo: e.target.value })} />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Marca / Modelo:</label>
                <div className="flex gap-2">
                  <input type="text" className="input-dorfic w-1/2" placeholder="Marca"
                    value={osForm.marca}
                    onChange={e => setOsForm({ ...osForm, marca: e.target.value })} />
                  <input type="text" className="input-dorfic w-1/2" placeholder="Modelo"
                    value={osForm.modelo}
                    onChange={e => setOsForm({ ...osForm, modelo: e.target.value })} />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Número de Série:</label>
                <input type="text" className="input-dorfic w-full"
                  value={osForm.numero_serie}
                  onChange={e => setOsForm({ ...osForm, numero_serie: e.target.value })} />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Prazo Garantia (Dias):</label>
                <input type="number" min="0" max="365" step="1" className="input-dorfic w-full"
                  value={osForm.prazo_garantia_dias}
                  onChange={e => setOsForm({ ...osForm, prazo_garantia_dias: e.target.value })} />
              </div>

              <div>
                <label htmlFor="os-valor-total" className="block font-bold text-slate-700 mb-1">Valor Total (R$):</label>
                <input
                  id="os-valor-total"
                  type="text"
                  inputMode="decimal"
                  className="input-dorfic w-full"
                  value={osForm.valor_total}
                  onInput={e => updateCurrencyField('valor_total', e.currentTarget.value)}
                />
              </div>

              <div>
                <label htmlFor="os-valor-desconto" className="block font-bold text-slate-700 mb-1">Desconto (R$):</label>
                <input
                  id="os-valor-desconto"
                  type="text"
                  inputMode="decimal"
                  className="input-dorfic w-full"
                  value={osForm.valor_desconto}
                  onInput={e => updateCurrencyField('valor_desconto', e.currentTarget.value)}
                />
              </div>

              <div className="md:col-span-2 bg-orange-50 p-3 rounded-xl font-bold text-orange-900 flex justify-between items-center">
                <span>Valor Líquido Final:</span>
                <span className="sensitive-value text-lg">R$ {calcLiquido()}</span>
              </div>
              {descontoMaiorQueTotal && (
                <p className="field-error md:col-span-2">O desconto não pode ser maior que o valor total.</p>
              )}

              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Relato do Problema:*</label>
                <textarea
                  className="input-dorfic w-full h-16"
                  readOnly
                  value={osForm.relato_problema}
                ></textarea>
              </div>
              </fieldset>
            </form>
            <section className="mt-6 border-t border-[var(--border-subtle)] pt-4" aria-labelledby="os-comments-title">
              <h4 id="os-comments-title" className="mb-3 text-sm font-bold text-[var(--text-primary)]">Comentários</h4>
              {loadingComments ? (
                <p role="status" className="text-sm text-[var(--text-secondary)]">Carregando comentários...</p>
              ) : osComments.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">Ainda não há comentários nesta OS.</p>
              ) : (
                <ul className="mb-4 space-y-3">
                  {osComments.map(comment => (
                    <li key={comment.id_comentario} className="rounded-lg bg-[var(--surface-subtle)] p-3">
                      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">{comment.autor}</span>
                        <time className="text-xs text-[var(--text-secondary)]" dateTime={comment.criado_em}>
                          {new Date(comment.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                        </time>
                      </div>
                      <p className="whitespace-pre-wrap break-words text-sm text-[var(--text-primary)]">{comment.texto}</p>
                    </li>
                  ))}
                </ul>
              )}
              {canEdit && (
                <div className="mt-3">
                  <label htmlFor="os-new-comment" className="mb-1 block font-semibold text-slate-700">Adicionar comentário</label>
                  <textarea
                    id="os-new-comment"
                    className="input-dorfic w-full"
                    rows="3"
                    value={newComment}
                    onChange={e => setNewComment(e.target.value)}
                    placeholder="Escreva um comentário sobre esta OS..."
                  />
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveComment}
                      disabled={!newComment.trim() || savingComment}
                      className="btn-dorfic px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {savingComment ? 'Enviando...' : 'Adicionar comentário'}
                    </button>
                  </div>
                </div>
              )}
            </section>
            </div>
            <div className="modal-footer">
              {canDelete && (
                <button type="button" onClick={handleDeleteOS} className="btn-danger">
                  <i className="fa-solid fa-trash"></i> Excluir
                </button>
              )}
              <div className="flex gap-2 ml-auto">
                <button type="button" onClick={() => setShowEditModal(false)} className="btn-dorfic-secondary px-6 py-2">Cancelar</button>
                {canEdit && <button type="submit" form="form-edit-os" className="btn-dorfic px-8 py-2">Salvar</button>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
