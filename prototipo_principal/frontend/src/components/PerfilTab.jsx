/**
 * PerfilTab — "Meu perfil": primeira tela ao abrir o perfil no drawer.
 * Mostra o próprio usuário (foto, nome, cargo, login, empresa, plano),
 * permite editar nome/telefone/foto salvando de verdade no backend
 * (PUT /api/conta/perfil), concentra Conta e segurança (trocar
 * login/senha com código por e-mail) e traz a seção para acessar o
 * Perfil da empresa (gerente/Master editam; técnico só visualiza).
 */
import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, setAuthToken } from '../api/client';
import EmpresaLogo from './EmpresaLogo';
import UsuarioAvatar from './UsuarioAvatar';
import { SettingCard, FieldRow, FeedbackBanner } from './SettingsTab';
import { maskBrazilianPhone } from '../utils/validation';

// Redimensiona a foto no navegador (máx. 512px, JPEG) para o upload
// ficar leve e o banco não guardar imagem gigante. Se algo falhar,
// usa o arquivo original (validado até 2 MB).
function prepararFoto(file) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      const original = reader.result;
      const img = new Image();
      img.onerror = () => resolve(original);
      img.onload = () => {
        try {
          const max = 512;
          const escala = Math.min(1, max / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * escala));
          canvas.height = Math.max(1, Math.round(img.height * escala));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        } catch {
          resolve(original);
        }
      };
      img.src = original;
    };
    reader.readAsDataURL(file);
  });
}

function InfoRow({ icon, label, value }) {
  if (!value) return null;
  return (
    <div className="perfil-info-row">
      <span className="perfil-info-icon"><i className={`fa-solid ${icon}`} aria-hidden="true" /></span>
      <span className="perfil-info-text">
        <span className="perfil-info-label">{label}</span>
        <span className="perfil-info-value">{value}</span>
      </span>
    </div>
  );
}

