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
import { apiRequest } from '../api/client';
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
  try {
    const r = await apiRequest(`/configuracoes/${categoria}`);
    return r?.dados || null;
  } catch {
    return null; // sem dados salvos (ou migration pendente): usa o padrão
  }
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
    if (form.cnpj && !isValidCNPJ(form.cnpj)) e.cnpj = 'CNPJ inválido.';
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
      setFeedback({ type: 'success', message: 'Dados da empresa atualizados.' });
      showToast('Dados da empresa salvos!');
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
    garantiaPecasDias: 90,
    garantiaServicoDias: 90,
    validadeOrcamentoDias: 15,
    permitirDescontoOrcamento: true,
    exigirIdentificacaoEquipamento: false,
    exigirDescricaoProblema: true,
    rodapeImpressao: '',
    termosPadrao: '',
  });

  const set = (field, value) => { setCfg(p => ({ ...p, [field]: value })); setDirty(true); };

  useEffect(() => {
    let alive = true;
    loadCategoria('ordens-servico').then(dados => {
      if (alive && dados) setCfg(prev => ({ ...prev, ...dados }));
    });
    return () => { alive = false; };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveCategoria('ordens-servico', cfg);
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
          <FieldRow label="Garantia de peças (dias)" htmlFor="os-gar-pecas">
            <input id="os-gar-pecas" type="number" min={0} max={3650} className="input-dorfic w-full text-sm"
              value={cfg.garantiaPecasDias} onChange={e => set('garantiaPecasDias', Number(e.target.value))} />
          </FieldRow>
          <FieldRow label="Garantia de mão de obra (dias)" htmlFor="os-gar-serv">
            <input id="os-gar-serv" type="number" min={0} max={3650} className="input-dorfic w-full text-sm"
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
          A ordem e os nomes dos estágios são fixos. Personalizações avançadas requerem configuração do backend.
        </p>
      </SettingCard>

      <SettingCard title="Impressão e documentos" description="Texto exibido no rodapé e termos padrão das OS.">
        <FieldRow label="Rodapé de impressão" htmlFor="os-rodape">
          <textarea id="os-rodape" rows={2} className="input-dorfic w-full text-sm resize-none"
            value={cfg.rodapeImpressao} onChange={e => set('rodapeImpressao', e.target.value)}
            placeholder="Texto exibido no rodapé de cada OS impressa." />
        </FieldRow>
        <div className="mt-3">
          <FieldRow label="Termos e condições padrão" htmlFor="os-termos"
            hint="Exibido no verso da OS ou no orçamento enviado ao cliente.">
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
    controlarEstoque: true,
    permitirEstoqueNegativo: false,
    estoqueMinimoGlobal: 2,
    reservaAutomatica: true,
    gatilhoDeducao: 'aprovacao',
    permitirComprasDiretas: true,
    exigirFornecedorComprasDiretas: false,
    metodoCusto: 'media',
  });

  const set = (field, value) => { setCfg(p => ({ ...p, [field]: value })); setDirty(true); };

  useEffect(() => {
    let alive = true;
    loadCategoria('estoque-compras').then(dados => {
      if (alive && dados) setCfg(prev => ({ ...prev, ...dados }));
    });
    return () => { alive = false; };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveCategoria('estoque-compras', cfg);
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
    setDirty(false);
  };

  return (
    <div className="space-y-4">
      <FeedbackBanner {...feedback} onClose={() => setFeedback(null)} />
      <DirtyBar dirty={dirty} saving={saving} onSave={handleSave} onDiscard={handleDiscard} />

      <SettingCard title="Controle de estoque" description="Defina como o estoque físico de peças é gerenciado.">
        <SwitchRow
          id="est-controlar"
          label="Ativar controle de estoque"
          description="Quando desativado, peças são adicionadas às OS sem movimentar saldos."
          checked={cfg.controlarEstoque}
          onChange={v => set('controlarEstoque', v)}
        />
        <div className={`mt-3 space-y-1 ${!cfg.controlarEstoque ? 'opacity-50 pointer-events-none' : ''}`}>
          <SwitchRow
            id="est-negativo"
            label="Permitir estoque negativo"
            description="Permite registrar saídas mesmo com saldo zero. Útil para ajustes reativos."
            checked={cfg.permitirEstoqueNegativo}
            onChange={v => set('permitirEstoqueNegativo', v)}
            disabled={!cfg.controlarEstoque}
          />
        </div>
        <div className={`mt-4 ${!cfg.controlarEstoque ? 'opacity-50 pointer-events-none' : ''}`}>
          <FieldRow label="Estoque mínimo global padrão (unidades)" htmlFor="est-min"
            hint="Usado como valor padrão ao cadastrar novas peças.">
            <input id="est-min" type="number" min={0} className="input-dorfic w-full text-sm"
              value={cfg.estoqueMinimoGlobal} disabled={!cfg.controlarEstoque}
              onChange={e => set('estoqueMinimoGlobal', Number(e.target.value))} />
          </FieldRow>
        </div>
      </SettingCard>

      <SettingCard title="Reserva e dedução de peças" description="Como as peças são reservadas e baixadas ao associá-las a uma OS.">
        <div className={`space-y-1 ${!cfg.controlarEstoque ? 'opacity-50 pointer-events-none' : ''}`}>
          <SwitchRow
            id="est-reserva"
            label="Reserva automática ao adicionar peça à OS"
            description="O saldo disponível é bloqueado imediatamente ao associar a peça, evitando venda dupla."
            checked={cfg.reservaAutomatica}
            onChange={v => set('reservaAutomatica', v)}
            disabled={!cfg.controlarEstoque}
          />
        </div>
        <div className={`mt-4 ${!cfg.controlarEstoque ? 'opacity-50 pointer-events-none' : ''}`}>
          <FieldRow label="Gatilho de dedução do estoque" htmlFor="est-gatilho"
            hint="Momento em que a saída é registrada de forma definitiva no saldo físico.">
            <select id="est-gatilho" className="input-dorfic w-full text-sm" disabled={!cfg.controlarEstoque}
              value={cfg.gatilhoDeducao} onChange={e => set('gatilhoDeducao', e.target.value)}>
              <option value="abertura">Ao adicionar item à OS</option>
              <option value="aprovacao">Na aprovação da OS</option>
              <option value="conclusao">Na conclusão da OS</option>
            </select>
          </FieldRow>
        </div>
      </SettingCard>

      <SettingCard title="Compras e custeio" description="Fluxo de compras e cálculo do custo de peças.">
        <SwitchRow
          id="est-compra-direta"
          label="Permitir compras diretas vinculadas a OS"
          description="Permite solicitar peças via compra direta de um fornecedor ao adicioná-las a uma OS."
          checked={cfg.permitirComprasDiretas}
          onChange={v => set('permitirComprasDiretas', v)}
        />
        <div className={`mt-1 ${!cfg.permitirComprasDiretas ? 'opacity-50 pointer-events-none' : ''}`}>
          <SwitchRow
            id="est-forn-obrig"
            label="Exigir seleção de fornecedor em compras diretas"
            description="Bloqueia a criação de compra direta sem selecionar um fornecedor cadastrado."
            checked={cfg.exigirFornecedorComprasDiretas}
            onChange={v => set('exigirFornecedorComprasDiretas', v)}
            disabled={!cfg.permitirComprasDiretas}
          />
        </div>
        <div className="mt-4">
          <FieldRow label="Método de custo de peças" htmlFor="est-custo"
            hint="Critério usado para valorizar o custo das peças nas OS.">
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

const PAYMENT_METHODS = [
  { id: 'pix', label: 'PIX', taxa: '0%', prazo: 'Imediato' },
  { id: 'dinheiro', label: 'Dinheiro', taxa: '0%', prazo: 'Imediato' },
  { id: 'cartao_debito', label: 'Cartão de débito', taxa: '1,5%', prazo: '1 dia' },
  { id: 'cartao_credito', label: 'Cartão de crédito', taxa: '3,0%', prazo: '30 dias' },
  { id: 'boleto', label: 'Boleto', taxa: '0%', prazo: 'D+2' },
];

function FinanceiroCategory({ showToast }) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [cfg, setCfg] = useState({
    gerarContasReceber: true,
    gerarContasPagar: true,
    margemLucroDefault: 40,
    permitirDescontoOS: true,
    activePayments: { pix: true, dinheiro: true, cartao_debito: true, cartao_credito: true, boleto: false },
  });

  const set = (field, value) => { setCfg(p => ({ ...p, [field]: value })); setDirty(true); };
  const togglePayment = (id) => {
    setCfg(p => ({ ...p, activePayments: { ...p.activePayments, [id]: !p.activePayments[id] } }));
    setDirty(true);
  };

  useEffect(() => {
    let alive = true;
    loadCategoria('financeiro').then(dados => {
      if (alive && dados) setCfg(prev => ({ ...prev, ...dados }));
    });
    return () => { alive = false; };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveCategoria('financeiro', cfg);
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
    setDirty(false);
  };

  return (
    <div className="space-y-4">
      <FeedbackBanner {...feedback} onClose={() => setFeedback(null)} />
      <DirtyBar dirty={dirty} saving={saving} onSave={handleSave} onDiscard={handleDiscard} />

      <SettingCard title="Lançamentos automáticos" description="Geração automática de registros financeiros ao concluir operações.">
        <div className="space-y-1">
          <SwitchRow
            id="fin-cr"
            label="Gerar contas a receber automaticamente"
            description="Cria um lançamento de contas a receber ao concluir uma OS."
            checked={cfg.gerarContasReceber}
            onChange={v => set('gerarContasReceber', v)}
          />
          <SwitchRow
            id="fin-cp"
            label="Gerar contas a pagar automaticamente"
            description="Cria um lançamento de contas a pagar ao receber uma compra."
            checked={cfg.gerarContasPagar}
            onChange={v => set('gerarContasPagar', v)}
          />
        </div>
      </SettingCard>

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

      <SettingCard title="Formas de pagamento" description="Ative ou desative formas aceitas. Taxas e prazos são informativos.">
        <div className="payment-method-list">
          {PAYMENT_METHODS.map(pm => (
            <div key={pm.id} className="payment-method-row">
              <div className="flex-1">
                <div className="font-semibold text-sm text-[var(--text-primary)]">{pm.label}</div>
                <div className="text-xs text-[var(--text-secondary)]">Taxa: {pm.taxa} · Prazo: {pm.prazo}</div>
              </div>
              <SwitchRow
                id={`pay-${pm.id}`}
                label=""
                checked={cfg.activePayments[pm.id] ?? false}
                onChange={() => togglePayment(pm.id)}
              />
            </div>
          ))}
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
  { id: 'os_vencida', label: 'OS em atraso', group: 'OS' },
  { id: 'estoque_baixo', label: 'Estoque abaixo do mínimo', group: 'Estoque' },
  { id: 'compra_pendente', label: 'Compra pendente', group: 'Estoque' },
  { id: 'produto_recebido', label: 'Produto recebido', group: 'Estoque' },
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

  useEffect(() => {
    let alive = true;
    loadCategoria('notificacoes').then(dados => {
      if (alive && dados) setEvents(prev => ({ ...prev, ...dados }));
    });
    return () => { alive = false; };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveCategoria('notificacoes', events);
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
    language: 'pt-BR',
    timezone: 'America/Sao_Paulo',
    dateFormat: 'DD/MM/YYYY',
    currency: 'BRL',
    tableDensity: 'normal',
    rowsPerPage: 20,
  });

  const set = (field, value) => { setPrefs(p => ({ ...p, [field]: value })); setDirty(true); };

  useEffect(() => {
    let alive = true;
    loadCategoria('preferencias').then(dados => {
      if (alive && dados) setPrefs(prev => ({ ...prev, ...dados, theme: themePreference || prev.theme }));
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveCategoria('preferencias', prefs);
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
    setPrefs(p => ({ ...p, theme: themePreference }));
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

      <SettingCard title="Localização" description="Formato de datas, moeda e fuso horário.">
        <div className="settings-grid-2">
          <FieldRow label="Idioma" htmlFor="pref-lang">
            <select id="pref-lang" className="input-dorfic w-full text-sm"
              value={prefs.language} onChange={e => set('language', e.target.value)}>
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en-US" disabled>English (US) — em breve</option>
            </select>
          </FieldRow>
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
          <FieldRow label="Moeda" htmlFor="pref-currency">
            <select id="pref-currency" className="input-dorfic w-full text-sm"
              value={prefs.currency} onChange={e => set('currency', e.target.value)}>
              <option value="BRL">BRL — Real brasileiro</option>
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

// ─── CATEGORIES CONFIG ───────────────────────────────────────────────────────

const CATEGORIES = [
  { id: 'empresa',       label: 'Dados da empresa',          icon: 'fa-building',          Component: DadosEmpresaCategory },
  { id: 'os',            label: 'Ordens de serviço',         icon: 'fa-screwdriver-wrench', Component: OrdensServicoCategory },
  { id: 'estoque',       label: 'Estoque e compras',         icon: 'fa-boxes-stacked',      Component: EstoqueComprasCategory },
  { id: 'financeiro',    label: 'Financeiro',                icon: 'fa-wallet',             Component: FinanceiroCategory },
  { id: 'notificacoes',  label: 'Notificações',              icon: 'fa-bell',               Component: NotificacoesCategory },
  { id: 'preferencias',  label: 'Preferências do sistema',   icon: 'fa-sliders',            Component: PreferenciasCategory },
];

// ─── ROOT COMPONENT ──────────────────────────────────────────────────────────

export function SettingsTab({ showToast }) {
  const [activeId, setActiveId] = useState('empresa');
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
