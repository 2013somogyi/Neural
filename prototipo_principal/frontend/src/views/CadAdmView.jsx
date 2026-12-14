import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export function CadAdmView({ onNavigate, showToast, tempEmpresa, planoId }) {
  const { registerCompany } = useAuth();
  const [loading, setLoading] = useState(false);
  const [adm, setAdm] = useState({
    nome: '',
    login: '',
    senha: ''
  });

  const handleChange = (field, value) => {
    setAdm(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await registerCompany(tempEmpresa, adm, planoId);
      showToast('Empresa e gerente cadastrados com sucesso!');
      onNavigate('login');
    } catch (err) {
      showToast(err.message || 'Erro ao cadastrar empresa/gerente', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="flex-grow p-4 sm:p-6 bg-slate-100 flex items-center justify-center">
      <div className="bg-dorfic-card w-full max-w-md p-5 sm:p-8">
        <div className="text-center mb-6">
          <img className="w-12 h-12 rounded-xl object-cover mx-auto mb-2" src="/img/icon-192.png" alt="Logo Neural" />
          <h2 className="text-2xl font-bold text-slate-900">Dados do gerente:</h2>
          <p className="text-xs text-slate-500">Cadastre o gerente responsável pela empresa</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nome Completo:</label>
            <input
              type="text"
              className="input-dorfic w-full text-sm"
              required
              autoComplete="name"
              placeholder="Digite o nome completo"
              value={adm.nome}
              onChange={e => handleChange('nome', e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Login:</label>
            <input
              type="text"
              className="input-dorfic w-full text-sm"
              required
              autoComplete="username"
              placeholder="Escolha um login"
              value={adm.login}
              onChange={e => handleChange('login', e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Senha:</label>
            <input
              type="password"
              className="input-dorfic w-full text-sm"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Mínimo de 8 caracteres"
              value={adm.senha}
              onChange={e => handleChange('senha', e.target.value)}
            />
          </div>

          <div className="pt-4 flex gap-3">
            <button
              type="button"
              onClick={() => onNavigate('cad-empresa')}
              className="btn-dorfic-secondary w-1/3 py-2.5"
            >
              Voltar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-dorfic w-2/3 py-2.5"
            >
              {loading ? 'Cadastrando...' : 'Cadastrar'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
