import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

// Aba exclusiva do Master: lista as empresas, permite selecionar em qual
// empresa operar (grava o X-Empresa-Id usado pela API) e ajustar
// plano/modelo de estoque/ativo de cada uma.
export function EmpresasTab({ showToast }) {
  const { refreshSession } = useAuth();
  const [empresas, setEmpresas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem('nneural_master_empresa_id') || '');
  const [savingId, setSavingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/master/empresas');
      setEmpresas(data.empresas || []);
    } catch (err) {
      setError(err.message || 'Erro ao carregar empresas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const selecionar = async empresa => {
    localStorage.setItem('nneural_master_empresa_id', String(empresa.id_empresa));
    setSelectedId(String(empresa.id_empresa));
    try {
      await refreshSession();
      showToast(`Operando na empresa ${empresa.nome_juridico || empresa.nome}.`);
    } catch (err) {
      showToast(err.message || 'Erro ao trocar de empresa.', 'error');
    }
  };

  const atualizar = async (empresa, changes) => {
    setSavingId(empresa.id_empresa);
    try {
      await apiRequest(`/master/empresas/${empresa.id_empresa}`, {
        method: 'PUT',
        body: JSON.stringify({
          ativo: changes.ativo ?? (empresa.ativo === true || empresa.ativo === 1),
          modelo_estoque: changes.modelo_estoque ?? empresa.modelo_estoque,
          plano: changes.plano ?? empresa.plano,
        }),
      });
      showToast('Empresa atualizada com sucesso.');
      await load();
      if (String(empresa.id_empresa) === selectedId) await refreshSession().catch(() => {});
    } catch (err) {
      showToast(err.message || 'Erro ao atualizar empresa.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const inativar = async empresa => {
    if (!window.confirm(`Inativar a empresa ${empresa.nome_juridico || empresa.nome}?`)) return;
    setSavingId(empresa.id_empresa);
    try {
      await apiRequest(`/master/empresas/${empresa.id_empresa}`, {
        method: 'DELETE',
        body: JSON.stringify({ confirm: true }),
      });
      showToast('Empresa inativada.');
      await load();
    } catch (err) {
      showToast(err.message || 'Erro ao inativar empresa.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  if (loading) return <p className="text-sm text-[var(--text-secondary)]">Carregando empresas...</p>;
  if (error) {
    return (
      <div className="bg-[var(--surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
        <p className="text-sm font-semibold text-red-600">{error}</p>
        <button type="button" className="btn-dorfic px-4 py-2 text-sm mt-3" onClick={load}>Tentar novamente</button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-[var(--text-secondary)]">
        Selecione a empresa em que você vai operar. As demais abas passam a mostrar os dados dela.
      </p>
      {empresas.length === 0 && (
        <p className="text-sm text-[var(--text-secondary)]">Nenhuma empresa cadastrada ainda.</p>
      )}
      {empresas.map(empresa => {
        const ativa = empresa.ativo === true || empresa.ativo === 1;
        const selecionada = String(empresa.id_empresa) === selectedId;
        return (
          <div key={empresa.id_empresa} className="bg-[var(--surface)] p-4 rounded-2xl border border-[var(--border-subtle)] shadow-sm flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="font-bold text-[var(--text-primary)] truncate">{empresa.nome_juridico || empresa.nome}</div>
              <div className="text-xs text-[var(--text-secondary)]">
                {empresa.plano || 'Sem plano'} · {empresa.status || 'Sem assinatura'} · {empresa.modelo_estoque}
                {!ativa && ' · INATIVA'}
                {selecionada && ' · selecionada'}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Plano"
                className="input-dorfic"
                value={empresa.plano || 'BASICO'}
                disabled={savingId === empresa.id_empresa}
                onChange={e => atualizar(empresa, { plano: e.target.value })}
              >
                <option value="BASICO">BÁSICO</option>
                <option value="PRO">PRO</option>
              </select>
              <select
                aria-label="Modelo de estoque"
                className="input-dorfic"
                value={empresa.modelo_estoque || 'Sem Estoque'}
                disabled={savingId === empresa.id_empresa}
                onChange={e => atualizar(empresa, { modelo_estoque: e.target.value })}
              >
                <option value="Sem Estoque">Sem Estoque</option>
                <option value="Com Estoque">Com Estoque</option>
              </select>
              <button
                type="button"
                className={selecionada ? 'btn-dorfic-secondary px-4 py-2 text-sm' : 'btn-dorfic px-4 py-2 text-sm'}
                disabled={selecionada || !ativa}
                onClick={() => selecionar(empresa)}
              >
                {selecionada ? 'Selecionada' : 'Operar nesta'}
              </button>
              {ativa && (
                <button
                  type="button"
                  className="btn-dorfic-secondary px-4 py-2 text-sm"
                  disabled={savingId === empresa.id_empresa}
                  onClick={() => inativar(empresa)}
                >
                  Inativar
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
