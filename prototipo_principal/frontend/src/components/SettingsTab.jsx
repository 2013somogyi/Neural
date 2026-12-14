/**
 * SettingsTab — Full 7-category Settings hub for NEURAL ERP.
 * Categories:
 *   1. Dados da empresa
 *   2. Ordens de serviço
 *   3. Estoque e compras
 *   4. Financeiro
 *   6. Notificações
 *   7. Preferências do sistema
 */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, setAuthToken } from '../api/client';
import {
  maskBrazilianDocument,
  maskBrazilianPhone,
  isValidCNPJ,
} from '../utils/validation';

// ─── helpers ────────────────────────────────────────────────────────────────

function digitsOnly(v) { return String(v ?? '').replace(/\D/g, ''); }

function maskCEP(v) {
  const d = digitsOnly(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

function maskCNPJ(v) {
  return maskBrazilianDocument(v);
}

// Só renderiza <img> com fonte utilizável; logo_url vazio/inválido
// (ex.: nome de arquivo solto salvo no banco) vira placeholder, nunca
// ícone de imagem quebrada solto no painel.
function isUsableLogoSrc(src) {
  if (typeof src !== 'string') return false;
  const v = src.trim();
  return v.startsWith('data:image/') || v.startsWith('blob:')
    || v.startsWith('http://') || v.startsWith('https://') || v.startsWith('/');
}

// Persistência real das categorias de Configurações no backend
// (/api/configuracoes/:categoria). Antes o "salvar" era só um timer no
// navegador com toast de sucesso — nada chegava ao banco.
async function loadCategoria(categoria) {
  const r = await apiRequest(`/configuracoes/${categoria}`);
  return r?.dados || null;
}

// Carrega a categoria, guarda snapshot p/ o "Descartar" restaurar de
// verdade e avisa se a leitura falhar (antes qualquer erro virava
// "sem dados" e o usuário podia salvar por cima sem saber).
function useCategoriaSnapshot(categoria, apply, setFeedback) {
  const snapshotRef = useRef(null);
  useEffect(() => {
    let alive = true;
    loadCategoria(categoria)
      .then(dados => {
        if (!alive) return;
        apply(prev => {
          const merged = dados ? { ...prev, ...dados } : prev;
          snapshotRef.current = merged;
          return merged;
        });
      })
      .catch(err => {
        if (alive) setFeedback({ type: 'error', message: `Não foi possível carregar as configurações salvas: ${err.message || 'erro de leitura.'}` });
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return snapshotRef;
}

async function saveCategoria(categoria, dados) {
  return apiRequest(`/configuracoes/${categoria}`, {
    method: 'PUT',
    body: JSON.stringify({ dados }),
  });
}

function empresaToForm(empresa) {
  return {
    nome_juridico: empresa.nome_juridico || empresa.nome || '',
    nome: empresa.nome || '',
    cnpj: empresa.cnpj ? maskCNPJ(empresa.cnpj) : '',
    telefone: empresa.telefone ? maskBrazilianPhone(empresa.telefone) : '',
    email: empresa.email || '',
    logradouro: empresa.logradouro || '',
    numero: empresa.numero || '',
    complemento: empresa.complemento || '',
    bairro: empresa.bairro || '',
    cidade: empresa.cidade || '',
    uf: empresa.uf || '',
    cep: empresa.cep ? maskCEP(empresa.cep) : '',
    horario_funcionamento: empresa.horario_funcionamento || '',
    logo_url: empresa.logo_url || '',
  };
}

// ─── tiny primitives ────────────────────────────────────────────────────────

function SettingCard({ title, description, children }) {
  return (
    <div className="settings-card">
      <div className="settings-card-header">
        <h3 className="settings-card-title">{title}</h3>
        {description && <p className="settings-card-desc">{description}</p>}
      </div>
      <div className="settings-card-body">{children}</div>
    </div>
  );
}

function FieldRow({ label, htmlFor, required, error, children, hint }) {
  return (
    <div className="field-row">
      <label htmlFor={htmlFor} className="field-label">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {hint && !error && <p className="field-hint">{hint}</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}

function SwitchRow({ id, label, description, checked, onChange, disabled }) {
  return (
    <div className="switch-row">
      <div className="switch-row-text">
        <label htmlFor={id} className="switch-row-label">{label}</label>
        {description && <p className="switch-row-desc">{description}</p>}
      </div>
      <button
        id={id}
        role="switch"
        type="button"
        aria-checked={checked}
        onClick={() => !disabled && onChange(!checked)}
        disabled={disabled}
        className={`switch-toggle ${checked ? 'switch-on' : 'switch-off'}`}
      >
        <span className="switch-thumb" />
      </button>
    </div>
  );
}

function FeedbackBanner({ type, message, onClose }) {
  if (!message) return null;
  const styles = {
    success: 'feedback-success',
    error: 'feedback-error',
    warn: 'feedback-warn',
  };
  return (
    <div className={`feedback-banner ${styles[type] || styles.success}`} role="alert">
      <i className={`fa-solid ${type === 'success' ? 'fa-circle-check' : type === 'warn' ? 'fa-triangle-exclamation' : 'fa-circle-xmark'} mr-2`} />
      <span className="flex-1">{message}</span>
      {onClose && (
        <button type="button" onClick={onClose} className="ml-3 opacity-70 hover:opacity-100 text-lg leading-none">×</button>
      )}
    </div>
  );
}

function DirtyBar({ dirty, saving, onSave, onDiscard }) {
  useEffect(() => {
    window.__neuralSettingsDirty = dirty;
    return () => { window.__neuralSettingsDirty = false; };
  }, [dirty]);
  if (!dirty) return null;
  return (
    <div className="dirty-bar" role="status">
      <span className="dirty-bar-label">
        <i className="fa-solid fa-circle-dot text-orange-400 mr-1.5" />
        Alterações não salvas
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onDiscard}
          disabled={saving}
          className="btn-settings-secondary"
        >
          Descartar
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="btn-settings-primary"
        >
          {saving ? (
            <><i className="fa-solid fa-spinner fa-spin mr-1.5" />Salvando…</>
          ) : (
            <><i className="fa-solid fa-floppy-disk mr-1.5" />Salvar alterações</>
          )}
        </button>
      </div>
    </div>
  );
}

// ─── CATEGORY 1: Dados da empresa ───────────────────────────────────────────

function DadosEmpresaCategory({ showToast }) {
  const { empresa, setEmpresa } = useAuth();
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [logoError, setLogoError] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!empresa) return;
    const initial = empresaToForm(empresa);
    setForm(initial);
    setLogoPreview(initial.logo_url || null);
    setLogoError(false);
    setDirty(false);
    setErrors({});
  }, [empresa]);

  const set = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    setDirty(true);
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const e = {};
    if (!form.nome_juridico?.trim()) e.nome_juridico = 'Razão social é obrigatória.';
    if (!form.email?.trim()) e.email = 'E-mail é obrigatório.';
    if (!form.cnpj?.trim()) e.cnpj = 'CNPJ é obrigatório.';
    else if (!isValidCNPJ(form.cnpj)) e.cnpj = 'CNPJ inválido.';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      // Salva de verdade no backend (PUT /api/empresa). Antes esta tela
      // só atualizava o estado local e mostrava sucesso: ao atualizar a
      // página, logotipo e demais dados sumiam.
      const result = await apiRequest('/empresa', {
        method: 'PUT',
        body: JSON.stringify({
          nome_juridico: form.nome_juridico.trim(),
          nome: form.nome.trim() || form.nome_juridico.trim(),
          cnpj: digitsOnly(form.cnpj),
          telefone: digitsOnly(form.telefone),
          email: form.email.trim(),
          logradouro: form.logradouro.trim(),
          numero: form.numero.trim(),
          complemento: form.complemento.trim(),
          bairro: form.bairro.trim(),
          cidade: form.cidade.trim(),
          uf: form.uf.trim().toUpperCase(),
          cep: digitsOnly(form.cep),
          horario_funcionamento: form.horario_funcionamento,
          logo_url: logoPreview || null,
        }),
      });
      const saved = result?.empresa;
      if (!saved) throw new Error('O servidor não confirmou o salvamento. Tente novamente.');
      setEmpresa(prev => ({ ...prev, ...saved }));
      setForm(empresaToForm(saved));
      setLogoPreview(saved.logo_url || null);
      setLogoError(false);
      setDirty(false);
      setFeedback({ type: 'success', message: 'Perfil da empresa atualizado.' });
      showToast('Perfil da empresa salvo!');
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Não foi possível salvar os dados da empresa.' });
      showToast('Erro ao salvar os dados da empresa.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    if (!empresa) return;
    if (!window.confirm('Descartar todas as alterações?')) return;
    setForm(empresaToForm(empresa));
    setLogoPreview(empresa.logo_url || null);
    setLogoError(false);
    setDirty(false);
    setErrors({});
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) {
      setFeedback({ type: 'error', message: 'Envie uma imagem PNG, JPG ou SVG de até 2 MB.' });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = ev => { setLogoPreview(ev.target.result); setLogoError(false); setDirty(true); };
    reader.readAsDataURL(file);
  };

  if (!form) {
    return <div className="settings-loading"><i className="fa-solid fa-spinner fa-spin mr-2" />Carregando dados da empresa…</div>;
  }

  return (
    <div className="space-y-4">
      <FeedbackBanner {...feedback} onClose={() => setFeedback(null)} />
      <DirtyBar dirty={dirty} saving={saving} onSave={handleSave} onDiscard={handleDiscard} />

      <SettingCard title="Identidade e Logotipo" description="Informações legais e visuais que aparecem em OS e orçamentos.">
        {/* Logo */}
        <div className="logo-upload-area">
          <div className="logo-preview">
            {isUsableLogoSrc(logoPreview) && !logoError
              ? <img src={logoPreview} alt="Logo da empresa" className="logo-preview-img"
                  onError={() => setLogoError(true)} />
              : (
                <span className="logo-preview-empty">
                  <i className="fa-solid fa-image" aria-hidden="true" />
                  <span>Sem logotipo</span>
                </span>
              )}
          </div>
          <div className="logo-upload-controls">
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-settings-secondary text-xs">
              <i className="fa-solid fa-upload mr-1.5" />{isUsableLogoSrc(logoPreview) && !logoError ? 'Substituir logotipo' : 'Enviar logotipo'}
            </button>
            {isUsableLogoSrc(logoPreview) && !logoError && (
              <button type="button" onClick={() => { setLogoPreview(null); setLogoError(false); setDirty(true); }} className="btn-settings-ghost text-xs text-red-500">
                <i className="fa-solid fa-trash mr-1.5" />Remover
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
            <p className="text-xs text-[var(--text-secondary)]">PNG, JPG ou SVG. Máx. 2 MB.</p>
          </div>
        </div>

        <div className="settings-grid-2 mt-4">
          <FieldRow label="Razão Social" htmlFor="s-razao" required error={errors.nome_juridico}>
            <input id="s-razao" className="input-dorfic w-full text-sm" value={form.nome_juridico}
              onChange={e => set('nome_juridico', e.target.value)} placeholder="Nome jurídico completo" />
          </FieldRow>
          <FieldRow label="Nome Fantasia" htmlFor="s-fantasia">
            <input id="s-fantasia" className="input-dorfic w-full text-sm" value={form.nome}
              onChange={e => set('nome', e.target.value)} placeholder="Nome fantasia / comercial" />
          </FieldRow>
          <FieldRow label="CNPJ" htmlFor="s-cnpj" error={errors.cnpj}>
            <input id="s-cnpj" className="input-dorfic w-full text-sm" value={form.cnpj}
              onInput={e => set('cnpj', maskCNPJ(e.currentTarget.value))} placeholder="00.000.000/0001-00" />
          </FieldRow>
          <FieldRow label="Telefone" htmlFor="s-tel">
            <input id="s-tel" className="input-dorfic w-full text-sm" value={form.telefone}
              onInput={e => set('telefone', maskBrazilianPhone(e.currentTarget.value))} placeholder="(00) 00000-0000" />
          </FieldRow>
          <FieldRow label="E-mail" htmlFor="s-email" required error={errors.email}>
            <input id="s-email" type="email" className="input-dorfic w-full text-sm" value={form.email}
              onChange={e => set('email', e.target.value)} placeholder="contato@empresa.com" />
          </FieldRow>
        </div>
      </SettingCard>

      <SettingCard title="Endereço" description="Endereço exibido em documentos e OS.">
        <div className="settings-grid-2">
          <FieldRow label="CEP" htmlFor="s-cep">
            <input id="s-cep" className="input-dorfic w-full text-sm" value={form.cep}
              onInput={e => set('cep', maskCEP(e.currentTarget.value))} placeholder="00000-000" />
          </FieldRow>
          <FieldRow label="Logradouro" htmlFor="s-logr">
            <input id="s-logr" className="input-dorfic w-full text-sm" value={form.logradouro}
              onChange={e => set('logradouro', e.target.value)} placeholder="Rua, Av., Travessa…" />
          </FieldRow>
          <FieldRow label="Bairro" htmlFor="s-bairro">
            <input id="s-bairro" className="input-dorfic w-full text-sm" value={form.bairro}
              onChange={e => set('bairro', e.target.value)} />
          </FieldRow>
          <FieldRow label="Cidade" htmlFor="s-cidade">
            <input id="s-cidade" className="input-dorfic w-full text-sm" value={form.cidade}
              onChange={e => set('cidade', e.target.value)} />
          </FieldRow>
          <FieldRow label="Estado (UF)" htmlFor="s-uf">
            <input id="s-uf" className="input-dorfic w-full text-sm" value={form.uf}
              onChange={e => set('uf', e.target.value.toUpperCase().slice(0, 2))} placeholder="SP" maxLength={2} />
          </FieldRow>
          <FieldRow label="Número" htmlFor="s-num">
            <input id="s-num" className="input-dorfic w-full text-sm" value={form.numero}
              onChange={e => set('numero', e.target.value)} placeholder="123" />
          </FieldRow>
          <div className="md:col-span-2">
            <FieldRow label="Complemento" htmlFor="s-comp">
              <input id="s-comp" className="input-dorfic w-full text-sm" value={form.complemento}
                onChange={e => set('complemento', e.target.value)} placeholder="Sala, apto, bloco… (opcional)" />
            </FieldRow>
          </div>
        </div>
      </SettingCard>

      <SettingCard title="Horário de Funcionamento" description="Informe os horários exibidos em documentos.">
        <FieldRow label="Horário de funcionamento" htmlFor="s-horario">
          <input id="s-horario" className="input-dorfic w-full text-sm" value={form.horario_funcionamento}
            onChange={e => set('horario_funcionamento', e.target.value)} placeholder="Ex.: Seg–Sex 08h–18h, Sáb 08h–13h" />
        </FieldRow>
      </SettingCard>
    </div>
  );
}

// ─── CATEGORY 2: Ordens de serviço ──────────────────────────────────────────

const OS_STATUS_LIST = ['Aberta', 'Em Orçamento', 'Aprovada', 'Em Atendimento', 'Aguardando Peças', 'Concluída', 'Cancelada'];

function OrdensServicoCategory({ showToast }) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [cfg, setCfg] = useState({
    numeracaoAutomatica: true,
    garantiaServicoDias: 90,
    validadeOrcamentoDias: 15,
    permitirDescontoOrcamento: true,
    exigirIdentificacaoEquipamento: false,
    exigirDescricaoProblema: true,
    rodapeImpressao: '',
    termosPadrao: '',
  });

  const set = (field, value) => { setCfg(p => ({ ...p, [field]: value })); setDirty(true); };

  const snapshotRef = useCategoriaSnapshot('ordens-servico', setCfg, setFeedback);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveCategoria('ordens-servico', cfg);
      snapshotRef.current = cfg;
      setDirty(false);
      setFeedback({ type: 'success', message: 'Configurações de OS salvas.' });
      showToast('Configurações de OS salvas!');
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Não foi possível salvar.' });
      showToast('Erro ao salvar as configurações.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const handleDiscard = () => {
    if (!window.confirm('Descartar alterações?')) return;
    if (snapshotRef.current) setCfg(snapshotRef.current);
    setDirty(false);
  };

  return (
    <div className="space-y-4">
      <FeedbackBanner {...feedback} onClose={() => setFeedback(null)} />
      <DirtyBar dirty={dirty} saving={saving} onSave={handleSave} onDiscard={handleDiscard} />

      <SettingCard title="Numeração" description="Controle como os números das OS são gerados.">
        <SwitchRow
          id="os-num-auto"
          label="Numeração automática de OS"
          description="O sistema gera o próximo número sequencialmente. Desative apenas se quiser controle manual."
          checked={cfg.numeracaoAutomatica}
          onChange={v => set('numeracaoAutomatica', v)}
        />
      </SettingCard>

      <SettingCard title="Garantias" description="Prazos padrão aplicados quando não informados manualmente.">
        <div className="settings-grid-2">
          <FieldRow label="Garantia padrão da OS (dias)" htmlFor="os-gar-serv">
            <input id="os-gar-serv" type="number" min={0} max={365} className="input-dorfic w-full text-sm"
              value={cfg.garantiaServicoDias} onChange={e => set('garantiaServicoDias', Number(e.target.value))} />
          </FieldRow>
        </div>
      </SettingCard>

      <SettingCard title="Orçamentos" description="Regras para emissão e validade de orçamentos.">
        <div className="settings-grid-2">
          <FieldRow label="Validade do orçamento (dias)" htmlFor="os-validade-orc">
            <input id="os-validade-orc" type="number" min={1} max={365} className="input-dorfic w-full text-sm"
              value={cfg.validadeOrcamentoDias} onChange={e => set('validadeOrcamentoDias', Number(e.target.value))} />
          </FieldRow>
        </div>
        <div className="mt-3">
          <SwitchRow
            id="os-desc-orc"
            label="Permitir descontos em orçamentos"
            description="Habilita o campo de desconto ao emitir um orçamento para o cliente."
            checked={cfg.permitirDescontoOrcamento}
            onChange={v => set('permitirDescontoOrcamento', v)}
          />
        </div>
      </SettingCard>

      <SettingCard title="Regras de abertura" description="Campos obrigatórios ao criar uma nova OS.">
        <div className="space-y-1">
          <SwitchRow
            id="os-req-ident"
            label="Exigir identificação do equipamento"
            description="Bloqueia a criação da OS se o número de série / identificador não for informado."
            checked={cfg.exigirIdentificacaoEquipamento}
            onChange={v => set('exigirIdentificacaoEquipamento', v)}
          />
          <SwitchRow
            id="os-req-desc"
            label="Exigir descrição do problema"
            description="O campo 'Relato do problema' torna-se obrigatório."
            checked={cfg.exigirDescricaoProblema}
            onChange={v => set('exigirDescricaoProblema', v)}
          />
        </div>
      </SettingCard>

      <SettingCard title="Fluxo de Status" description="Estágios disponíveis para Ordens de Serviço (gerenciados pelo sistema).">
        <div className="os-status-list">
          {OS_STATUS_LIST.map((s, i) => (
            <div key={s} className="os-status-chip">
              <span className="os-status-num">{i + 1}</span>
              <span>{s}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-[var(--text-secondary)] mt-2">
          A ordem e os nomes dos estágios são fixos do sistema; as transições permitidas aparecem na edição da OS.
        </p>
      </SettingCard>

      <SettingCard title="Impressão e documentos" description="Texto exibido no rodapé dos relatórios em PDF e termos padrão.">
        <FieldRow label="Rodapé de impressão" htmlFor="os-rodape">
          <textarea id="os-rodape" rows={2} className="input-dorfic w-full text-sm resize-none"
            value={cfg.rodapeImpressao} onChange={e => set('rodapeImpressao', e.target.value)}
            placeholder="Texto exibido no rodapé dos relatórios em PDF." />
        </FieldRow>
        <div className="mt-3">
          <FieldRow label="Termos e condições padrão" htmlFor="os-termos"
            hint="Exibido no rodapé dos relatórios em PDF, junto da validade do orçamento.">
            <textarea id="os-termos" rows={4} className="input-dorfic w-full text-sm resize-y"
              value={cfg.termosPadrao} onChange={e => set('termosPadrao', e.target.value)}
              placeholder="Ex.: Equipamentos não retirados em 90 dias…" />
          </FieldRow>
        </div>
      </SettingCard>
    </div>
  );
}

// ─── CATEGORY 3: Estoque e compras ──────────────────────────────────────────

function EstoqueComprasCategory({ showToast }) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [cfg, setCfg] = useState({
    estoqueMinimoGlobal: 2,
    metodoCusto: 'media',
  });

  const set = (field, value) => { setCfg(p => ({ ...p, [field]: value })); setDirty(true); };

  const snapshotRef = useCategoriaSnapshot('estoque-compras', setCfg, setFeedback);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveCategoria('estoque-compras', cfg);
      snapshotRef.current = cfg;
      setDirty(false);
      setFeedback({ type: 'success', message: 'Configurações de estoque salvas.' });
      showToast('Configurações de estoque salvas!');
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Não foi possível salvar.' });
      showToast('Erro ao salvar as configurações.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const handleDiscard = () => {
    if (!window.confirm('Descartar alterações?')) return;
    if (snapshotRef.current) setCfg(snapshotRef.current);
    setDirty(false);
  };

  return (
    <div className="space-y-4">
      <FeedbackBanner {...feedback} onClose={() => setFeedback(null)} />
      <DirtyBar dirty={dirty} saving={saving} onSave={handleSave} onDiscard={handleDiscard} />

      <SettingCard title="Controle de estoque" description="O saldo nunca fica negativo: saídas acima do saldo são bloqueadas.">
        <FieldRow label="Estoque mínimo global padrão (unidades)" htmlFor="est-min"
          hint="Usado como valor padrão ao cadastrar novas peças.">
          <input id="est-min" type="number" min={0} className="input-dorfic w-full text-sm"
            value={cfg.estoqueMinimoGlobal}
            onChange={e => set('estoqueMinimoGlobal', Number(e.target.value))} />
        </FieldRow>
      </SettingCard>

      <SettingCard title="Custeio" description="Cálculo do custo das peças nas entradas de estoque.">
        <div>
          <FieldRow label="Método de custo de peças" htmlFor="est-custo"
            hint="Critério usado ao registrar uma entrada com custo unitário informado.">
            <select id="est-custo" className="input-dorfic w-full text-sm"
              value={cfg.metodoCusto} onChange={e => set('metodoCusto', e.target.value)}>
              <option value="media">Custo médio</option>
              <option value="ultimo">Último preço de compra</option>
            </select>
          </FieldRow>
        </div>
      </SettingCard>
    </div>
  );
}

// ─── CATEGORY 4: Financeiro ──────────────────────────────────────────────────

function FinanceiroCategory({ showToast }) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [cfg, setCfg] = useState({
    margemLucroDefault: 40,
    permitirDescontoOS: true,
  });

  const set = (field, value) => { setCfg(p => ({ ...p, [field]: value })); setDirty(true); };

  const snapshotRef = useCategoriaSnapshot('financeiro', setCfg, setFeedback);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveCategoria('financeiro', cfg);
      snapshotRef.current = cfg;
      setDirty(false);
      setFeedback({ type: 'success', message: 'Configurações financeiras salvas.' });
      showToast('Configurações financeiras salvas!');
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Não foi possível salvar.' });
      showToast('Erro ao salvar as configurações.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const handleDiscard = () => {
    if (!window.confirm('Descartar alterações?')) return;
    if (snapshotRef.current) setCfg(snapshotRef.current);
    setDirty(false);
  };

  return (
    <div className="space-y-4">
      <FeedbackBanner {...feedback} onClose={() => setFeedback(null)} />
      <DirtyBar dirty={dirty} saving={saving} onSave={handleSave} onDiscard={handleDiscard} />

      <SettingCard title="Precificação" description="Margens e descontos aplicados nas vendas.">
        <div className="settings-grid-2">
          <FieldRow label="Margem de lucro padrão (%)" htmlFor="fin-margem"
            hint="Sugestão de margem aplicada ao precificar uma nova peça ou serviço.">
            <input id="fin-margem" type="number" min={0} max={1000} className="input-dorfic w-full text-sm"
              value={cfg.margemLucroDefault} onChange={e => set('margemLucroDefault', Number(e.target.value))} />
          </FieldRow>
        </div>
        <div className="mt-3">
          <SwitchRow
            id="fin-desc-os"
            label="Permitir descontos em Ordens de Serviço"
            description="Habilita o campo de desconto na tela de edição de OS."
            checked={cfg.permitirDescontoOS}
            onChange={v => set('permitirDescontoOS', v)}
          />
        </div>
      </SettingCard>

    </div>
  );
}

// ─── CATEGORY 6: Notificações ────────────────────────────────────────────────

const NOTIFICATION_EVENTS = [
  { id: 'nova_os', label: 'Nova OS criada', group: 'OS' },
  { id: 'os_aprovada', label: 'OS Aprovada', group: 'OS' },
  { id: 'os_concluida', label: 'OS Concluída', group: 'OS' },
  { id: 'estoque_baixo', label: 'Estoque abaixo do mínimo', group: 'Estoque' },
];

function NotificacoesCategory({ showToast }) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [events, setEvents] = useState(() =>
    Object.fromEntries(NOTIFICATION_EVENTS.map(e => [e.id, { inApp: true, email: false, whatsapp: false }]))
  );

  const toggleChannel = (id, channel) => {
    setEvents(prev => ({ ...prev, [id]: { ...prev[id], [channel]: !prev[id][channel] } }));
    setDirty(true);
  };

  const snapshotRef = useCategoriaSnapshot('notificacoes', setEvents, setFeedback);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveCategoria('notificacoes', events);
      snapshotRef.current = events;
      setDirty(false);
      setFeedback({ type: 'success', message: 'Configurações de notificação salvas.' });
      showToast('Notificações configuradas!');
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Não foi possível salvar.' });
      showToast('Erro ao salvar as configurações.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const handleDiscard = () => {
    if (!window.confirm('Descartar alterações?')) return;
    if (snapshotRef.current) setEvents(snapshotRef.current);
    setDirty(false);
  };

  const groups = [...new Set(NOTIFICATION_EVENTS.map(e => e.group))];

  return (
    <div className="space-y-4">
      <FeedbackBanner {...feedback} onClose={() => setFeedback(null)} />
      <DirtyBar dirty={dirty} saving={saving} onSave={handleSave} onDiscard={handleDiscard} />

      <div className="feedback-banner feedback-warn">
        <i className="fa-solid fa-triangle-exclamation mr-2" />
        <span>E-mail e WhatsApp requerem integração ativa no backend. Canais externos desabilitados.</span>
      </div>

      {groups.map(group => (
        <SettingCard key={group} title={`Grupo: ${group}`}>
          <div className="notif-table-wrapper">
            <table className="notif-table">
              <thead>
                <tr>
                  <th className="notif-th notif-th-event">Evento</th>
                  <th className="notif-th">In-App</th>
                  <th className="notif-th notif-disabled-col">E-mail</th>
                  <th className="notif-th notif-disabled-col">WhatsApp</th>
                </tr>
              </thead>
              <tbody>
                {NOTIFICATION_EVENTS.filter(e => e.group === group).map(ev => (
                  <tr key={ev.id} className="notif-row">
                    <td className="notif-td-event">{ev.label}</td>
                    <td className="notif-td">
                      <button
                        role="switch"
                        aria-checked={events[ev.id]?.inApp}
                        type="button"
                        onClick={() => toggleChannel(ev.id, 'inApp')}
                        className={`switch-toggle ${events[ev.id]?.inApp ? 'switch-on' : 'switch-off'}`}
                      ><span className="switch-thumb" /></button>
                    </td>
                    <td className="notif-td notif-disabled-col">
                      <span className="text-xs text-[var(--text-secondary)] opacity-50">Indisponível</span>
                    </td>
                    <td className="notif-td notif-disabled-col">
                      <span className="text-xs text-[var(--text-secondary)] opacity-50">Indisponível</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SettingCard>
      ))}
    </div>
  );
}

// ─── CATEGORY 7: Preferências do sistema ────────────────────────────────────

function PreferenciasCategory({ showToast }) {
  const { isDarkMode, themePreference, setThemePreference } = useAuth();
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [prefs, setPrefs] = useState({
    theme: themePreference || 'system',
    timezone: 'America/Sao_Paulo',
    dateFormat: 'DD/MM/YYYY',
    tableDensity: 'normal',
    rowsPerPage: 20,
  });

  const set = (field, value) => { setPrefs(p => ({ ...p, [field]: value })); setDirty(true); };

  const snapshotRef = useCategoriaSnapshot('preferencias', updater => setPrefs(prev => { const next = updater(prev); return { ...next, theme: themePreference || next.theme }; }), setFeedback);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveCategoria('preferencias', prefs);
      snapshotRef.current = prefs;
      await apiRequest('/preferencias', {
        method: 'PUT',
        body: JSON.stringify({
          densidade_tabela: prefs.tableDensity,
          linhas_por_pagina: Number(prefs.rowsPerPage),
        }),
      });
      if (prefs.theme !== themePreference) setThemePreference(prefs.theme);
      setDirty(false);
      setFeedback({ type: 'success', message: 'Preferências salvas.' });
      showToast('Preferências atualizadas!');
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Não foi possível salvar as preferências.' });
      showToast('Erro ao salvar as preferências.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const handleDiscard = () => {
    if (!window.confirm('Descartar alterações?')) return;
    if (snapshotRef.current) setPrefs({ ...snapshotRef.current, theme: themePreference });
    setDirty(false);
  };

  const ThemeOption = ({ value, icon, label }) => (
    <button
      type="button"
      onClick={() => set('theme', value)}
      className={`theme-option ${prefs.theme === value ? 'theme-option-active' : ''}`}
    >
      <i className={`fa-solid ${icon} text-lg`} />
      <span className="text-xs font-semibold mt-1">{label}</span>
    </button>
  );

  return (
    <div className="space-y-4">
      <FeedbackBanner {...feedback} onClose={() => setFeedback(null)} />
      <DirtyBar dirty={dirty} saving={saving} onSave={handleSave} onDiscard={handleDiscard} />

      <SettingCard title="Aparência" description="Preferência visual pessoal — salva por usuário.">
        <div className="theme-options-row">
          <ThemeOption value="light" icon="fa-sun" label="Claro" />
          <ThemeOption value="dark" icon="fa-moon" label="Escuro" />
          <ThemeOption value="system" icon="fa-display" label="Automático" />
        </div>
      </SettingCard>

      <SettingCard title="Localização" description="Formato de datas e fuso horário exibidos no sistema.">
        <div className="settings-grid-2">
          <FieldRow label="Fuso horário" htmlFor="pref-tz">
            <select id="pref-tz" className="input-dorfic w-full text-sm"
              value={prefs.timezone} onChange={e => set('timezone', e.target.value)}>
              <option value="America/Sao_Paulo">America/São_Paulo (GMT-3)</option>
              <option value="America/Manaus">America/Manaus (GMT-4)</option>
              <option value="America/Belem">America/Belém (GMT-3)</option>
              <option value="America/Fortaleza">America/Fortaleza (GMT-3)</option>
            </select>
          </FieldRow>
          <FieldRow label="Formato de data" htmlFor="pref-date">
            <select id="pref-date" className="input-dorfic w-full text-sm"
              value={prefs.dateFormat} onChange={e => set('dateFormat', e.target.value)}>
              <option value="DD/MM/YYYY">DD/MM/AAAA</option>
              <option value="MM/DD/YYYY">MM/DD/AAAA</option>
              <option value="YYYY-MM-DD">AAAA-MM-DD</option>
            </select>
          </FieldRow>
        </div>
      </SettingCard>

      <SettingCard title="Exibição de tabelas" description="Padrões visuais para listagens e grades de dados.">
        <div className="settings-grid-2">
          <FieldRow label="Densidade das tabelas" htmlFor="pref-density">
            <select id="pref-density" className="input-dorfic w-full text-sm"
              value={prefs.tableDensity} onChange={e => set('tableDensity', e.target.value)}>
              <option value="compact">Compacta</option>
              <option value="normal">Normal</option>
              <option value="comfortable">Confortável</option>
            </select>
          </FieldRow>
          <FieldRow label="Linhas por página padrão" htmlFor="pref-rows">
            <select id="pref-rows" className="input-dorfic w-full text-sm"
              value={prefs.rowsPerPage} onChange={e => set('rowsPerPage', Number(e.target.value))}>
              {[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </FieldRow>
        </div>
      </SettingCard>
    </div>
  );
}

// ─── Perfil da empresa (acesso pelo rodapé do drawer) ──────────────────────
// Antes era a categoria "Dados da empresa" das Configurações. Agora é o
// perfil da empresa: dados + logotipo e, para o gerente, conta e
// segurança (trocar login/senha com validação por e-mail).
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

export function PerfilEmpresaTab({ showToast }) {
  const { user } = useAuth();
  const podeEditar = ['Gerente', 'Master'].includes(user?.perfil);
  return (
    <div className="space-y-4">
      <div className="settings-page-header">
        <h1 className="settings-page-title">Perfil da empresa</h1>
        <p className="settings-page-subtitle">
          Dados, logotipo e conta de acesso da sua empresa.
        </p>
      </div>
      {podeEditar ? (
        <DadosEmpresaCategory showToast={showToast} />
      ) : (
        <SettingCard title="Perfil da empresa"
          description="Apenas o gerente pode editar os dados da empresa.">
          <p className="text-sm text-[var(--text-secondary)]">
            Fale com o gerente da empresa para atualizar cadastro e logotipo.
          </p>
        </SettingCard>
      )}
      <ContaSeguranca showToast={showToast} />
    </div>
  );
}

// ─── CATEGORIES CONFIG ───────────────────────────────────────────────────────

const CATEGORIES = [
  { id: 'os',            label: 'Ordens de serviço',         icon: 'fa-screwdriver-wrench', Component: OrdensServicoCategory },
  { id: 'estoque',       label: 'Estoque e compras',         icon: 'fa-boxes-stacked',      Component: EstoqueComprasCategory },
  { id: 'financeiro',    label: 'Financeiro',                icon: 'fa-wallet',             Component: FinanceiroCategory },
  { id: 'notificacoes',  label: 'Notificações',              icon: 'fa-bell',               Component: NotificacoesCategory },
  { id: 'preferencias',  label: 'Preferências do sistema',   icon: 'fa-sliders',            Component: PreferenciasCategory },
];

// ─── ROOT COMPONENT ──────────────────────────────────────────────────────────

export function SettingsTab({ showToast }) {
  const [activeId, setActiveId] = useState('os');
  const [navFade, setNavFade] = useState({ left: false, right: false });
  const navScrollRef = useRef(null);
  const bodyRef = useRef(null);
  const active = CATEGORIES.find(c => c.id === activeId);
  const ActiveComponent = active?.Component;

  // Indica visualmente que a faixa de categorias rola na horizontal
  // (mobile/tablet): fade nas bordas conforme a posição da rolagem.
  const updateNavFade = useCallback(() => {
    const el = navScrollRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setNavFade({
      left: el.scrollLeft > 12,
      right: max > 12 && el.scrollLeft < max - 12,
    });
  }, []);

  useEffect(() => {
    updateNavFade();
    window.addEventListener('resize', updateNavFade);
    return () => window.removeEventListener('resize', updateNavFade);
  }, [updateNavFade]);

  // Mantém a categoria ativa visível dentro da faixa horizontal.
  useEffect(() => {
    const el = navScrollRef.current;
    if (!el || window.innerWidth >= 1024) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.querySelector('.settings-nav-item-active')
      ?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest', inline: 'nearest' });
    const t = setTimeout(updateNavFade, 350);
    return () => clearTimeout(t);
  }, [activeId, updateNavFade]);

  const selectCategory = (id) => {
    if (id !== activeId && window.__neuralSettingsDirty
      && !window.confirm('Há alterações não salvas nesta categoria. Trocar e descartar?')) return;
    setActiveId(id);
    // No mobile/tablet, se a pessoa já rolou o formulário, volta ao topo
    // do painel para a nova categoria começar do início (a faixa de
    // categorias fica fixa logo abaixo do cabeçalho do sistema).
    if (window.innerWidth < 1024 && bodyRef.current) {
      const headerH = 64; // cabeçalho fixo do sistema (h-16)
      const navH = navScrollRef.current?.closest('.settings-sidenav')?.offsetHeight ?? 0;
      const target = bodyRef.current.getBoundingClientRect().top
        + window.scrollY - headerH - navH - 24;
      if (window.scrollY > target + 8) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: Math.max(target, 0), behavior: reduce ? 'auto' : 'smooth' });
      }
    }
  };

  return (
    <div className="settings-layout">
      {/* Page header */}
      <div className="settings-page-header">
        <h1 className="settings-page-title">Configurações</h1>
        <p className="settings-page-subtitle">Gerencie as preferências e regras de funcionamento da sua empresa.</p>
      </div>

      <div className="settings-body" ref={bodyRef}>
        {/* ── Navegação de categorias ──
            Desktop: lista lateral visível com ícones (padrão clássico).
            Mobile/tablet: faixa horizontal de abas visíveis e tocáveis,
            fixa abaixo do cabeçalho — sem dropdown escondendo opções. */}
        <nav
          aria-label="Categorias de configurações"
          className={`settings-sidenav${navFade.left ? ' settings-nav-fade-left' : ''}${navFade.right ? ' settings-nav-fade-right' : ''}`}
        >
          <div
            className="settings-nav-scroll"
            ref={navScrollRef}
            onScroll={updateNavFade}
          >
            {CATEGORIES.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectCategory(cat.id)}
                aria-current={activeId === cat.id ? 'page' : undefined}
                className={`settings-nav-item ${activeId === cat.id ? 'settings-nav-item-active' : ''}`}
              >
                <i className={`fa-solid ${cat.icon} settings-nav-icon`} aria-hidden="true" />
                <span>{cat.label}</span>
              </button>
            ))}
          </div>
        </nav>

        {/* ── Category content ── */}
        <div className="settings-content">
          {ActiveComponent && <ActiveComponent showToast={showToast} />}
        </div>
      </div>
    </div>
  );
}
