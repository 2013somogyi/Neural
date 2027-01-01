import React, { useState, useEffect, useRef } from 'react';
import { apiRequest } from '../api/client';
import { ExcelExportButton } from './ExcelExportButton';
import { TableFilterPanel, SearchClearButton } from './TableFilterPanel';
import { formatMoney } from '../utils/format';
import { exportToExcel } from '../utils/exportExcel';
import { mapOrdersToExcelRows, orderExcelHeaders } from '../utils/orderExcelRows';
import { useAuth } from '../context/AuthContext';
import { useVisibleRows } from '../hooks/useVisibleRows';
import { matchesSearch } from '../utils/search';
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

// Próxima ação do fluxo exibida direto na lista, para avançar a OS sem
// abrir a edição. Só transições permitidas; cancelar continua na edição.
const PROXIMA_ACAO_OS = {
  'Aberta': { destino: 'Em Orçamento', rotulo: 'Orçar', icone: 'fa-calculator' },
  'Em Orçamento': { destino: 'Aprovada', rotulo: 'Aprovar', icone: 'fa-thumbs-up' },
  'Aprovada': { destino: 'Em Atendimento', rotulo: 'Iniciar', icone: 'fa-screwdriver-wrench' },
  'Em Atendimento': { destino: 'Concluída', rotulo: 'Concluir', icone: 'fa-check' },
  'Aguardando Peças': { destino: 'Em Atendimento', rotulo: 'Retomar', icone: 'fa-play' }
};
// Filtros rápidos de status acima da lista: um toque, sem abrir o painel
// de filtros. Usam o mesmo filtro de status do painel (sincronizados).
const FILTROS_RAPIDOS_OS = [
  { valor: '', rotulo: 'Todas' },
  { valor: 'Aberta', rotulo: 'Abertas' },
  { valor: 'Em Orçamento', rotulo: 'Em orçamento' },
  { valor: 'Aprovada', rotulo: 'Aprovadas' },
  { valor: 'Em Atendimento', rotulo: 'Em atendimento' },
  { valor: 'Aguardando Peças', rotulo: 'Aguardando peças' },
  { valor: 'Concluída', rotulo: 'Concluídas' },
  { valor: 'Cancelada', rotulo: 'Canceladas' }
];
const CONFIRMACAO_AVANCO_OS = {
  'Em Atendimento': 'As peças vinculadas serão reservadas no estoque.',
  'Concluída': 'As peças vinculadas serão baixadas do estoque e a OS não poderá ser reaberta.'
};

const RESERVA_SELOS = {
  RESERVADA: { rotulo: 'Reservada', icone: 'fa-lock', classe: 'os-item-badge-reservada' },
  AGUARDANDO_ATENDIMENTO: { rotulo: 'Aguardando atendimento', icone: 'fa-clock', classe: 'os-item-badge-aguardando' },
  BAIXADA: { rotulo: 'Baixada', icone: 'fa-check', classe: 'os-item-badge-baixada' },
  LIBERADA: { rotulo: 'Liberada', icone: 'fa-lock-open', classe: 'os-item-badge-liberada' }
};