function ContaSeguranca({ showToast }) {
  const { user, refreshSession } = useAuth();
  const [mode, setMode] = useState(null); // 'senha' | 'login'
  const [step, setStep] = useState('solicitar');
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [novoEmail, setNovoEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [codigoNovo, setCodigoNovo] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  if (user?.perfil !== 'Gerente') {
    return (
      <SettingCard title="Conta e segurança"
        description="Troca de login e senha com validação por e-mail.">
        <p className="text-sm text-[var(--text-secondary)]">
          {user?.perfil === 'Master'
            ? 'A conta Master não troca login/senha por aqui.'
            : 'Apenas o gerente da empresa pode alterar login e senha.'}
        </p>
      </SettingCard>
    );
  }

  const reset = () => {
    setMode(null); setStep('solicitar');
    setSenhaAtual(''); setNovaSenha(''); setNovoEmail('');
    setCodigo(''); setCodigoNovo(''); setFeedback(null);
  };

  const solicitar = async () => {
    setBusy(true); setFeedback(null);
    try {
      const result = await apiRequest('/conta/codigo', {
        method: 'POST',
        body: JSON.stringify({
          finalidade: mode === 'senha' ? 'trocar_senha' : 'trocar_login',
          senha_atual: senhaAtual,
          ...(mode === 'login' ? { novo_email: novoEmail.trim() } : {}),
        }),
      });
      setStep('confirmar');
      setFeedback({ type: 'success', message: result.message });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Não foi possível enviar o código.' });
    } finally { setBusy(false); }
  };

  const confirmar = async () => {
    setBusy(true); setFeedback(null);
    try {
      const result = await apiRequest(mode === 'senha' ? '/conta/senha' : '/conta/login', {
        method: 'POST',
        body: JSON.stringify(mode === 'senha'
          ? { codigo: codigo.trim(), nova_senha: novaSenha }
          : { codigo: codigo.trim(), codigo_novo_email: codigoNovo.trim() }),
      });
      if (result.token) setAuthToken(result.token);
      await refreshSession().catch(() => {});
      showToast(result.message);
      reset();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Não foi possível concluir.' });
    } finally { setBusy(false); }
  };

  return (
    <SettingCard title="Conta e segurança"
      description="Troque seu login (e-mail de acesso) e sua senha. Antes, enviamos um código de verificação para o seu e-mail.">
      <FeedbackBanner {...feedback} onClose={() => setFeedback(null)} />
      {!mode && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-dorfic px-4 py-2 text-sm"
            onClick={() => setMode('senha')}>Trocar senha</button>
          <button type="button" className="btn-dorfic-secondary px-4 py-2 text-sm"
            onClick={() => setMode('login')}>Trocar login (e-mail)</button>
        </div>
      )}
      {mode && step === 'solicitar' && (
        <div className="space-y-3">
          <FieldRow label="Senha atual" htmlFor="conta-senha-atual">
            <input id="conta-senha-atual" type="password" autoComplete="current-password"
              className="input-dorfic w-full text-sm" value={senhaAtual}
              onChange={e => setSenhaAtual(e.target.value)} />
          </FieldRow>
          {mode === 'login' && (
            <FieldRow label="Novo e-mail de acesso" htmlFor="conta-novo-email"
              hint="Enviaremos um código para o e-mail atual e outro para o novo.">
              <input id="conta-novo-email" type="email" autoComplete="email"
                className="input-dorfic w-full text-sm" value={novoEmail}
                onChange={e => setNovoEmail(e.target.value)} />
            </FieldRow>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-dorfic px-4 py-2 text-sm" disabled={busy}
              onClick={solicitar}>{busy ? 'Enviando…' : 'Enviar código por e-mail'}</button>
            <button type="button" className="btn-dorfic-secondary px-4 py-2 text-sm"
              onClick={reset}>Cancelar</button>
          </div>
        </div>
      )}
      {mode && step === 'confirmar' && (
        <div className="space-y-3">
          <FieldRow label="Código recebido no e-mail atual" htmlFor="conta-codigo">
            <input id="conta-codigo" type="text" inputMode="numeric" autoComplete="one-time-code"
              className="input-dorfic w-full text-sm" value={codigo}
              onChange={e => setCodigo(e.target.value)} />
          </FieldRow>
          {mode === 'login' && (
            <FieldRow label="Código recebido no novo e-mail" htmlFor="conta-codigo-novo">
              <input id="conta-codigo-novo" type="text" inputMode="numeric" autoComplete="one-time-code"
                className="input-dorfic w-full text-sm" value={codigoNovo}
                onChange={e => setCodigoNovo(e.target.value)} />
            </FieldRow>
          )}
          {mode === 'senha' && (
            <FieldRow label="Nova senha (mínimo 8 caracteres)" htmlFor="conta-nova-senha">
              <input id="conta-nova-senha" type="password" autoComplete="new-password"
                className="input-dorfic w-full text-sm" value={novaSenha}
                onChange={e => setNovaSenha(e.target.value)} />
            </FieldRow>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-dorfic px-4 py-2 text-sm" disabled={busy}
              onClick={confirmar}>
              {busy ? 'Confirmando…' : mode === 'senha' ? 'Confirmar nova senha' : 'Confirmar novo login'}
            </button>
            <button type="button" className="btn-dorfic-secondary px-4 py-2 text-sm"
              onClick={reset}>Cancelar</button>
          </div>
        </div>
      )}
    </SettingCard>
  );
}

export function PerfilUsuarioTab({ showToast, onOpenEmpresa }) {
  const { user, setUser, empresa, plano } = useAuth();
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fotoBusy, setFotoBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    setNome(user?.nome || '');
    setTelefone(user?.telefone ? maskBrazilianPhone(user.telefone) : '');
    setDirty(false);
  }, [user?.id_usuario]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) return null;

  const ehGerente = user.perfil === 'Gerente';
  const ehMaster = user.perfil === 'Master';
  const podeEditarEmpresa = ehGerente || ehMaster;
  const nomeEmpresa = empresa?.nome || empresa?.nome_juridico || 'Sua empresa';
  const membroDesde = user.criado_em
    ? new Date(user.criado_em).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    : null;

  const aplicarUsuarioSalvo = (saved) => {
    if (!saved) throw new Error('O servidor não confirmou o salvamento. Tente novamente.');
    setUser(prev => ({ ...prev, ...saved }));
    setNome(saved.nome || '');
    setTelefone(saved.telefone ? maskBrazilianPhone(saved.telefone) : '');
    setDirty(false);
  };

  const salvarDados = async () => {
    if (nome.trim().length < 2) {
      setFeedback({ type: 'error', message: 'Informe seu nome (mínimo 2 caracteres).' });
      return;
    }
    setSaving(true); setFeedback(null);
    try {
      const result = await apiRequest('/conta/perfil', {
        method: 'PUT',
        body: JSON.stringify({ nome: nome.trim(), telefone: telefone.trim() }),
      });
      aplicarUsuarioSalvo(result?.user);
      setFeedback({ type: 'success', message: 'Seus dados foram salvos.' });
      showToast('Perfil salvo!');
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Não foi possível salvar seus dados.' });
      showToast('Erro ao salvar o perfil.', 'error');
    } finally { setSaving(false); }
  };

  const salvarFoto = async (fotoUrl) => {
    setFotoBusy(true); setFeedback(null);
    try {
      const result = await apiRequest('/conta/perfil', {
        method: 'PUT',
        body: JSON.stringify({ foto_url: fotoUrl }),
      });
      aplicarUsuarioSalvo(result?.user);
      showToast(fotoUrl ? 'Foto atualizada!' : 'Foto removida.');
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Não foi possível salvar a foto.' });
      showToast('Erro ao salvar a foto.', 'error');
    } finally { setFotoBusy(false); }
  };

  const handleFotoChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) {
      setFeedback({ type: 'error', message: 'Envie uma imagem PNG, JPG ou WEBP de até 2 MB.' });
      return;
    }
    const fotoUrl = await prepararFoto(file);
    if (!fotoUrl) {
      setFeedback({ type: 'error', message: 'Não foi possível ler essa imagem. Tente outra.' });
      return;
    }
    salvarFoto(fotoUrl);
  };

  return (
    <div className="perfil">
      <div className="settings-page-header">
        <h1 className="settings-page-title">Meu perfil</h1>
        <p className="settings-page-subtitle">Suas informações, sua foto e a segurança da sua conta.</p>
      </div>

      <FeedbackBanner {...feedback} onClose={() => setFeedback(null)} />

      {/* Identidade */}
      <section className="perfil-hero" aria-label="Sua identidade">
        <div className="perfil-hero-foto">
          <UsuarioAvatar fotoUrl={user.foto_url} nome={user.nome} size="xl" />
          <button
            type="button"
            className="perfil-hero-foto-btn"
            aria-label={user.foto_url ? 'Trocar foto' : 'Adicionar foto'}
            title={user.foto_url ? 'Trocar foto' : 'Adicionar foto'}
            disabled={fotoBusy}
            onClick={() => fileRef.current?.click()}
          >
            <i className={`fa-solid ${fotoBusy ? 'fa-spinner fa-spin' : 'fa-camera'}`} aria-hidden="true" />
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFotoChange} />
        </div>
        <div className="perfil-hero-texto">
          <h2 className="perfil-hero-nome">{user.nome}</h2>
          <p className="perfil-hero-cargo">
            {user.cargo && user.cargo !== user.perfil ? user.cargo : null}
            <span className="perfil-pill">{user.perfil}</span>
          </p>
          <p className="perfil-hero-empresa">
            <i className="fa-solid fa-building" aria-hidden="true" /> {nomeEmpresa}
          </p>
          <div className="perfil-hero-acoes">
            <button type="button" className="btn-settings-secondary text-xs" disabled={fotoBusy}
              onClick={() => fileRef.current?.click()}>
              <i className="fa-solid fa-upload mr-1.5" aria-hidden="true" />
              {user.foto_url ? 'Trocar foto' : 'Adicionar foto'}
            </button>
            {user.foto_url && (
              <button type="button" className="btn-settings-ghost text-xs text-red-500" disabled={fotoBusy}
                onClick={() => salvarFoto(null)}>
                <i className="fa-solid fa-trash mr-1.5" aria-hidden="true" />Remover foto
              </button>
            )}
          </div>
          <p className="perfil-hero-hint">Foto quadrada fica melhor. PNG, JPG ou WEBP, até 2 MB.</p>
        </div>
      </section>

      {/* Meus dados */}
      <SettingCard title="Meus dados" description="Nome e telefone você edita aqui; login e senha ficam em Conta e segurança.">
        <div className="settings-grid-2">
          <FieldRow label="Nome" htmlFor="perfil-nome" required>
            <input id="perfil-nome" className="input-dorfic w-full text-sm" value={nome}
              onChange={e => { setNome(e.target.value); setDirty(true); }}
              placeholder="Seu nome" autoComplete="name" />
          </FieldRow>
          <FieldRow label="Telefone" htmlFor="perfil-telefone">
            <input id="perfil-telefone" className="input-dorfic w-full text-sm" value={telefone}
              onInput={e => { setTelefone(maskBrazilianPhone(e.currentTarget.value)); setDirty(true); }}
              placeholder="(00) 00000-0000" autoComplete="tel" inputMode="tel" />
          </FieldRow>
        </div>
        <div className="perfil-info-lista">
          <InfoRow icon="fa-envelope" label="E-mail / login de acesso" value={user.email} />
          <InfoRow icon="fa-user-tag" label="Cargo" value={user.cargo || user.perfil} />
          <InfoRow icon="fa-building" label="Empresa vinculada" value={nomeEmpresa} />
          {(ehGerente || ehMaster) && plano?.nome && (
            <InfoRow icon="fa-gem" label="Plano da empresa" value={plano.nome} />
          )}
          {membroDesde && (
            <InfoRow icon="fa-calendar-day" label="No sistema desde" value={membroDesde} />
          )}
        </div>
        <div className="perfil-salvar">
          <button type="button" className="btn-dorfic px-4 py-2 text-sm" disabled={!dirty || saving}
            onClick={salvarDados}>
            {saving
              ? <><i className="fa-solid fa-spinner fa-spin mr-1.5" aria-hidden="true" />Salvando…</>
              : <><i className="fa-solid fa-floppy-disk mr-1.5" aria-hidden="true" />Salvar meus dados</>}
          </button>
        </div>
      </SettingCard>

      {/* Conta e segurança do usuário */}
      <ContaSeguranca showToast={showToast} />

      {/* Seção da empresa */}
      <section className="perfil-empresa" aria-label="Perfil da empresa">
        <h2 className="perfil-empresa-titulo">Empresa</h2>
        {podeEditarEmpresa ? (
          <button type="button" className="perfil-empresa-card" onClick={onOpenEmpresa}>
            <EmpresaLogo src={empresa?.logo_url} nomeEmpresa={nomeEmpresa} variant="drawer" />
            <span className="perfil-empresa-texto">
              <span className="perfil-empresa-nome">Perfil da empresa</span>
              <span className="perfil-empresa-desc">{nomeEmpresa} — dados, logotipo e identidade</span>
            </span>
            <i className="fa-solid fa-chevron-right perfil-empresa-seta" aria-hidden="true" />
          </button>
        ) : (
          <div className="perfil-empresa-card perfil-empresa-card--leitura">
            <EmpresaLogo src={empresa?.logo_url} nomeEmpresa={nomeEmpresa} variant="drawer" />
            <span className="perfil-empresa-texto">
              <span className="perfil-empresa-nome">{nomeEmpresa}</span>
              <span className="perfil-empresa-desc">
                Você faz parte desta empresa. Apenas o gerente edita os dados e o logotipo dela.
              </span>
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
