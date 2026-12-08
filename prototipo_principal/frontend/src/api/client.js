const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getAuthToken() {
  return localStorage.getItem('nneural_token');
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
    const error = new Error(
      developmentDetails || data.message || `Erro na requisição da API (HTTP ${response.status}).`
    );
    error.code = data.code;
    error.status = response.status;
    error.details = data;
    throw error;
  }

  return data;
}
