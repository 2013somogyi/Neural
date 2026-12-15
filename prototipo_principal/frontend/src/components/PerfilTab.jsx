/**
 * PerfilTab — "Meu perfil": primeira tela ao abrir o perfil no drawer.
 * Mostra o próprio usuário (foto, nome, cargo, login, empresa, plano)
 * numa lista uniforme de linhas com ícone. Nome/telefone editam ao
 * clicar na linha (modal, salvando de verdade via PUT /api/conta/perfil);
 * e-mail abre o fluxo de troca de login com código por e-mail (Conta e
 * segurança); plano abre a seleção de planos — só gerente. Dados da
 * empresa ficam nas Configurações (categoria "Dados da empresa").
 */
import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, setAuthToken } from '../api/client';
import UsuarioAvatar from './UsuarioAvatar';
import { SettingCard, FieldRow, FeedbackBanner } from './SettingsTab';
import { maskBrazilianPhone, isValidBrazilianPhone } from '../utils/validation';
import { subscriptionPlans, loadSubscriptionPlans } from '../utils/subscriptionPlans';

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

// Linha uniforme da lista "Meus dados": ícone em caixinha, rótulo em
// caixa alta e valor em destaque. Editável vira botão com lápis discreto;
// somente leitura não tem cara de botão.
function InfoRow({ icon, label, value, placeholder, onClick, ariaLabel }) {
  const conteudo = (
    <>
      <span className="perfil-info-icon"><i className={`fa-solid ${icon}`} aria-hidden="true" /></span>
      <span className="perfil-info-text">
        <span className="perfil-info-label">{label}</span>
        <span className={`perfil-info-value${value ? '' : ' perfil-info-value--vazio'}`}>
          {value || placeholder || 'Não informado'}
        </span>
      </span>
      {onClick && (
        <span className="perfil-info-editar" aria-hidden="true">
          <i className="fa-solid fa-pen" />
        </span>
      )}
    </>
  );
  if (!onClick) return <div className="perfil-info-row">{conteudo}</div>;
  return (
    <button type="button" className="perfil-info-row perfil-info-row--editavel"
      onClick={onClick} aria-label={ariaLabel || `Editar ${label.toLowerCase()}`}>
      {conteudo}
    </button>
  );
}

