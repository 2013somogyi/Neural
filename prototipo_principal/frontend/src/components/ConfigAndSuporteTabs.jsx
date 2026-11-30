import React from 'react';

export function SuporteTab() {
  const abrirWhatsAppSuporte = () => {
    const numero = "5511999999999";
    const mensagem = encodeURIComponent("Olá, estou utilizando o sistema N Neural e preciso de suporte para a minha assistência técnica.");
    window.open(`https://wa.me/${numero}?text=${mensagem}`, '_blank');
  };

  return (
    <div className="bg-white p-6 rounded-2xl border-2 border-orange-100 shadow-sm text-center">
      <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-3xl mx-auto mb-3">
        <i className="fa-solid fa-headset"></i>
      </div>
      <h2 className="text-2xl font-bold text-slate-900">Suporte N Neural</h2>
      <p className="text-xs text-slate-500 mb-6 max-w-md mx-auto">
        Precisa de ajuda com o sistema ou banco de dados? Fale diretamente com nossa equipe de suporte 24 horas.
      </p>
      <button onClick={abrirWhatsAppSuporte} className="btn-dorfic px-8 py-3 text-sm">
        Abrir Chamado via WhatsApp
      </button>
    </div>
  );
}
