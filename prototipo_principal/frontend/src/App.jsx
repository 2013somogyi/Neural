import React, { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LandingView } from './views/LandingView';
import { LoginView } from './views/LoginView';
import { SignupView } from './views/SignupView';
import { CadEmpresaView } from './views/CadEmpresaView';
import { CadAdmView } from './views/CadAdmView';
import { CheckoutView } from './views/CheckoutView';
import { MainLayout } from './layouts/MainLayout';
import '@fortawesome/fontawesome-free/css/all.min.css';
import { loadSubscriptionPlans, subscriptionPlans } from './utils/subscriptionPlans';

function AppContent() {
  const [currentScreen, setCurrentScreen] = useState('landing');
  const [toast, setToast] = useState(null);
  const [tempEmpresa, setTempEmpresa] = useState(null);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [paidPlanId, setPaidPlanId] = useState(null);
  const [plans, setPlans] = useState(subscriptionPlans);
  const { user, restoringSession } = useAuth();
  const initialSessionRedirectDone = useRef(false);

  useEffect(() => {
    let active = true;
    loadSubscriptionPlans()
      .then(loadedPlans => {
        if (active) setPlans(loadedPlans);
      })
      .catch(error => {
        console.error('Falha ao carregar os planos da API; usando os valores locais.', error);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sessão JWT (24h) restaurada ao abrir: entra direto no sistema,
  // sem passar pela landing nem pelo login. Só na abertura do app —
  // depois disso a navegação pública continua livre (ex.: após logout).
  useEffect(() => {
    if (restoringSession || initialSessionRedirectDone.current) return;
    initialSessionRedirectDone.current = true;
    if (user && (currentScreen === 'landing' || currentScreen === 'login')) {
      setCurrentScreen('main');
      window.scrollTo(0, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restoringSession, user]);

  // Token expirado/inválido durante o uso: volta ao login, sem loop.
  useEffect(() => {
    const handleUnauthorized = () => {
      setCurrentScreen(screen => (screen === 'main' ? 'login' : screen));
    };
    window.addEventListener('nneural_unauthorized', handleUnauthorized);
    return () => window.removeEventListener('nneural_unauthorized', handleUnauthorized);
  }, []);

  const toastTimer = useRef(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  const handleNavigate = (screen) => {
    let nextScreen = screen;
    if (screen === 'cad-empresa' || screen === 'cad-adm') {
      nextScreen = paidPlanId ? screen : 'signup';
    } else if (screen === 'checkout' && !selectedPlanId) {
      nextScreen = 'signup';
    }

    const publicScreens = ['landing', 'login', 'signup', 'checkout', 'cad-empresa', 'cad-adm', 'main'];
    setCurrentScreen(publicScreens.includes(nextScreen) ? nextScreen : 'landing');
    window.scrollTo(0, 0);
  };

  const handleChoosePlan = planId => {
    setSelectedPlanId(planId);
    setPaidPlanId(null);
    setCurrentScreen('checkout');
    window.scrollTo(0, 0);
  };

  const handlePaymentComplete = () => {
    setPaidPlanId(selectedPlanId);
  };

  const continueRegistration = () => {
    if (!paidPlanId) return;
    setCurrentScreen('cad-empresa');
    window.scrollTo(0, 0);
  };

  // If logged in and on a public screen, or explicitly navigated to main
  const showMain = user && currentScreen === 'main';

  if (restoringSession) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4 font-sans antialiased text-slate-800 bg-slate-50 dark:bg-slate-900 dark:text-slate-100">
        <img className="landing-brand-mark" src="/img/icon-192.png" alt="" aria-hidden="true" />
        <p className="text-sm font-bold text-slate-500 dark:text-slate-400">Verificando sessão...</p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col font-sans antialiased text-slate-800 bg-slate-50 dark:bg-slate-900 dark:text-slate-100">
      {/* Toast Notification Container */}
      {toast && (
        <div className="fixed inset-x-4 top-4 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-5 sm:top-5 sm:max-w-sm">
          <div className={`break-words p-4 rounded-xl text-xs font-bold text-white shadow-xl transition-all duration-300 ${
            toast.type === 'success' ? 'bg-orange-600' : 'bg-red-600'
          }`}>
            <i className="fa-solid fa-circle-info mr-2"></i> {toast.message}
          </div>
        </div>
      )}

      {!showMain && currentScreen !== 'landing' && (
        <header className="public-flow-header">
          <a href="#" onClick={event => { event.preventDefault(); handleNavigate('landing'); }} className="public-flow-brand">
            <img className="landing-brand-mark" src="/img/icon-192.png" alt="" aria-hidden="true" />
            <span>Neural</span>
          </a>
          <button type="button" className="btn-dorfic-secondary public-flow-home" onClick={() => handleNavigate('landing')}>
            <i className="fa-solid fa-arrow-left" aria-hidden="true"></i>
            <span className="public-flow-home-label">Voltar para o início</span>
            <span className="public-flow-home-short">Início</span>
          </button>
        </header>
      )}

      {showMain ? (
        <MainLayout onNavigate={handleNavigate} showToast={showToast} />
      ) : (
        <>
          {currentScreen === 'landing' && <LandingView plans={plans} onNavigate={handleNavigate} onChoosePlan={handleChoosePlan} />}
          {currentScreen === 'login' && <LoginView onNavigate={handleNavigate} showToast={showToast} />}
          {currentScreen === 'signup' && <SignupView plans={plans} onNavigate={handleNavigate} onChoosePlan={handleChoosePlan} />}
          {currentScreen === 'checkout' && (
            <CheckoutView
              planId={selectedPlanId}
              plans={plans}
              isPaid={paidPlanId === selectedPlanId}
              onNavigate={handleNavigate}
              onPaymentComplete={handlePaymentComplete}
              onContinue={continueRegistration}
            />
          )}
          {currentScreen === 'cad-empresa' && paidPlanId && (
            <CadEmpresaView
              onNavigate={handleNavigate}
              showToast={showToast}
              onSaveTempEmpresa={data => setTempEmpresa(data)}
              tempEmpresa={tempEmpresa}
              planoId={selectedPlanId}
            />
          )}
          {currentScreen === 'cad-adm' && paidPlanId && (
            <CadAdmView
              onNavigate={handleNavigate}
              showToast={showToast}
              tempEmpresa={tempEmpresa}
              planoId={selectedPlanId}
            />
          )}
          {currentScreen === 'main' && !user && (
            <LoginView onNavigate={handleNavigate} showToast={showToast} />
          )}
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
