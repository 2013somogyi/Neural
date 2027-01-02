import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { ExcelExportButton } from './ExcelExportButton';
import { TableFilterPanel, SearchClearButton } from './TableFilterPanel';
import { exportToExcel } from '../utils/exportExcel';
import { formatMoney } from '../utils/format';
import { matchesSearch } from '../utils/search';
import { useAuth } from '../context/AuthContext';
import { useVisibleRows } from '../hooks/useVisibleRows';

export function EstoqueTab({ showToast }) {
  const { user, empresa } = useAuth();
  const canEdit = ['Gerente', 'Tecnico', 'Master'].includes(user?.perfil);
  const canDelete = ['Gerente', 'Master'].includes(user?.perfil);
  const hasStockControl = empresa?.modelo_estoque !== 'Sem Estoque';
  const [pecas, setPecas] = useState([]);
  const [fornecedores, setFornecedores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [columnFilters, setColumnFilters] = useState({ nome: '', categoria: '', fornecedor: '', estoque: '' });
  const [appliedColumnFilters, setAppliedColumnFilters] = useState({ nome: '', categoria: '', fornecedor: '', estoque: '' });
  const [showModal, setShowModal] = useState(false);
  const [selectedPeca, setSelectedPeca] = useState(null);

  const [form, setForm] = useState({
    nome_peca: '',
    categoria: '',
    id_fornecedor: '',
    preco_custo_atual: '',
    preco_venda: '',
    estoque_minimo: ''
  });
  const [mov, setMov] = useState({ tipo: 'entrada', quantidade: '', motivo: '', custo_unitario: '' });
  const [movHistorico, setMovHistorico] = useState([]);
  const [margemPadrao, setMargemPadrao] = useState(null);

  const loadPecas = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const [parts, suppliers] = await Promise.all([
        apiRequest('/pecas'),
        apiRequest('/fornecedores')
      ]);
      setPecas(parts);
      setFornecedores(suppliers);
    } catch (err) {
      setLoadError(err.message || 'Não foi possível carregar as peças.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPecas();
    apiRequest('/configuracoes/financeiro')
      .then(r => { if (r?.dados?.margemLucroDefault !== undefined) setMargemPadrao(Number(r.dados.margemLucroDefault)); })
      .catch(() => {});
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
    setColumnFilters({ nome: '', categoria: '', fornecedor: '', estoque: '' });
    setAppliedColumnFilters({ nome: '', categoria: '', fornecedor: '', estoque: '' });
    setFiltersOpen(false);
  };

  const hasActiveFilters = Boolean(appliedSearch)
    || Object.values(appliedColumnFilters).some(v => v.trim());
  const pecasFiltradas = pecas.filter(peca => matchesSearch([
    peca.id_peca,
    peca.nome_peca,
    peca.categoria,
    peca.fornecedor_nome,
    fornecedores.find(fornecedor => fornecedor.id_fornecedor === peca.id_fornecedor)?.nome_juridico
  ], appliedSearch)
    && matchesSearch([peca.nome_peca], appliedColumnFilters.nome)
    && matchesSearch([peca.categoria], appliedColumnFilters.categoria)
    && matchesSearch([peca.fornecedor_nome, fornecedores.find(fornecedor => fornecedor.id_fornecedor === peca.id_fornecedor)?.nome_juridico], appliedColumnFilters.fornecedor)
    && (appliedColumnFilters.estoque === '' || (appliedColumnFilters.estoque === 'com' ? Number(peca.quantidade_estoque) > 0 : Number(peca.quantidade_estoque) <= 0)));

  const pecaRows = useVisibleRows(pecasFiltradas);
  const exportPecas = () => {
    try {
      exportToExcel({
        fileName: `estoque-pecas-${new Date().toISOString().slice(0, 10)}.xlsx`,
        sheetName: 'Estoque e Peças',
        headers: [
          'ID Peça', 'Nome da Peça', 'Categoria', 'Fornecedor',
          'Custo Atual (R$)', 'Preço de Venda (R$)', 'Estoque disponível',
          'Saldo físico', 'Saldo reservado', 'Estoque mínimo'
        ],
        rows: pecasFiltradas.map(peca => [
          peca.id_peca,
          peca.nome_peca,
          peca.categoria,
          peca.fornecedor_nome || fornecedores.find(fornecedor => (
            String(fornecedor.id_fornecedor) === String(peca.id_fornecedor)
          ))?.nome_juridico || '',
          Number(peca.preco_custo_atual || 0),
          Number(peca.preco_venda || 0),
          Number(peca.quantidade_estoque || 0),
          Number(peca.saldo_fisico || 0),
          Number(peca.saldo_reservado || 0),
          Number(peca.estoque_minimo || 0)
        ])
      });
      showToast('Tabela de estoque exportada para Excel.');
    } catch (err) {
      showToast(`Erro ao exportar estoque: ${err.message}`, 'error');
    }
  };

  const openNovo = () => {
    setSelectedPeca(null);
    setForm({
      nome_peca: '',
      categoria: '',
      id_fornecedor: '',
      preco_custo_atual: '',
      preco_venda: '',
      estoque_minimo: ''
    });
    setMovHistorico([]);
    setShowModal(true);
  };

  const openEdicao = async (p) => {
    setSelectedPeca(p);
    setForm({ ...p, id_fornecedor: p.id_fornecedor || '' });
    setMov({ tipo: 'entrada', quantidade: '', motivo: '', custo_unitario: '' });
    setMovHistorico([]);
    setShowModal(true);
    try {
      setMovHistorico(await apiRequest(`/pecas/${p.id_peca}/movimentacoes`));
    } catch { /* histórico é complementar; movimentar continua possível */ }
  };

  const handleMovimentacao = async () => {
    try {
      const result = await apiRequest(`/pecas/${selectedPeca.id_peca}/movimentacao`, {
        method: 'POST',
        body: JSON.stringify({
          tipo: mov.tipo,
          quantidade: Number(mov.quantidade),
          motivo: mov.motivo,
          custo_unitario: mov.custo_unitario === '' ? undefined : Number(mov.custo_unitario),
        })
      });
      showToast(`Movimentação registrada. Saldo: ${result.saldo_anterior} → ${result.saldo_posterior}.`);
      setSelectedPeca(result.peca);
      setMov({ tipo: 'entrada', quantidade: '', motivo: '', custo_unitario: '' });
      setMovHistorico(await apiRequest(`/pecas/${selectedPeca.id_peca}/movimentacoes`).catch(() => []));
      loadPecas();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        nome_peca: form.nome_peca,
        categoria: form.categoria,
        id_fornecedor: form.id_fornecedor,
        preco_custo_atual: form.preco_custo_atual || 0,
        preco_venda: form.preco_venda || 0,
        ...(form.estoque_minimo === '' || form.estoque_minimo === undefined
          ? {} : { estoque_minimo: Number(form.estoque_minimo) })
      };
      if (selectedPeca) {
        await apiRequest(`/pecas/${selectedPeca.id_peca}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showToast('Peça atualizada com sucesso!');
      } else {
        await apiRequest('/pecas', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showToast('Peça cadastrada com sucesso!');
      }
      setShowModal(false);
      loadPecas();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Certeza que deseja remover esta peça?')) return;
    try {
      await apiRequest(`/pecas/${selectedPeca.id_peca}`, { method: 'DELETE' });
      showToast('Peça removida.');
      setShowModal(false);
      loadPecas();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <TableFilterPanel
        id="estoque-filters-panel"
        title="Estoque & Peças (PECA)"
        open={filtersOpen}
        onToggle={() => setFiltersOpen(open => !open)}
        activeFilterCount={(appliedSearch ? 1 : 0) + Object.values(appliedColumnFilters).filter(v => v.trim()).length}
        onApply={handleApplyFilters}
        onClear={handleClearFilters}
        exportAction={<ExcelExportButton onClick={exportPecas} disabled={loading} />}
        action={canEdit && (
          <button type="button" onClick={openNovo} className="btn-dorfic flex w-full items-center justify-center gap-2 px-4 py-2 text-xs sm:w-auto">
            <i className="fa-solid fa-box-archive" aria-hidden="true"></i> Cadastrar Nova Peça
          </button>
        )}

        search={(
          <label className="min-w-0">
            <span className="sr-only">Buscar peça</span>
            <span className="relative block">
              <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"></i>
              <input
                type="search"
                placeholder="Buscar peça por nome, categoria ou fornecedor"
                aria-label="Buscar peça por nome, categoria ou fornecedor"
                value={searchTerm}
                onChange={event => setSearchTerm(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); setAppliedSearch(searchTerm.trim()); } }}
                className="input-dorfic table-filter-search table-filter-search--clearable w-full py-2 text-sm"
              />
              <SearchClearButton visible={Boolean(searchTerm)} onClear={handleClearSearch} label="Limpar busca de peças" />
            </span>
          </label>
        )}
      >
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Nome da peça</span>
          <input
            type="text"
            placeholder="Nome da peça"
            value={columnFilters.nome}
            onChange={e => setColumnFilters(f => ({ ...f, nome: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Categoria</span>
          <input
            type="text"
            placeholder="Categoria"
            value={columnFilters.categoria}
            onChange={e => setColumnFilters(f => ({ ...f, categoria: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Fornecedor</span>
          <input
            type="text"
            placeholder="Fornecedor"
            value={columnFilters.fornecedor}
            onChange={e => setColumnFilters(f => ({ ...f, fornecedor: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Estoque</span>
          <select
            value={columnFilters.estoque}
            onChange={e => setColumnFilters(f => ({ ...f, estoque: e.target.value }))}
            className="input-dorfic w-full py-2 text-sm"
          >
            <option value="">Todos</option>
            <option value="com">Com estoque</option>
            <option value="sem">Sem estoque</option>
          </select>
        </label>
      </TableFilterPanel>

      <div className="tab-card">
        <div className="tab-table-wrap">
        <table className="tab-table">
          <thead>
            <tr>
              <th>ID Peça</th>
              <th>Nome da Peça</th>
              <th>Categoria</th>
              <th>Custo Atual</th>
              <th>Preço Venda</th>
              <th>Estoque</th>
              <th className="text-center">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr className="tab-table-state"><td colSpan="7">Carregando peças…</td></tr>
            ) : loadError ? (
              <tr className="tab-table-state">
                <td colSpan="7">
                  <div className="table-state-inner">
                  <span className="table-state-message text-red-600">{loadError}</span>
                  <button type="button" onClick={loadPecas} className="table-state-action">Tentar novamente</button>
                  </div>
                </td>
              </tr>
            ) : pecasFiltradas.length === 0 ? (
              <tr className="tab-table-state">
                <td colSpan="7">
                  <div className="table-state-inner">
                  <span className="table-state-message">
                    {hasActiveFilters ? 'Nenhuma peça corresponde à busca e aos filtros aplicados.' : 'Nenhuma peça cadastrada.'}
                  </span>
                  {hasActiveFilters && (
                    <button type="button" onClick={handleClearFilters} className="table-state-action">Limpar busca e filtros</button>
                  )}
                  </div>
                </td>
              </tr>
            ) : (
              pecaRows.visible.map(p => {
                const disponivel = Number(p.quantidade_estoque || 0);
                const minimo = Number(p.estoque_minimo || 0);
                const alertaEstoque = disponivel <= 0
                  ? 'Sem estoque'
                  : minimo > 0 && disponivel <= minimo
                    ? `Estoque baixo · mínimo ${minimo}`
                    : null;
                return (
                <tr key={p.id_peca}>
                  <td className="td-id">{p.id_peca}</td>
                  <td className="td-name">
                    {p.nome_peca}
                    {alertaEstoque && (
                      <span className="estoque-alerta">
                        <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
                        {alertaEstoque}
                      </span>
                    )}
                  </td>
                  <td>{p.categoria}</td>
                  <td className="td-money-cost">R$ {formatMoney(p.preco_custo_atual)}</td>
                  <td className="td-money-positive">R$ {formatMoney(p.preco_venda)}</td>
                  <td>
                    <span className="font-black text-lg text-[var(--text-primary)]">{p.quantidade_estoque}</span>
                    {Number(p.saldo_reservado ?? 0) > 0 && (
                      <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                        disponível {p.quantidade_estoque} · reservado {p.saldo_reservado}
                      </span>
                    )}
                  </td>
                  <td className="td-actions">
                    {canEdit && (
                      <button onClick={() => openEdicao(p)} className="btn-row-action" title="Editar">
                        <i className="fa-solid fa-pen"></i>
                      </button>
                    )}
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
      </div>

      {pecaRows.hasMore && (
        <button type="button" onClick={pecaRows.showMore} className="btn-dorfic-secondary w-full px-4 py-2 text-sm">
          Mostrar mais ({pecaRows.remaining} restantes)
        </button>
      )}

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-box w-full max-w-lg">
            <div className="modal-header">
              <h3 className="modal-title">
                <i className={`fa-solid ${selectedPeca ? 'fa-pen' : 'fa-box-archive'}`}></i>
                {selectedPeca ? 'Editar Peça' : 'Cadastrar Peça'}
              </h3>
              <button onClick={() => setShowModal(false)} className="modal-close" aria-label="Fechar">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="modal-body">
              <form id="form-estoque" onSubmit={handleSave} className="form-grid text-xs">
                {hasStockControl && (
                  <p className="form-info-box">
                    O saldo é alterado na seção Movimentação de estoque, ao editar a peça.
                  </p>
                )}
                <div className="form-field">
                  <label className="form-label form-label-required">Nome da Peça</label>
                  <input type="text" className="input-dorfic w-full" required value={form.nome_peca}
                    onChange={e => setForm({ ...form, nome_peca: e.target.value })} />
                </div>
                <div className="form-field">
                  <label className="form-label">Categoria</label>
                  <input type="text" className="input-dorfic w-full" value={form.categoria}
                    onChange={e => setForm({ ...form, categoria: e.target.value })} />
                </div>
                <div className="form-field">
                  <label className="form-label form-label-required">Fornecedor</label>
                  <select className="input-dorfic w-full" required value={form.id_fornecedor}
                    onChange={e => setForm({ ...form, id_fornecedor: e.target.value })}>
                    <option value="">Selecione um fornecedor</option>
                    {fornecedores.map(f => (
                      <option key={f.id_fornecedor} value={f.id_fornecedor}>{f.nome_juridico}</option>
                    ))}
                  </select>
                  {fornecedores.length === 0 && (
                    <p className="field-error">Cadastre um fornecedor antes de incluir peças no estoque.</p>
                  )}
                </div>
                <div className="form-field">
                  <label className="form-label">Estoque mínimo (unidades)</label>
                  <input type="number" min="0" step="1" className="input-dorfic w-full" value={form.estoque_minimo ?? ''}
                    placeholder="Padrão das Configurações"
                    onChange={e => setForm({ ...form, estoque_minimo: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="form-field">
                    <label className="form-label">Preço Custo (R$)</label>
                    <input type="number" step="0.01" className="input-dorfic w-full" value={form.preco_custo_atual}
                      onChange={e => setForm({ ...form, preco_custo_atual: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Preço Venda (R$)</label>
                    <input type="number" step="0.01" className="input-dorfic w-full" value={form.preco_venda}
                      onChange={e => setForm({ ...form, preco_venda: e.target.value })} />
                    {margemPadrao !== null && Number(form.preco_custo_atual) > 0 && (
                      <button type="button" className="mt-1 text-xs font-bold text-orange-700 hover:underline"
                        onClick={() => setForm({ ...form, preco_venda: (Number(form.preco_custo_atual) * (1 + margemPadrao / 100)).toFixed(2) })}>
                        Aplicar margem padrão ({margemPadrao}%)
                      </button>
                    )}
                  </div>
                </div>
              </form>
              {selectedPeca && (
                <section className="mt-5 border-t border-[var(--border-subtle)] pt-4 text-xs">
                  <h4 className="mb-2 text-sm font-bold">Movimentação de estoque</h4>
                  <p className="mb-3 text-[var(--text-secondary)]">
                    Saldo físico atual: <strong>{selectedPeca.saldo_fisico ?? selectedPeca.quantidade_estoque ?? 0}</strong>
                    {' · '}disponível: <strong>{selectedPeca.quantidade_estoque ?? 0}</strong>
                  </p>
                  <div className="form-grid-2">
                    <div className="form-field">
                      <label className="form-label">Tipo</label>
                      <select className="input-dorfic w-full" value={mov.tipo}
                        onChange={e => setMov({ ...mov, tipo: e.target.value })}>
                        <option value="entrada">Entrada</option>
                        <option value="saida">Saída</option>
                        <option value="ajuste">Ajuste (saldo final)</option>
                      </select>
                    </div>
                    <div className="form-field">
                      <label className="form-label">Quantidade</label>
                      <input type="number" min="0" step="1" className="input-dorfic w-full" value={mov.quantidade}
                        onChange={e => setMov({ ...mov, quantidade: e.target.value })} />
                    </div>
                    {mov.tipo === 'entrada' && (
                      <div className="form-field">
                        <label className="form-label">Custo unitário da entrada (R$, opcional)</label>
                        <input type="number" min="0" step="0.01" className="input-dorfic w-full" value={mov.custo_unitario}
                          onChange={e => setMov({ ...mov, custo_unitario: e.target.value })} />
                      </div>
                    )}
                    <div className="form-field">
                      <label className="form-label">Motivo</label>
                      <input type="text" className="input-dorfic w-full" value={mov.motivo}
                        placeholder="Ex.: compra, uso em OS, inventário"
                        onChange={e => setMov({ ...mov, motivo: e.target.value })} />
                    </div>
                  </div>
                  <button type="button" className="btn-dorfic mt-3 px-4 py-2" onClick={handleMovimentacao}>
                    Registrar movimentação
                  </button>
                  {movHistorico.length > 0 && (
                    <ul className="mt-3 space-y-1 text-[var(--text-secondary)]">
                      {movHistorico.slice(0, 8).map(m => (
                        <li key={m.id_movimentacao}>
                          {new Date(m.criada_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                          {' · '}{m.tipo} {m.quantidade_anterior} → {m.quantidade_posterior}
                          {' · '}{m.motivo}{m.usuario ? ` (${m.usuario})` : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </div>
            <div className="modal-footer">
              {selectedPeca && canDelete
                ? <button type="button" onClick={handleDelete} className="btn-danger"><i className="fa-solid fa-trash"></i> Excluir</button>
                : <div />}
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-dorfic-secondary px-6 py-2">Cancelar</button>
                <button type="submit" form="form-estoque" className="btn-dorfic px-8 py-2">Salvar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