// Datas de garantia vêm como YYYY-MM-DD (ou ISO): formata sem deslocar o dia por fuso.
const parteData = (valor) => {
  const texto = String(valor ?? '');
  const m = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
};
const formatarDataBR = (valor) => {
  const parte = parteData(valor);
  if (!parte) return '';
  const [ano, mes, dia] = parte.split('-');
  return `${dia}/${mes}/${ano}`;
};
const hojeParteData = () => {
  const agora = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`;
};

// Idade da OS na lista: quantos dias ela está aberta, para priorizar as
// paradas sem abrir a edição. OS concluída/cancelada não mostra idade.
const idadeOS = (o) => {
  if (o.status === 'Concluída' || o.status === 'Cancelada') return null;
  const abertura = parteData(o.data_abertura);
  if (!abertura) return null;
  const dias = Math.round(
    (Date.parse(`${hojeParteData()}T00:00:00Z`) - Date.parse(`${abertura}T00:00:00Z`)) / 86400000
  );
  if (!Number.isFinite(dias) || dias < 0) return null;
  const rotulo = dias === 0 ? 'Aberta hoje' : dias === 1 ? 'Aberta há 1 dia' : `Aberta há ${dias} dias`;
  return { dias, rotulo, alerta: dias >= 7 };
};

export function OSTab({ showToast }) {
  const { user, empresa, features } = useAuth();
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
  const [filtroCliente, setFiltroCliente] = useState('');
  const [filtroEquipamento, setFiltroEquipamento] = useState('');
  const [appliedColumnFilters, setAppliedColumnFilters] = useState({ cliente: '', equipamento: '' });
  const [appliedFilters, setAppliedFilters] = useState({ status: '', tipo: '', data_inicio: '', data_fim: '', busca: '' });
  const [osConfig, setOsConfig] = useState({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [advancingId, setAdvancingId] = useState(null);
  const [loadError, setLoadError] = useState('');

  // Modal states
  const [showNovaModal, setShowNovaModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedOS, setSelectedOS] = useState(null);
  const [osComments, setOsComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [savingComment, setSavingComment] = useState(false);

  // Peças vinculadas à OS em edição (payload de GET /os/:id/itens)
  const [osItens, setOsItens] = useState([]);
  const [itensPayload, setItensPayload] = useState(null);
  const [loadingItens, setLoadingItens] = useState(false);
  const [itensError, setItensError] = useState('');
  const [pecasCatalogo, setPecasCatalogo] = useState([]);
  const [loadingPecas, setLoadingPecas] = useState(false);
  const [pecasError, setPecasError] = useState('');
  const [buscaPeca, setBuscaPeca] = useState('');
  const [itemBusy, setItemBusy] = useState(null);
  const [itemDrafts, setItemDrafts] = useState({});
  const selectedOsIdRef = useRef(null);

  // Garantia: verificação na criação e remoção da classificação na edição
  const [garantiaCheck, setGarantiaCheck] = useState(null);
  const [checkingGarantia, setCheckingGarantia] = useState(false);
  const [garantiaCheckError, setGarantiaCheckError] = useState('');
  const [showRemoverGarantia, setShowRemoverGarantia] = useState(false);
  const [motivoRemoverGarantia, setMotivoRemoverGarantia] = useState('');
  const [removingGarantia, setRemovingGarantia] = useState(false);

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
    valor_mao_de_obra: '',
    valor_desconto: '',
    numero_os: ''
  });

  const semEstoque = empresa?.modelo_estoque === 'Sem Estoque';
  const estoqueLiberado = Boolean(features?.estoque) && !semEstoque;
  const osTerminal = ['Concluída', 'Cancelada'].includes(selectedOS?.status);
  const pecasEditaveis = estoqueLiberado && canEdit && !osTerminal;
  const emGarantiaEdicao = Number(selectedOS?.garantia) === 1;
  const emGarantiaCriacao = Boolean(garantiaCheck?.em_garantia);
  const valorPecasAtual = Number(itensPayload?.valor_pecas ?? selectedOS?.valor_pecas ?? 0) || 0;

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
    setAppliedColumnFilters({ cliente: filtroCliente.trim(), equipamento: filtroEquipamento.trim() });
    loadOS(applied);
    setFiltersOpen(false);
  };

  /* Busca visível acima dos filtros: Enter aplica só a busca, mantendo os
     demais filtros já aplicados (status rápido, tipo e datas). */
  const handleApplyBusca = () => {
    const applied = { ...appliedFilters, busca: busca.trim() };
    setAppliedFilters(applied);
    loadOS(applied);
  };

  const handleClearBusca = () => {
    setBusca('');
    const applied = { ...appliedFilters, busca: '' };
    setAppliedFilters(applied);
    loadOS(applied);
  };

  const handleQuickStatus = (status) => {
    setFiltroStatus(status);
    const applied = { ...appliedFilters, status };
    setAppliedFilters(applied);
    loadOS(applied);
  };

  const handleClearFilters = () => {
    setFiltroStatus('');
    setFiltroTipo('');
    setDataInicio('');
    setDataFim('');
    setBusca('');
    setFiltroCliente('');
    setFiltroEquipamento('');
    setAppliedColumnFilters({ cliente: '', equipamento: '' });
    const cleared = { status: '', tipo: '', data_inicio: '', data_fim: '', busca: '' };
    setAppliedFilters(cleared);
    loadOS(cleared);
    setFiltersOpen(false);
  };

  const resetNovoForm = () => {
    setGarantiaCheck(null);
    setGarantiaCheckError('');
    const prazoPadrao = Number(osConfig.garantiaServicoDias);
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
      prazo_garantia_dias: Number.isInteger(prazoPadrao) && prazoPadrao >= 0 && prazoPadrao <= 365
        ? prazoPadrao : '',
      status: 'Aberta',
      valor_mao_de_obra: '',
      valor_desconto: '',
      numero_os: ''
    });
  };

  const handleSaveNova = async (e) => {
    e.preventDefault();
    const maoDeObra = emGarantiaCriacao ? 0 : parseCurrencyBRL(osForm.valor_mao_de_obra);
    if (parseCurrencyBRL(osForm.valor_desconto) > maoDeObra) {
      showToast('O desconto não pode ser maior que a mão de obra mais as peças.', 'error');
      return;
    }
    try {
      const { numero_os, ...rest } = osForm;
      const payload = {
        ...rest,
        valor_mao_de_obra: maoDeObra,
        valor_desconto: parseCurrencyBRL(osForm.valor_desconto),
        prazo_garantia_dias: osForm.prazo_garantia_dias === '' || osForm.prazo_garantia_dias === null
          ? undefined : Number(osForm.prazo_garantia_dias),
        ...(osConfig.numeracaoAutomatica === false && numero_os !== ''
          ? { numero_os: Number(numero_os) } : {})
      };
      const newOS = await apiRequest('/os', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      showToast(Number(newOS.garantia) === 1
        ? `OS criada como retorno em garantia, com mão de obra zerada! (Nº ${formatarNumeroOS(newOS.numero_os)})`
        : `Ordem de Serviço criada com sucesso! (Nº ${formatarNumeroOS(newOS.numero_os)})`);
      setShowNovaModal(false);
      loadOS();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Na criação, cliente + número de série dentro do prazo de uma OS concluída
  // abrem retorno em garantia (o backend classifica; aqui só avisamos e zeramos).
  useEffect(() => {
    if (!showNovaModal) return undefined;
    const idCliente = osForm.id_cliente;
    const numeroSerie = String(osForm.numero_serie || '').trim();
    if (!idCliente || !numeroSerie) {
      setGarantiaCheck(null);
      setGarantiaCheckError('');
      setCheckingGarantia(false);
      return undefined;
    }
    let cancelled = false;
    setCheckingGarantia(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ id_cliente: idCliente, numero_serie: numeroSerie });
        const resultado = await apiRequest(`/os/garantia/verificar?${params.toString()}`);
        if (!cancelled) {
          setGarantiaCheck(resultado);
          setGarantiaCheckError('');
        }
      } catch (err) {
        if (!cancelled) {
          setGarantiaCheck(null);
          setGarantiaCheckError(err.message || 'Não foi possível verificar a garantia.');
        }
      } finally {
        if (!cancelled) setCheckingGarantia(false);
      }
    }, 600);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [showNovaModal, osForm.id_cliente, osForm.numero_serie]);

  const applyItensPayload = (payload, osId) => {
    if (String(selectedOsIdRef.current) !== String(osId)) return;
    const itens = Array.isArray(payload?.itens) ? payload.itens : [];
    setItensPayload(payload || null);
    setOsItens(itens);
    setItemDrafts(Object.fromEntries(itens.map(item => [item.id_item_os, {
      quantidade: item.quantidade,
      valor_unitario: formatCurrencyBRL(item.valor_unitario ?? 0)
    }])));
    setSelectedOS(prev => (prev && String(prev.id_os) === String(osId) ? {
      ...prev,
      garantia: payload?.garantia ?? prev.garantia,
      os_garantia_origem_id: payload?.os_garantia_origem_id ?? prev.os_garantia_origem_id,
      garantia_origem_numero: payload?.garantia_origem_numero ?? prev.garantia_origem_numero,
      data_fim_garantia: payload?.data_fim_garantia ?? prev.data_fim_garantia,
      valor_mao_de_obra: payload?.valor_mao_de_obra ?? prev.valor_mao_de_obra,
      valor_pecas: payload?.valor_pecas ?? prev.valor_pecas,
      valor_total: payload?.valor_total ?? prev.valor_total,
      valor_desconto: payload?.valor_desconto ?? prev.valor_desconto,
      valor_liquido: payload?.valor_liquido ?? prev.valor_liquido
    } : prev));
    // A lista atrás do modal acompanha os totais já persistidos pelas peças,
    // mesmo se o modal fechar sem salvar o restante do formulário.
    setOsList(prev => prev.map(os => (String(os.id_os) === String(osId) ? {
      ...os,
      garantia: payload?.garantia ?? os.garantia,
      garantia_origem_numero: payload?.garantia_origem_numero ?? os.garantia_origem_numero,
      data_fim_garantia: payload?.data_fim_garantia ?? os.data_fim_garantia,
      valor_mao_de_obra: payload?.valor_mao_de_obra ?? os.valor_mao_de_obra,
      valor_pecas: payload?.valor_pecas ?? os.valor_pecas,
      valor_total: payload?.valor_total ?? os.valor_total,
      valor_desconto: payload?.valor_desconto ?? os.valor_desconto,
      valor_liquido: payload?.valor_liquido ?? os.valor_liquido
    } : os)));
  };

  const loadItens = async (osId) => {
    setLoadingItens(true);
    setItensError('');
    try {
      applyItensPayload(await apiRequest(`/os/${osId}/itens`), osId);
    } catch (err) {
      if (String(selectedOsIdRef.current) === String(osId)) {
        setItensError(err.message || 'Não foi possível carregar as peças da OS.');
      }
    } finally {
      if (String(selectedOsIdRef.current) === String(osId)) setLoadingItens(false);
    }
  };

  const loadCatalogoPecas = async () => {
    if (!estoqueLiberado) return;
    setLoadingPecas(true);
    setPecasError('');
    try {
      setPecasCatalogo(await apiRequest('/pecas'));
    } catch (err) {
      setPecasError(err.message || 'Não foi possível carregar as peças do estoque.');
    } finally {
      setLoadingPecas(false);
    }
  };

  // Toda ação em peça só reflete na tela com a resposta do servidor.
  const mutateItem = async (busyKey, request, successMessage) => {
    if (!selectedOS || itemBusy) return false;
    setItemBusy(busyKey);
    try {
      const payload = await request();
      applyItensPayload(payload, selectedOS.id_os);
      if (successMessage) showToast(successMessage);
      if (estoqueLiberado) {
        apiRequest('/pecas').then(setPecasCatalogo).catch(() => {});
      }
      return true;
    } catch (err) {
      showToast(err.message || 'Não foi possível atualizar as peças da OS.', 'error');
      return false;
    } finally {
      setItemBusy(null);
    }
  };

  const handleAddPeca = async (peca) => {
    const ok = await mutateItem(`nova-${peca.id_peca}`, () => apiRequest(`/os/${selectedOS.id_os}/itens`, {
      method: 'POST',
      body: JSON.stringify({ id_peca: peca.id_peca, quantidade: 1 })
    }), 'Peça vinculada à OS.');
    if (ok) setBuscaPeca('');
  };

  const handleUpdateItem = (item, changes) => mutateItem(item.id_item_os, () => apiRequest(
    `/os/${selectedOS.id_os}/itens/${item.id_item_os}`,
    { method: 'PUT', body: JSON.stringify(changes) }
  ));

  const resetItemDraft = (item) => setItemDrafts(prev => ({
    ...prev,
    [item.id_item_os]: {
      quantidade: item.quantidade,
      valor_unitario: formatCurrencyBRL(item.valor_unitario ?? 0)
    }
  }));

  const commitItemQuantidade = (item) => {
    const quantidade = Number(itemDrafts[item.id_item_os]?.quantidade);
    if (!Number.isInteger(quantidade) || quantidade < 1) {
      showToast('A quantidade da peça deve ser um número inteiro a partir de 1.', 'error');
      resetItemDraft(item);
      return;
    }
    if (quantidade === Number(item.quantidade)) { resetItemDraft(item); return; }
    handleUpdateItem(item, { quantidade }).then(ok => { if (!ok) resetItemDraft(item); });
  };

  const commitItemPreco = (item) => {
    const valorUnitario = parseCurrencyBRL(itemDrafts[item.id_item_os]?.valor_unitario);
    if (Math.round(valorUnitario * 100) === Math.round(Number(item.valor_unitario || 0) * 100)) {
      resetItemDraft(item);
      return;
    }
    handleUpdateItem(item, { valor_unitario: valorUnitario })
      .then(ok => { if (!ok) resetItemDraft(item); });
  };

  const handleRemoveItem = (item) => {
    if (!window.confirm(`Remover "${item.nome_peca}" desta OS?`)) return;
    mutateItem(item.id_item_os, () => apiRequest(
      `/os/${selectedOS.id_os}/itens/${item.id_item_os}`, { method: 'DELETE' }
    ), 'Peça removida da OS.');
  };

  const handleRemoverGarantia = async () => {
    const motivo = motivoRemoverGarantia.trim();
    if (!selectedOS || !motivo || removingGarantia) {
      if (!motivo) showToast('Informe o motivo para remover a classificação de garantia.', 'error');
      return;
    }
    setRemovingGarantia(true);
    try {
      const resultado = await apiRequest(`/os/${selectedOS.id_os}/garantia`, {
        method: 'POST',
        body: JSON.stringify({ acao: 'remover', motivo })
      });
      if (resultado && 'garantia' in resultado) {
        setSelectedOS(prev => (prev ? { ...prev, garantia: resultado.garantia } : prev));
      }
      showToast('Classificação de garantia removida. A mão de obra pode ser cobrada normalmente.');
      setShowRemoverGarantia(false);
      setMotivoRemoverGarantia('');
      await loadItens(selectedOS.id_os);
      loadOS();
    } catch (err) {
      showToast(err.message || 'Não foi possível remover a classificação de garantia.', 'error');
    } finally {
      setRemovingGarantia(false);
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

  const avancarStatus = async (osItem) => {
    const acao = PROXIMA_ACAO_OS[osItem.status];
    if (!acao || advancingId) return;
    const consequencia = CONFIRMACAO_AVANCO_OS[acao.destino];
    const pergunta = `Mover a OS nº ${formatarNumeroOS(osItem.numero_os)} para "${acao.destino}"?`
      + (consequencia ? `\n${consequencia}` : '');
    if (!window.confirm(pergunta)) return;
    setAdvancingId(osItem.id_os);
    try {
      await apiRequest(`/os/${osItem.id_os}`, {
        method: 'PUT',
        body: JSON.stringify({ status: acao.destino })
      });
      showToast(`OS nº ${formatarNumeroOS(osItem.numero_os)} agora está "${acao.destino}".`);
      await loadOS();
    } catch (err) {
      showToast(err.message || 'Não foi possível avançar o status da OS.', 'error');
    } finally {
      setAdvancingId(null);
    }
  };

  const openEdicao = (osItem) => {
    selectedOsIdRef.current = osItem.id_os;
    setSelectedOS(osItem);
    setOsComments([]);
    setNewComment('');
    setOsItens([]);
    setItensPayload(null);
    setItemDrafts({});
    setItensError('');
    setBuscaPeca('');
    setPecasCatalogo([]);
    setPecasError('');
    setShowRemoverGarantia(false);
    setMotivoRemoverGarantia('');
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
      valor_mao_de_obra: formatCurrencyBRL(
        osItem.valor_mao_de_obra
        ?? Math.max(0, Number(osItem.valor_total || 0) - Number(osItem.valor_pecas || 0))
      ),
      valor_desconto: formatCurrencyBRL(osItem.valor_desconto ?? 0)
    });
    setShowEditModal(true);
    loadOSComments(osItem.id_os);
    loadItens(osItem.id_os);
    if (estoqueLiberado && !['Concluída', 'Cancelada'].includes(osItem.status)) {
      loadCatalogoPecas();
    }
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
        'valor_mao_de_obra', 'valor_desconto'
      ];
      if (['Admin', 'Gerente', 'Master'].includes(user?.perfil)) {
        updateFields.push('id_tecnico_responsavel');
      }

      const maoDeObra = emGarantiaEdicao ? 0 : parseCurrencyBRL(osForm.valor_mao_de_obra);
      const desconto = parseCurrencyBRL(osForm.valor_desconto);
      if (desconto > maoDeObra + valorPecasAtual) {
        showToast('O desconto não pode ser maior que a mão de obra mais as peças.', 'error');
        return;
      }
      const updates = {};
      for (const field of updateFields) {
        const raw = osForm[field];

        if (field === 'valor_mao_de_obra') {
          updates[field] = maoDeObra;
          continue;
        }
        if (field === 'valor_desconto') {
          updates[field] = desconto;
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

  const descontoMaiorQueSubtotal = (valorPecas, garantiaAtiva) => (
    parseCurrencyBRL(osForm.valor_desconto)
    > (garantiaAtiva ? 0 : parseCurrencyBRL(osForm.valor_mao_de_obra)) + valorPecas
  );

  const renderBreakdown = (valorPecas, garantiaAtiva) => {
    const maoDeObra = garantiaAtiva ? 0 : parseCurrencyBRL(osForm.valor_mao_de_obra);
    const desconto = parseCurrencyBRL(osForm.valor_desconto);
    const liquido = maoDeObra + valorPecas - desconto;
    return (
      <div className="os-valores-box md:col-span-2 bg-orange-50 p-3 rounded-xl text-orange-900">
        <div className="os-valores-row">
          <span>Mão de obra</span>
          <span className="sensitive-value">R$ {formatMoney(maoDeObra)}</span>
        </div>
        <div className="os-valores-row">
          <span>(+) Peças</span>
          <span className="sensitive-value">R$ {formatMoney(valorPecas)}</span>
        </div>
        <div className="os-valores-row">
          <span>(−) Desconto</span>
          <span className="sensitive-value">R$ {formatMoney(desconto)}</span>
        </div>
        <div className="os-valores-row os-valores-liquido">
          <span>Valor Líquido Final:</span>
          <span className="sensitive-value text-lg">R$ {formatMoney(liquido)}</span>
        </div>
      </div>
    );
  };

  const avisoTransicaoStatus = () => {
    if (osItens.length === 0 || !selectedOS || osForm.status === selectedOS.status) return '';
    if (osForm.status === 'Em Atendimento') return 'Ao salvar, as peças vinculadas serão reservadas no estoque.';
    if (osForm.status === 'Concluída') return 'Ao salvar, as peças vinculadas serão baixadas do estoque.';
    if (osForm.status === 'Aguardando Peças' || osForm.status === 'Cancelada') {
      return 'Ao salvar, as reservas das peças vinculadas serão liberadas.';
    }
    return 'As peças ficam vinculadas sem reserva até a OS entrar em atendimento.';
  };

  const resultadosBuscaPeca = buscaPeca.trim()
    ? pecasCatalogo.filter(peca => matchesSearch(
      [peca.id_peca, peca.nome_peca, peca.categoria, peca.fornecedor_nome], buscaPeca
    )).slice(0, 8)
    : [];

  const updateCurrencyField = (field, value) => {
    setOsForm(prev => ({ ...prev, [field]: maskCurrencyBRL(value) }));
  };
  const osFiltradas = osList.filter(o =>
    matchesSearch([o.cliente?.nome_completo], appliedColumnFilters.cliente) &&
    matchesSearch([o.equipamento_tipo, o.marca, o.modelo], appliedColumnFilters.equipamento));
  const hasActiveFilters = Object.values(appliedFilters).some(v => String(v).trim())
    || Object.values(appliedColumnFilters).some(v => String(v).trim());
  const activeFilterCount = Object.values(appliedFilters).filter(v => String(v).trim()).length
    + Object.values(appliedColumnFilters).filter(v => String(v).trim()).length;

  const osRows = useVisibleRows(osFiltradas);
  const exportOrders = async () => {
    try {
      const currentOrderIds = new Set(osFiltradas.map(os => String(os.id_os)));
      const needsOriginLookup = osFiltradas.some(os => (
        os.os_garantia_origem_id && !currentOrderIds.has(String(os.os_garantia_origem_id))
      ));
      const allOrders = needsOriginLookup ? await apiRequest('/os') : osFiltradas;
      exportToExcel({
        fileName: `ordens-servico-${new Date().toISOString().slice(0, 10)}.xlsx`,
        sheetName: 'Ordens de Serviço',
        headers: orderExcelHeaders,
        rows: mapOrdersToExcelRows(osFiltradas, clientes, allOrders)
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
        search={(
          <label className="min-w-0">
            <span className="sr-only">Buscar</span>
            <span className="relative block">
              <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"></i>
              <input
                type="search"
                placeholder="Buscar por nº da OS ou cliente"
                aria-label="Buscar por número da OS ou cliente"
                value={busca}
                onChange={e => setBusca(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleApplyBusca(); } }}
                className="input-dorfic table-filter-search table-filter-search--clearable w-full py-2 text-sm"
              />
              <SearchClearButton visible={Boolean(busca)} onClear={handleClearBusca} label="Limpar busca de OS" />
            </span>
          </label>
        )}
      >

        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Cliente</span>
          <input
            type="text"
            placeholder="Nome do cliente"
            value={filtroCliente}
            onChange={e => setFiltroCliente(e.target.value)}
            className="input-dorfic w-full py-2 text-sm"
          />
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Equipamento</span>
          <input
            type="text"
            placeholder="Marca ou modelo"
            value={filtroEquipamento}
            onChange={e => setFiltroEquipamento(e.target.value)}
            className="input-dorfic w-full py-2 text-sm"
          />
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

      <div className="os-quick-filters" role="group" aria-label="Filtrar OS por status">
        {FILTROS_RAPIDOS_OS.map(filtro => (
          <button
            key={filtro.rotulo}
            type="button"
            onClick={() => handleQuickStatus(filtro.valor)}
            aria-pressed={appliedFilters.status === filtro.valor}
            className={`os-quick-filter${appliedFilters.status === filtro.valor ? ' os-quick-filter-active' : ''}`}
          >
            {filtro.rotulo}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="tab-card">
        <div className="tab-table-wrap">
          <table className="tab-table os-table">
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
                    <div className="table-state-inner">
                    <span className="table-state-message text-red-600">{loadError}</span>
                    <button type="button" onClick={() => loadOS()} className="table-state-action">
                      Tentar novamente
                    </button>
                    </div>
                  </td>
                </tr>
              ) : osFiltradas.length === 0 ? (
                <tr className="tab-table-state">
                  <td colSpan="7">
                    <div className="table-state-inner">
                    <span className="table-state-message">
                      {hasActiveFilters ? 'Nenhuma OS corresponde à busca e aos filtros aplicados.' : 'Nenhuma ordem de serviço encontrada.'}
                    </span>
                    {hasActiveFilters ? (
                      <button type="button" onClick={handleClearFilters} className="table-state-action">Limpar busca e filtros</button>
                    ) : canEdit && (
                      <button type="button" onClick={() => { resetNovoForm(); setShowNovaModal(true); }} className="table-state-action">Criar primeira OS</button>
                    )}
                    </div>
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

                  const idade = idadeOS(o);

                  return (
                    <tr key={o.id_os}>
                      <td className="td-os-numero font-mono font-bold text-[var(--text-primary)]">
                        {formatarNumeroOS(o.numero_os)}
                        {idade && (
                          <span className={`os-idade${idade.alerta ? ' os-idade-alerta' : ''}`}>
                            {idade.alerta && <i className="fa-solid fa-clock" aria-hidden="true"></i>}
                            {idade.rotulo}
                          </span>
                        )}
                      </td>
                      <td className="td-os-tipo">{o.tipo_documento}</td>
                      <td className="td-os-cliente td-name">
                        {o.cliente ? o.cliente.nome_completo : 'N/A'}
                        {o.tecnico?.nome ? (
                          <span className="os-responsavel">
                            <i className="fa-solid fa-screwdriver-wrench" aria-hidden="true"></i>
                            {o.tecnico.nome}
                          </span>
                        ) : !['Concluída', 'Cancelada'].includes(o.status) ? (
                          <span className="os-responsavel os-responsavel-sem">
                            <i className="fa-solid fa-user-slash" aria-hidden="true"></i>
                            Sem responsável
                          </span>
                        ) : null}
                      </td>
                      <td className="td-os-equipamento">{o.marca} {o.modelo}</td>
                      <td className="td-os-status">
                        <span className="os-status-cell">
                          <span className={`status-badge ${statusClass}`}>{o.status}</span>
                          {Number(o.garantia) === 1 ? (
                            <span className="garantia-badge">
                              <i className="fa-solid fa-shield-halved" aria-hidden="true"></i>
                              Retorno em garantia{o.garantia_origem_numero
                                ? ` · OS nº ${formatarNumeroOS(o.garantia_origem_numero)}` : ''}
                            </span>
                          ) : o.status === 'Concluída' && parteData(o.data_fim_garantia)
                            && parteData(o.data_fim_garantia) >= hojeParteData() ? (
                            <span className="garantia-badge">
                              <i className="fa-solid fa-shield-halved" aria-hidden="true"></i>
                              Garantia até {formatarDataBR(o.data_fim_garantia)}
                            </span>
                          ) : null}
                        </span>
                      </td>
                      <td className="td-os-valor td-money-positive">R$ {formatMoney(o.valor_liquido)}</td>
                      <td className="td-actions">
                        {canEdit && PROXIMA_ACAO_OS[o.status] && (
                          <button
                            type="button"
                            onClick={() => avancarStatus(o)}
                            disabled={advancingId !== null}
                            className="os-next-action"
                            title={`Mover para ${PROXIMA_ACAO_OS[o.status].destino}`}
                            aria-label={`${PROXIMA_ACAO_OS[o.status].rotulo} a OS nº ${formatarNumeroOS(o.numero_os)} (mover para ${PROXIMA_ACAO_OS[o.status].destino})`}
                          >
                            <i className={`fa-solid ${advancingId === o.id_os ? 'fa-spinner fa-spin' : PROXIMA_ACAO_OS[o.status].icone}`} aria-hidden="true"></i>
                            {PROXIMA_ACAO_OS[o.status].rotulo}
                          </button>
                        )}
                        <button onClick={() => openEdicao(o)} className="btn-row-action os-edit-action" title="Editar" aria-label={`Editar a OS nº ${formatarNumeroOS(o.numero_os)}`}>
                          <i className="fa-solid fa-pen" aria-hidden="true"></i>
                          <span className="os-edit-label">Editar</span>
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
              {emGarantiaCriacao && (
                <div className="os-garantia-banner md:col-span-2" role="status">
                  <i className="fa-solid fa-shield-halved" aria-hidden="true"></i>
                  <div>
                    <strong>Equipamento em garantia</strong>
                    <p>
                      Este cliente e número de série estão dentro da garantia
                      {garantiaCheck.origem?.numero_os
                        ? ` da OS nº ${formatarNumeroOS(garantiaCheck.origem.numero_os)}` : ''}
                      {garantiaCheck.origem?.data_fim_garantia
                        ? ` (até ${formatarDataBR(garantiaCheck.origem.data_fim_garantia)})` : ''}.
                      A OS será aberta como retorno em garantia, com a mão de obra zerada.
                    </p>
                  </div>
                </div>
              )}
              {!emGarantiaCriacao && checkingGarantia && (
                <p className="md:col-span-2 text-[var(--text-secondary)]" role="status">
                  Verificando garantia do equipamento…
                </p>
              )}
              {!emGarantiaCriacao && !checkingGarantia && garantiaCheckError && (
                <p className="md:col-span-2 text-[var(--text-secondary)]" role="status">
                  Não foi possível verificar a garantia agora ({garantiaCheckError})
                </p>
              )}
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

              {estoqueLiberado && (
                <p className="form-info-box md:col-span-2">
                  <i className="fa-solid fa-boxes-stacked" aria-hidden="true"></i>{' '}
                  Peças do estoque são vinculadas depois de salvar: abra a OS em edição para adicionar peças.
                </p>
              )}

              <div>
                <label htmlFor="os-nova-mao-de-obra" className="block font-bold text-slate-700 mb-1">Mão de obra (R$):</label>
                <input id="os-nova-mao-de-obra" type="text" inputMode="decimal" className="input-dorfic w-full"
                  disabled={emGarantiaCriacao}
                  value={emGarantiaCriacao ? formatCurrencyBRL(0) : osForm.valor_mao_de_obra}
                  onInput={e => updateCurrencyField('valor_mao_de_obra', e.currentTarget.value)} />
                {emGarantiaCriacao && (
                  <p className="mt-1 text-[var(--text-secondary)]">Mão de obra zerada por retorno em garantia.</p>
                )}
              </div>

              <div>
                <label htmlFor="os-nova-desconto" className="block font-bold text-slate-700 mb-1">Desconto (R$):</label>
                <input id="os-nova-desconto" type="text" inputMode="decimal" className="input-dorfic w-full"
                  value={osForm.valor_desconto}
                  onInput={e => updateCurrencyField('valor_desconto', e.currentTarget.value)} />
                {descontoMaiorQueSubtotal(0, emGarantiaCriacao) && (
                  <p className="field-error">O desconto não pode ser maior que a mão de obra mais as peças.</p>
                )}
              </div>

              {renderBreakdown(0, emGarantiaCriacao)}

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
            {emGarantiaEdicao && (
              <div className="os-garantia-banner mb-4" role="status">
                <i className="fa-solid fa-shield-halved" aria-hidden="true"></i>
                <div className="min-w-0 flex-1">
                  <strong>Retorno em garantia</strong>
                  <p>
                    {selectedOS.garantia_origem_numero
                      ? `Origem: OS nº ${formatarNumeroOS(selectedOS.garantia_origem_numero)}. `
                      : ''}
                    {selectedOS.data_fim_garantia
                      ? `Garantia até ${formatarDataBR(selectedOS.data_fim_garantia)}. `
                      : ''}
                    Mão de obra zerada por retorno em garantia.
                  </p>
                  {canDelete && !showRemoverGarantia && (
                    <button
                      type="button"
                      className="os-garantia-remover-btn"
                      onClick={() => setShowRemoverGarantia(true)}
                    >
                      Remover classificação de garantia
                    </button>
                  )}
                  {canDelete && showRemoverGarantia && (
                    <div className="mt-2">
                      <label htmlFor="os-remover-garantia-motivo" className="mb-1 block font-bold">
                        Motivo da remoção:*
                      </label>
                      <textarea
                        id="os-remover-garantia-motivo"
                        className="input-dorfic w-full"
                        rows="2"
                        value={motivoRemoverGarantia}
                        onChange={e => setMotivoRemoverGarantia(e.target.value)}
                        placeholder="Ex.: defeito causado por mau uso, fora da cobertura"
                      />
                      <div className="mt-2 flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          className="btn-dorfic-secondary os-touch-btn px-4"
                          disabled={removingGarantia}
                          onClick={() => { setShowRemoverGarantia(false); setMotivoRemoverGarantia(''); }}
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          className="btn-dorfic os-touch-btn px-4"
                          disabled={removingGarantia || !motivoRemoverGarantia.trim()}
                          onClick={handleRemoverGarantia}
                        >
                          {removingGarantia ? 'Removendo…' : 'Confirmar remoção'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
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
                  {avisoTransicaoStatus() && (
                    <p className="os-status-aviso" role="status">
                      <i className="fa-solid fa-boxes-stacked" aria-hidden="true"></i> {avisoTransicaoStatus()}
                    </p>
                  )}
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

              <section className="os-pecas-section" aria-labelledby="os-pecas-title">
                <h4 id="os-pecas-title" className="os-pecas-title">
                  <i className="fa-solid fa-boxes-stacked" aria-hidden="true"></i> Peças
                  {osItens.length > 0 && <span className="os-pecas-count">{osItens.length}</span>}
                </h4>

                {!estoqueLiberado && (
                  <div className="os-pecas-locked" role="status">
                    <i className="fa-solid fa-lock" aria-hidden="true"></i>
                    <p>
                      {!features?.estoque
                        ? 'Vincular peças do estoque à OS é do plano avançado. O gerente pode fazer upgrade em Meu perfil > Plano da empresa.'
                        : "O módulo de estoque está desativado para esta empresa (modelo 'Sem Estoque'), então não é possível vincular peças à OS."}
                      {osItens.length > 0 && ' As peças já vinculadas continuam listadas abaixo, somente leitura, e seguem no valor da OS.'}
                    </p>
                  </div>
                )}

                {estoqueLiberado && osTerminal && (
                  <p className="os-pecas-note" role="status">
                    OS {selectedOS.status.toLowerCase()}: as peças ficam somente leitura.
                  </p>
                )}

                {pecasEditaveis && (
                  <div className="os-pecas-busca">
                    <label htmlFor="os-busca-peca" className="block font-bold text-slate-700 mb-1">
                      Adicionar peça do estoque:
                    </label>
                    <span className="relative block">
                      <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"></i>
                      <input
                        id="os-busca-peca"
                        type="search"
                        className="input-dorfic table-filter-search w-full"
                        placeholder="Buscar por nome, categoria ou fornecedor"
                        value={buscaPeca}
                        onChange={e => setBuscaPeca(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}
                      />
                    </span>
                    {loadingPecas && <p className="os-pecas-note" role="status">Carregando peças do estoque…</p>}
                    {!loadingPecas && pecasError && (
                      <p className="os-pecas-note" role="status">
                        <span className="field-error">{pecasError}</span>{' '}
                        <button type="button" className="font-bold underline text-[var(--accent-text)]" onClick={loadCatalogoPecas}>
                          Tentar novamente
                        </button>
                      </p>
                    )}
                    {buscaPeca.trim() && !loadingPecas && !pecasError && (
                      resultadosBuscaPeca.length === 0 ? (
                        <p className="os-pecas-note" role="status">Nenhuma peça encontrada para esta busca.</p>
                      ) : (
                        <ul className="os-peca-results">
                          {resultadosBuscaPeca.map(peca => {
                            const disponivel = Number(peca.quantidade_estoque ?? peca.saldo_disponivel ?? 0);
                            const reservado = Number(peca.saldo_reservado ?? 0);
                            const jaVinculada = osItens.some(item => String(item.id_peca) === String(peca.id_peca));
                            const semDisponivel = selectedOS.status === 'Em Atendimento' && disponivel <= 0;
                            const desabilitada = jaVinculada || semDisponivel || Boolean(itemBusy);
                            return (
                              <li key={peca.id_peca}>
                                <button
                                  type="button"
                                  className="os-peca-result"
                                  disabled={desabilitada}
                                  onClick={() => handleAddPeca(peca)}
                                >
                                  <span className="os-peca-result-main">
                                    <strong>{peca.nome_peca}</strong>
                                    <small>
                                      {peca.categoria || 'Sem categoria'}
                                      {peca.fornecedor_nome ? ` · ${peca.fornecedor_nome}` : ''}
                                    </small>
                                  </span>
                                  <span className="os-peca-result-meta">
                                    <span>disponível {disponivel}{reservado > 0 ? ` · reservado ${reservado}` : ''}</span>
                                    <strong>R$ {formatMoney(peca.preco_venda)}</strong>
                                    {jaVinculada && <small>já vinculada — ajuste a quantidade na linha</small>}
                                    {!jaVinculada && semDisponivel && <small>sem estoque disponível para reservar</small>}
                                  </span>
                                  <i className="fa-solid fa-plus" aria-hidden="true"></i>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )
                    )}
                  </div>
                )}

                {loadingItens ? (
                  <p className="os-pecas-note" role="status">Carregando peças da OS…</p>
                ) : itensError && estoqueLiberado ? (
                  <p className="os-pecas-note" role="status">
                    <span className="field-error">{itensError}</span>{' '}
                    <button type="button" className="font-bold underline text-[var(--accent-text)]" onClick={() => loadItens(selectedOS.id_os)}>
                      Tentar novamente
                    </button>
                  </p>
                ) : osItens.length === 0 ? (
                  estoqueLiberado && (
                    <p className="os-pecas-note">
                      {pecasEditaveis
                        ? 'Nenhuma peça vinculada. Busque acima para adicionar peças do estoque.'
                        : 'Nenhuma peça vinculada a esta OS.'}
                    </p>
                  )
                ) : (
                  <ul className="os-itens-list">
                    {osItens.map(item => {
                      const selo = RESERVA_SELOS[item.reserva_status] || {
                        rotulo: item.reserva_status || 'Vinculada', icone: 'fa-box', classe: 'os-item-badge-aguardando'
                      };
                      const draft = itemDrafts[item.id_item_os] || {
                        quantidade: item.quantidade,
                        valor_unitario: formatCurrencyBRL(item.valor_unitario ?? 0)
                      };
                      const busy = itemBusy === item.id_item_os;
                      return (
                        <li key={item.id_item_os} className="os-item-row">
                          <div className="os-item-main">
                            <strong>{item.nome_peca}</strong>
                            <span className={`os-item-badge ${selo.classe}`}>
                              <i className={`fa-solid ${selo.icone}`} aria-hidden="true"></i> {selo.rotulo}
                            </span>
                            {(item.saldo_disponivel !== undefined || item.saldo_reservado !== undefined) && (
                              <small>
                                disponível {Number(item.saldo_disponivel ?? 0)}
                                {Number(item.saldo_reservado ?? 0) > 0
                                  ? ` · reservado ${Number(item.saldo_reservado)}` : ''}
                              </small>
                            )}
                          </div>
                          {pecasEditaveis ? (
                            <>
                              <div className="os-item-field">
                                <span className="os-item-label">Quantidade</span>
                                <span className="os-stepper">
                                  <button
                                    type="button"
                                    className="os-stepper-btn"
                                    aria-label={`Diminuir quantidade de ${item.nome_peca}`}
                                    disabled={busy || Number(item.quantidade) <= 1}
                                    onClick={() => handleUpdateItem(item, { quantidade: Number(item.quantidade) - 1 })}
                                  >
                                    <i className="fa-solid fa-minus" aria-hidden="true"></i>
                                  </button>
                                  <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    inputMode="numeric"
                                    className="input-dorfic os-qty-input"
                                    aria-label={`Quantidade de ${item.nome_peca}`}
                                    disabled={busy}
                                    value={draft.quantidade}
                                    onChange={e => setItemDrafts(prev => ({
                                      ...prev,
                                      [item.id_item_os]: { ...draft, quantidade: e.target.value }
                                    }))}
                                    onBlur={() => commitItemQuantidade(item)}
                                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
                                  />
                                  <button
                                    type="button"
                                    className="os-stepper-btn"
                                    aria-label={`Aumentar quantidade de ${item.nome_peca}`}
                                    disabled={busy}
                                    onClick={() => handleUpdateItem(item, { quantidade: Number(item.quantidade) + 1 })}
                                  >
                                    <i className="fa-solid fa-plus" aria-hidden="true"></i>
                                  </button>
                                </span>
                              </div>
                              <div className="os-item-field">
                                <span className="os-item-label">Preço unitário (R$)</span>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  className="input-dorfic os-price-input"
                                  aria-label={`Preço unitário de ${item.nome_peca}`}
                                  disabled={busy}
                                  value={draft.valor_unitario}
                                  onInput={e => setItemDrafts(prev => ({
                                    ...prev,
                                    [item.id_item_os]: { ...draft, valor_unitario: maskCurrencyBRL(e.currentTarget.value) }
                                  }))}
                                  onBlur={() => commitItemPreco(item)}
                                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
                                />
                              </div>
                              <div className="os-item-field os-item-subtotal">
                                <span className="os-item-label">Subtotal</span>
                                <strong className="sensitive-value">R$ {formatMoney(item.valor_total)}</strong>
                              </div>
                              <button
                                type="button"
                                className="os-item-remove"
                                aria-label={`Remover ${item.nome_peca} da OS`}
                                title="Remover peça"
                                disabled={busy}
                                onClick={() => handleRemoveItem(item)}
                              >
                                <i className="fa-solid fa-trash" aria-hidden="true"></i>
                              </button>
                            </>
                          ) : (
                            <div className="os-item-readonly">
                              <span>{item.quantidade} × R$ {formatMoney(item.valor_unitario)}</span>
                              <strong className="sensitive-value">R$ {formatMoney(item.valor_total)}</strong>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <div>
                <label htmlFor="os-mao-de-obra" className="block font-bold text-slate-700 mb-1">Mão de obra (R$):</label>
                <input
                  id="os-mao-de-obra"
                  type="text"
                  inputMode="decimal"
                  className="input-dorfic w-full"
                  disabled={emGarantiaEdicao}
                  value={emGarantiaEdicao ? formatCurrencyBRL(0) : osForm.valor_mao_de_obra}
                  onInput={e => updateCurrencyField('valor_mao_de_obra', e.currentTarget.value)}
                />
                {emGarantiaEdicao && (
                  <p className="mt-1 text-[var(--text-secondary)]">Mão de obra zerada por retorno em garantia.</p>
                )}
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

              {renderBreakdown(valorPecasAtual, emGarantiaEdicao)}
              {descontoMaiorQueSubtotal(valorPecasAtual, emGarantiaEdicao) && (
                <p className="field-error md:col-span-2">O desconto não pode ser maior que a mão de obra mais as peças.</p>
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
