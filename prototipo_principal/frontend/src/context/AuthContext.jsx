import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiRequest, getAuthToken, getTokenExpiration, isTokenExpired, setAuthToken } from '../api/client';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [empresa, setEmpresa] = useState(null);
  const [loading, setLoading] = useState(false);
  // true enquanto conferimos, ao abrir o app, se o JWT salvo (24h) ainda vale.
  // Token ausente/expirado nem entra em verificação: cai direto no fluxo público.
  const [restoringSession, setRestoringSession] = useState(() => {
    const token = getAuthToken();
    return Boolean(token) && !isTokenExpired(token);
  });
  const [themePreference, setThemePreference] = useState(() => {
    const saved = localStorage.getItem('nneural_theme');
    return ['light', 'dark', 'system'].includes(saved) ? saved : 'system';
  });
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [plano, setPlano] = useState(null);
  const [features, setFeatures] = useState({
    dashboard: false, estoque: false, relatorios: false,
    exportacao: false, importacao: false
  });
  const [uso, setUso] = useState({ usado: 0, limite: null });
  const [preferencias, setPreferencias] = useState({
    densidade_tabela: 'normal', linhas_por_pagina: 20,
    timezone: 'America/Sao_Paulo', dateFormat: 'DD/MM/YYYY',
  });

  const loadPreferencias = async () => {
    try {
      const [tabela, categoria] = await Promise.all([
        apiRequest('/preferencias').catch(() => null),
        apiRequest('/configuracoes/preferencias').catch(() => null),
      ]);
      setPreferencias(prev => ({
        ...prev,
        ...(categoria?.dados?.timezone ? { timezone: categoria.dados.timezone } : {}),
        ...(categoria?.dados?.dateFormat ? { dateFormat: categoria.dados.dateFormat } : {}),
        ...(categoria?.dados?.tableDensity ? { densidade_tabela: categoria.dados.tableDensity } : {}),
        ...(categoria?.dados?.rowsPerPage ? { linhas_por_pagina: Number(categoria.dados.rowsPerPage) } : {}),
        ...(tabela?.densidade_tabela ? { densidade_tabela: tabela.densidade_tabela } : {}),
        ...(tabela?.linhas_por_pagina ? { linhas_por_pagina: Number(tabela.linhas_por_pagina) } : {}),
      }));
    } catch { /* preferências são cosméticas; mantém padrão */ }
  };

  const applySession = (data) => {
    setUser(data.user);
    setEmpresa(data.empresa);
    setPlano(data.plano);
    setFeatures(data.features);
    setUso(data.uso);
    loadPreferencias();
  };

  const refreshSession = async () => {
    const data = await apiRequest('/auth/me');
    applySession(data);
    return data;
  };

  useEffect(() => {
    const restore = async () => {
      const token = getAuthToken();
      if (!token) return;
      if (isTokenExpired(token)) {
        // Sessão de 24h vencida: limpa e volta ao fluxo landing/login.
        setAuthToken(null);
        return;
      }
      try {
        const data = await Promise.race([
          apiRequest('/auth/me'),
          new Promise((_, reject) => setTimeout(
            () => reject(Object.assign(new Error('Tempo esgotado ao verificar a sessão.'), { status: 0 })),
            8000
          ))
        ]);
        applySession(data);
      } catch (error) {
        if (error.status === 401) setAuthToken(null);
      } finally {
        setRestoringSession(false);
      }
    };
    restore();
  }, []);

  const userThemeKey = user
    ? `nneural_theme_user_${user.id_usuario || user.id_tecnico}`
    : 'nneural_theme';

  useEffect(() => {
    const saved = localStorage.getItem(userThemeKey);
    setThemePreference(['light', 'dark', 'system'].includes(saved) ? saved : 'system');
  }, [userThemeKey]);

  useEffect(() => {
    document.documentElement.dataset.tableDensity = preferencias.densidade_tabela || 'normal';
  }, [preferencias.densidade_tabela]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const dark = themePreference === 'dark'
        || (themePreference === 'system' && mediaQuery.matches);
      setIsDarkMode(dark);
      document.documentElement.classList.toggle('dark', dark);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    };

    applyTheme();
    if (themePreference === 'system') {
      mediaQuery.addEventListener('change', applyTheme);
      return () => mediaQuery.removeEventListener('change', applyTheme);
    }
  }, [themePreference]);

  const updateThemePreference = preference => {
    setThemePreference(preference);
    localStorage.setItem('nneural_theme', preference);
    localStorage.setItem(userThemeKey, preference);
  };
  const toggleTheme = () => updateThemePreference(isDarkMode ? 'light' : 'dark');

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener('nneural_unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('nneural_unauthorized', handleUnauthorized);
    };
  }, []);

  const login = async (loginUser, senha) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ login: loginUser, senha })
    });

    setAuthToken(data.token);
    try {
      const me = await apiRequest('/auth/me');
      applySession(me);
    } catch (error) {
      // Sem sessão válida não deixa token órfão para a próxima abertura.
      setAuthToken(null);
      throw error;
    }
    return data;
  };

  const registerCompany = async (empresaData, admData, planoCodigo) => {
    const data = await apiRequest('/auth/register-company', {
      method: 'POST',
      body: JSON.stringify({ empresa: empresaData, adm: admData, plano: planoCodigo })
    });
    return data;
  };

  const logout = () => {
    setAuthToken(null);
    localStorage.removeItem('nneural_master_empresa_id');
    setUser(null);
    setEmpresa(null);
    setPlano(null);
    setFeatures({ dashboard: false, estoque: false });
    setUso({ usado: 0, limite: null });
  };

  // Quando as 24h do JWT vencem com o app aberto, encerra a sessão e volta ao login.
  useEffect(() => {
    if (!user) return;
    const expiresAt = getTokenExpiration(getAuthToken() || '');
    if (!expiresAt) return;
    const delay = expiresAt - Date.now();
    if (delay <= 0) {
      logout();
      window.dispatchEvent(new Event('nneural_unauthorized'));
      return;
    }
    const timer = setTimeout(() => {
      logout();
      window.dispatchEvent(new Event('nneural_unauthorized'));
    }, delay);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return (
    <AuthContext.Provider value={{
      user,
      setUser,
      empresa,
      setEmpresa,
      loading,
      restoringSession,
      plano,
      features,
      uso,
      setUso,
      preferencias,
      setPreferencias,
      isDarkMode,
      toggleTheme,
      themePreference,
      setThemePreference: updateThemePreference,
      login,
      registerCompany,
      logout,
      refreshSession
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