// Modal de edição de um campo (nome ou telefone): salva de verdade,
// sucesso só com confirmação do servidor, erro honesto dentro do modal.
function EditarCampoModal({ campo, valorInicial, onClose, onSalvar }) {
  const [valor, setValor] = useState(valorInicial || '');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState(null);
  const ehTelefone = campo === 'telefone';
  const titulo = ehTelefone ? 'Editar telefone' : 'Editar nome';

  const salvar = async () => {
    const limpo = valor.trim();
    if (!ehTelefone && limpo.length < 2) {
      setErro('Informe seu nome (mínimo 2 caracteres).');
      return;
    }
    if (ehTelefone && limpo && !isValidBrazilianPhone(limpo)) {
      setErro('Informe um telefone com DDD válido, ou deixe vazio para remover.');
      return;
    }
    setBusy(true); setErro(null);
    try {
      await onSalvar(ehTelefone ? { telefone: limpo } : { nome: limpo });
      onClose();
    } catch (err) {
      setErro(err.message || 'Não foi possível salvar. Tente novamente.');
    } finally { setBusy(false); }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={titulo}
      onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="modal-box w-full max-w-md">
        <div className="modal-header">
          <h3 className="modal-title">
            <i className={`fa-solid ${ehTelefone ? 'fa-phone' : 'fa-user'}`} aria-hidden="true" />
            {titulo}
          </h3>
          <button type="button" className="modal-close" aria-label="Fechar" disabled={busy} onClick={onClose}>
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
        <div className="modal-body space-y-3">
          <FeedbackBanner type={erro ? 'error' : null} message={erro} onClose={() => setErro(null)} />
          <FieldRow label={ehTelefone ? 'Telefone' : 'Nome'} htmlFor="perfil-editar-campo"
            required={!ehTelefone}
            hint={ehTelefone ? 'Com DDD. Deixe vazio para remover o telefone.' : null}>
            <input id="perfil-editar-campo" className="input-dorfic w-full text-sm" autoFocus
              value={valor}
              autoComplete={ehTelefone ? 'tel' : 'name'}
              inputMode={ehTelefone ? 'tel' : undefined}
              placeholder={ehTelefone ? '(00) 00000-0000' : 'Seu nome'}
              onInput={e => setValor(ehTelefone ? maskBrazilianPhone(e.currentTarget.value) : e.currentTarget.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !busy) salvar(); }} />
          </FieldRow>
        </div>
        <div className="modal-footer-end">
          <button type="button" className="btn-dorfic-secondary px-4 py-2 text-sm" disabled={busy} onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn-dorfic px-4 py-2 text-sm" disabled={busy} onClick={salvar}>
            {busy
              ? <><i className="fa-solid fa-spinner fa-spin mr-1.5" aria-hidden="true" />Salvando…</>
              : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Seleção de planos (só gerente): planos reais da API, plano atual
// marcado. Confirmar passa pelo checkout SIMULADO do sistema (mesmo
// padrão do cadastro, rotulado, sem cobrança real) e salva de verdade
// no backend; downgrade que estoura o limite volta erro honesto.
function PlanoModal({ planoAtual, uso, onClose, onTrocado, showToast }) {
  const [planos, setPlanos] = useState(subscriptionPlans);
  const [selecionado, setSelecionado] = useState(null);
  const [metodo, setMetodo] = useState('pix');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    let ativo = true;
    loadSubscriptionPlans()
      .then(lista => { if (ativo && lista.length) setPlanos(lista); })
      .catch(() => { /* mantém os planos conhecidos */ });
    return () => { ativo = false; };
  }, []);

  const atual = planos.find(p => p.codigo === planoAtual?.codigo) || null;
  const destino = planos.find(p => p.codigo === selecionado) || null;
  const ehDowngrade = Boolean(atual && destino && destino.price < atual.price);
  const usoMes = Number(uso?.usado || 0);

  const confirmar = async () => {
    if (!destino) return;
    setBusy(true); setErro(null);
    try {
      const result = await apiRequest('/empresa/assinatura/plano', {
        method: 'POST',
        body: JSON.stringify({
          plano: destino.codigo,
          pagamento_simulado: true,
          metodo_pagamento_simulado: metodo,
        }),
      });
      await onTrocado();
      showToast(result.message || `Plano alterado para ${destino.name}.`);
      onClose();
    } catch (err) {
      setErro(err.message || 'Não foi possível trocar de plano.');
    } finally { setBusy(false); }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Plano da empresa"
      onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="modal-box w-full max-w-lg">
        <div className="modal-header">
          <h3 className="modal-title">
            <i className="fa-solid fa-gem" aria-hidden="true" />
            Plano da empresa
          </h3>
          <button type="button" className="modal-close" aria-label="Fechar" disabled={busy} onClick={onClose}>
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
        <div className="modal-body space-y-3">
          <FeedbackBanner type={erro ? 'error' : null} message={erro} onClose={() => setErro(null)} />
          <div className="perfil-planos" role="radiogroup" aria-label="Escolha o plano">
            {planos.map(plan => {
              const ehAtual = plan.codigo === planoAtual?.codigo;
              const escolhido = selecionado === plan.codigo;
              return (
                <button key={plan.codigo} type="button" role="radio" aria-checked={escolhido}
                  disabled={ehAtual || busy}
                  className={`perfil-plano${escolhido ? ' perfil-plano--escolhido' : ''}${ehAtual ? ' perfil-plano--atual' : ''}`}
                  onClick={() => { setSelecionado(plan.codigo); setErro(null); }}>
                  <span className="perfil-plano-topo">
                    <span className="perfil-plano-nome">{plan.name}</span>
                    {ehAtual
                      ? <span className="perfil-pill">Plano atual</span>
                      : <span className="perfil-plano-preco">{plan.priceLabel}<small>/mês</small></span>}
                  </span>
                  <span className="perfil-plano-desc">{plan.description}</span>
                  <span className="perfil-plano-features">
                    {plan.features.map(f => (
                      <span key={f.text} className={f.locked ? 'perfil-plano-feature--off' : ''}>
                        <i className={`fa-solid ${f.locked ? 'fa-lock' : 'fa-check'}`} aria-hidden="true" />
                        {f.text}
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          {destino && ehDowngrade && (
            <div className="checkout-simulation-notice" role="note">
              <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
              <span>
                Ao voltar ao {destino.name}, Visão geral, Estoque, Relatórios avançados e
                importação/exportação ficam bloqueados e o limite passa a ser 100 OS por mês
                (você já registrou {usoMes} neste mês). Seus dados não são apagados.
              </span>
            </div>
          )}

          {destino && !ehDowngrade && (
            <>
              <fieldset className="checkout-methods">
                <legend>Forma de pagamento (simulada)</legend>
                <label className={`checkout-method${metodo === 'pix' ? ' checkout-method-selected' : ''}`}>
                  <input type="radio" name="perfil-plano-metodo" value="pix"
                    checked={metodo === 'pix'} onChange={() => setMetodo('pix')} />
                  <i className="fa-solid fa-qrcode" aria-hidden="true" />
                  <span><strong>Pix</strong><small>Confirmação imediata</small></span>
                </label>
                <label className={`checkout-method${metodo === 'card' ? ' checkout-method-selected' : ''}`}>
                  <input type="radio" name="perfil-plano-metodo" value="card"
                    checked={metodo === 'card'} onChange={() => setMetodo('card')} />
                  <i className="fa-regular fa-credit-card" aria-hidden="true" />
                  <span><strong>Cartão</strong><small>Ambiente demonstrativo</small></span>
                </label>
              </fieldset>
              <div className="checkout-simulation-notice" role="note">
                <i className="fa-solid fa-circle-info" aria-hidden="true" />
                <span>
                  Pagamento apenas simulado, igual ao cadastro: nenhum dado financeiro é
                  solicitado e não há cobrança real.
                </span>
              </div>
            </>
          )}
        </div>
        <div className="modal-footer-end">
          <button type="button" className="btn-dorfic-secondary px-4 py-2 text-sm" disabled={busy} onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn-dorfic px-4 py-2 text-sm"
            disabled={!destino || busy} onClick={confirmar}>
            {busy
              ? <><i className="fa-solid fa-spinner fa-spin mr-1.5" aria-hidden="true" />Trocando…</>
              : ehDowngrade
                ? `Confirmar volta ao ${destino?.name || 'plano'}`
                : destino
                  ? 'Simular pagamento e trocar de plano'
                  : 'Escolha um plano'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ContaSeguranca({ showToast, openRequest }) {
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

  // Clique na linha do e-mail (Meus dados) abre direto a troca de login.
  useEffect(() => {
    if (!openRequest?.mode || user?.perfil !== 'Gerente') return;
    setMode(openRequest.mode);
    setStep('solicitar');
    setFeedback(null);
    document.getElementById('conta-seguranca')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [openRequest, user?.perfil]);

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
    <div id="conta-seguranca">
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
    </div>
  );
}

export function PerfilUsuarioTab({ showToast }) {
  const { user, setUser, empresa, plano, uso, refreshSession } = useAuth();
  const [fotoBusy, setFotoBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [editando, setEditando] = useState(null); // 'nome' | 'telefone'
  const [planoAberto, setPlanoAberto] = useState(false);
  const [contaRequest, setContaRequest] = useState(null);
  const fileRef = useRef(null);

  if (!user) return null;

  const ehGerente = user.perfil === 'Gerente';
  const ehMaster = user.perfil === 'Master';
  const nomeEmpresa = empresa?.nome || empresa?.nome_juridico || 'Sua empresa';
  const membroDesde = user.criado_em
    ? new Date(user.criado_em).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    : null;

  const aplicarUsuarioSalvo = (saved) => {
    if (!saved) throw new Error('O servidor não confirmou o salvamento. Tente novamente.');
    setUser(prev => ({ ...prev, ...saved }));
  };

  // Salva um campo por vez (modal da linha clicada). Erro sobe para o
  // modal mostrar; sucesso só depois da confirmação do servidor.
  const salvarCampo = async (patch) => {
    const result = await apiRequest('/conta/perfil', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    aplicarUsuarioSalvo(result?.user);
    showToast('Perfil salvo!');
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

      {/* Meus dados: lista uniforme; clicar na linha edita */}
      <SettingCard title="Meus dados"
        description="Toque numa linha com lápis para alterar. E-mail e senha pedem código de verificação.">
        <div className="perfil-info-lista">
          <InfoRow icon="fa-user" label="Nome" value={user.nome}
            onClick={() => setEditando('nome')} />
          <InfoRow icon="fa-phone" label="Telefone"
            value={user.telefone ? maskBrazilianPhone(user.telefone) : null}
            placeholder="Não informado — toque para adicionar"
            onClick={() => setEditando('telefone')} />
          <InfoRow icon="fa-envelope" label="E-mail / login de acesso" value={user.email}
            onClick={ehGerente
              ? () => setContaRequest({ mode: 'login', nonce: Date.now() })
              : undefined}
            ariaLabel="Alterar e-mail de acesso com código de verificação" />
          <InfoRow icon="fa-user-tag" label="Cargo" value={user.cargo || user.perfil} />
          <InfoRow icon="fa-building" label="Empresa vinculada" value={nomeEmpresa} />
          {(ehGerente || ehMaster) && plano?.nome && (
            <InfoRow icon="fa-gem" label="Plano da empresa" value={plano.nome}
              onClick={() => setPlanoAberto(true)}
              ariaLabel="Ver e trocar o plano da empresa" />
          )}
          {membroDesde && (
            <InfoRow icon="fa-calendar-day" label="No sistema desde" value={membroDesde} />
          )}
        </div>
      </SettingCard>

      {/* Conta e segurança do usuário */}
      <ContaSeguranca showToast={showToast} openRequest={contaRequest} />

      {editando && (
        <EditarCampoModal
          campo={editando}
          valorInicial={editando === 'nome'
            ? user.nome || ''
            : user.telefone ? maskBrazilianPhone(user.telefone) : ''}
          onClose={() => setEditando(null)}
          onSalvar={salvarCampo}
        />
      )}
      {planoAberto && (
        <PlanoModal
          planoAtual={plano}
          uso={uso}
          onClose={() => setPlanoAberto(false)}
          onTrocado={async () => { await refreshSession().catch(() => {}); }}
          showToast={showToast}
        />
      )}
    </div>
  );
}
