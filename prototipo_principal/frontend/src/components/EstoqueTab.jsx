import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { ExcelExportButton } from './ExcelExportButton';
import { TableFilterPanel } from './TableFilterPanel';
import { exportToExcel } from '../utils/exportExcel';
import { formatMoney } from '../utils/format';
import { matchesSearch } from '../utils/search';
import { useAuth } from '../context/AuthContext';

export function EstoqueTab({ showToast }) {
  const { user, empresa } = useAuth();
  const canEdit = ['Gerente', 'Tecnico', 'Master'].includes(user?.perfil);
  const hasStockControl = empresa?.modelo_estoque !== 'Sem Estoque';
  const [pecas, setPecas] = useState([]);
  const [fornecedores, setFornecedores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [selectedPeca, setSelectedPeca] = useState(null);

  const [form, setForm] = useState({
    nome_peca: '',
    categoria: '',
    id_fornecedor: '',
    preco_custo_atual: '',
    preco_venda: ''
  });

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
  }, []);

  const handleApplyFilters = (event) => {
    event.preventDefault();
    setAppliedSearch(searchTerm.trim());
    setFiltersOpen(false);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setAppliedSearch('');
    setFiltersOpen(false);
  };

  const pecasFiltradas = pecas.filter(peca => matchesSearch([
    peca.id_peca,
    peca.nome_peca,
    peca.categoria,
    peca.fornecedor_nome,
    fornecedores.find(fornecedor => fornecedor.id_fornecedor === peca.id_fornecedor)?.nome_juridico
  ], appliedSearch));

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
      preco_venda: ''
    });
    setShowModal(true);
  };

  const openEdicao = (p) => {
    setSelectedPeca(p);
    setForm({ ...p, id_fornecedor: p.id_fornecedor || '' });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        nome_peca: form.nome_peca,
        categoria: form.categoria,
        id_fornecedor: form.id_fornecedor,
        preco_custo_atual: form.preco_custo_atual || 0,
        preco_venda: form.preco_venda || 0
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
      showToast('Peça removida.', 'error');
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
        activeFilterCount={appliedSearch ? 1 : 0}
        onApply={handleApplyFilters}
        onClear={handleClearFilters}
        exportAction={<ExcelExportButton onClick={exportPecas} disabled={loading} />}
        action={canEdit && (
          <button type="button" onClick={openNovo} className="btn-dorfic flex w-full items-center justify-center gap-2 px-4 py-2 text-xs sm:w-auto">
            <i className="fa-solid fa-box-archive" aria-hidden="true"></i> Cadastrar Nova Peça
          </button>
        )}
      >
        <label className="min-w-0 sm:col-span-2 xl:col-span-3">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Buscar peça</span>
          <span className="relative block">
            <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"></i>
            <input
              type="search"
              placeholder="Nome, categoria ou fornecedor"
              value={searchTerm}
              onChange={event => setSearchTerm(event.target.value)}
              className="input-dorfic table-filter-search w-full py-2 text-sm"
            />
          </span>
        </label>
      </TableFilterPanel>

      <div className="bg-white rounded-2xl border-2 border-orange-100 shadow-sm overflow-hidden">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-orange-50 text-orange-900 font-extrabold uppercase border-b border-orange-200">
            <tr>
              <th className="p-3">ID Peça</th>
              <th className="p-3">Nome da Peça</th>
              <th className="p-3">Categoria</th>
              <th className="p-3">Custo Atual</th>
              <th className="p-3">Preço Venda</th>
              <th className="p-3">Estoque</th>
              <th className="p-3 text-center">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-orange-100">
            {loading ? (
              <tr>
                <td colSpan="7" className="p-4 text-center text-slate-500">Carregando peças...</td>
              </tr>
            ) : loadError ? (
              <tr>
                <td colSpan="7" className="p-4 text-center text-red-700">
                  <span>{loadError}</span>
                  <button type="button" onClick={loadPecas} className="ml-3 font-bold underline">Tentar novamente</button>
                </td>
              </tr>
            ) : pecasFiltradas.length === 0 ? (
              <tr>
                <td colSpan="7" className="p-4 text-center text-slate-500">
                  {appliedSearch ? 'Nenhuma peça encontrada para esta busca.' : 'Nenhuma peça cadastrada.'}
                </td>
              </tr>
            ) : (
              pecasFiltradas.map(p => (
                <tr key={p.id_peca}>
                  <td className="p-3 font-mono text-slate-500">{p.id_peca}</td>
                  <td className="p-3 font-bold text-slate-800">{p.nome_peca}</td>
                  <td className="p-3">{p.categoria}</td>
                  <td className="p-3 text-red-500">R$ {formatMoney(p.preco_custo_atual)}</td>
                  <td className="p-3 text-emerald-600 font-bold">R$ {formatMoney(p.preco_venda)}</td>
                  <td className="p-3 font-black text-lg">{p.quantidade_estoque}</td>
                  <td className="p-3 text-center">
                    {canEdit && <button onClick={() => openEdicao(p)} className="text-slate-400 hover:text-orange-600">
                      <i className="fa-solid fa-pen"></i>
                    </button>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-dorfic-card w-full max-w-lg p-6 relative">
            <div className="flex justify-between items-center border-b border-orange-200 pb-3 mb-4">
              <h3 className="text-lg font-black text-slate-900">
                {selectedPeca ? 'EDITAR PEÇA' : 'CADASTRAR PEÇA'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-red-500 font-bold text-xl">X</button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              {hasStockControl && (
                <div className="rounded-lg bg-orange-50 p-3 text-xs text-slate-700">
                  O saldo inicial e as alterações de estoque devem ser lançados em Movimentações.
                </div>
              )}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nome da Peça:*</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  required
                  value={form.nome_peca}
                  onChange={e => setForm({ ...form, nome_peca: e.target.value })}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Categoria:</label>
                <input
                  type="text"
                  className="input-dorfic w-full"
                  value={form.categoria}
                  onChange={e => setForm({ ...form, categoria: e.target.value })}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Fornecedor:*</label>
                <select
                  className="input-dorfic w-full"
                  required
                  value={form.id_fornecedor}
                  onChange={e => setForm({ ...form, id_fornecedor: e.target.value })}
                >
                  <option value="">Selecione um fornecedor</option>
                  {fornecedores.map(fornecedor => (
                    <option key={fornecedor.id_fornecedor} value={fornecedor.id_fornecedor}>
                      {fornecedor.nome_juridico}
                    </option>
                  ))}
                </select>
                {fornecedores.length === 0 && (
                  <p className="mt-1 text-red-600">Cadastre um fornecedor antes de incluir peças no estoque.</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Preço Custo (R$):</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input-dorfic w-full"
                    value={form.preco_custo_atual}
                    onChange={e => setForm({ ...form, preco_custo_atual: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Preço Venda (R$):</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input-dorfic w-full"
                    value={form.preco_venda}
                    onChange={e => setForm({ ...form, preco_venda: e.target.value })}
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-between gap-3 border-t border-orange-100">
                {selectedPeca ? (
                  <button type="button" onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2 rounded-xl">
                    Excluir
                  </button>
                ) : <div></div>}
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowModal(false)} className="btn-dorfic-secondary px-6 py-2">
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
      )}
    </div>
  );
}
