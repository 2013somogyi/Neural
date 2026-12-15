const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getAuthToken() {
  return localStorage.getItem('nneural_token');
}

// Lê o campo exp do JWT apenas para decidir a navegação inicial.
// A validação de verdade (assinatura + expiração) é feita pelo backend em toda rota protegida.
export function getTokenExpiration(token) {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decoded = JSON.parse(atob(padded));
    return typeof decoded.exp === 'number' ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token) {
  const expiresAt = getTokenExpiration(token);
  return expiresAt === null || expiresAt <= Date.now();
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem('nneural_token', token);
  } else {
    localStorage.removeItem('nneural_token');
  }
}

export async function apiRequest(endpoint, options = {}) {
  const token = getAuthToken();
  const targetEmpresaId = localStorage.getItem('nneural_master_empresa_id');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(targetEmpresaId ? { 'X-Empresa-Id': targetEmpresaId } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401 && endpoint !== '/auth/login') {
    setAuthToken(null);
    window.dispatchEvent(new Event('nneural_unauthorized'));
    throw new Error(data.message || 'Sessão expirada. Faça login novamente.');
  }

  if (!response.ok) {
    const developmentDetails = import.meta.env.DEV && typeof data.error === 'string'
      ? data.error
      : null;
    const codeMessages = {
      SUBSCRIPTION_REQUIRED: 'Sua assinatura não está ativa. Regularize o plano para continuar usando o sistema.',
      PLAN_FEATURE_REQUIRED: 'Este recurso faz parte do plano avançado. O gerente pode fazer upgrade em Meu perfil > Plano da empresa.',
      STOCK_MODULE_DISABLED: 'O módulo de estoque está desativado para esta empresa (modelo \'Sem Estoque\').',
      PLAN_LIMIT_REACHED: 'Você atingiu o limite de OS do plano básico neste mês. O gerente pode fazer upgrade para o plano avançado em Meu perfil > Plano da empresa.',
      MIGRATION_REQUIRED: 'Falta aplicar uma atualização no banco de dados (migration). Avise o responsável pelo sistema.',
      TENANT_REQUIRED: 'Selecione uma empresa na aba Empresas para continuar.',
    };
    const error = new Error(
      developmentDetails || data.message || codeMessages[data.code]
      || `Erro na requisição da API (HTTP ${response.status}).`
    );
    error.code = data.code;
    error.status = response.status;
    error.details = data;
    throw error;
  }

  return data;
}
