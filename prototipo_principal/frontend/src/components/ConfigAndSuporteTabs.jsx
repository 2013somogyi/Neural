import React, { useState } from 'react';

// Canal de suporte do sistema. O número real vem da variável de ambiente
// VITE_SUPORTE_WHATSAPP (somente dígitos, com DDI+DDD). Sem ela, a aba
// não finge um canal que não existe: orienta o usuário e permite copiar
// a mensagem de suporte. (Antes havia um número placeholder fixo.)
const SUPORTE_WHATSAPP = String(import.meta.env.VITE_SUPORTE_WHATSAPP || '').replace(/\D/g, '');

export function SuporteTab() {
  const [copiado, setCopiado] = useState(false);
  const mensagem = 'Olá, estou utilizando o sistema Neural e preciso de suporte para a minha assistência técnica.';

  const abrirWhatsAppSuporte = () => {
    window.open(`https://wa.me/${SUPORTE_WHATSAPP}?text=${encodeURIComponent(mensagem)}`, '_blank');
  };

  const copiarMensagem = async () => {
    try {
      await navigator.clipboard.writeText(mensagem);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border-2 border-orange-100 shadow-sm text-center">
      <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-3xl mx-auto mb-3">
        <i className="fa-solid fa-headset"></i>
      </div>
      <h2 className="text-2xl font-bold text-slate-900">Suporte Neural</h2>
      {SUPORTE_WHATSAPP ? (
        <>
          <p className="text-xs text-slate-500 mb-6 max-w-md mx-auto">
            Precisa de ajuda com o sistema ou banco de dados? Fale com nossa equipe pelo WhatsApp.
          </p>
          <button onClick={abrirWhatsAppSuporte} className="btn-dorfic px-8 py-3 text-sm">
            Abrir Chamado via WhatsApp
          </button>
        </>
      ) : (
        <>
          <p className="text-xs text-slate-500 mb-6 max-w-md mx-auto">
            O canal direto de suporte ainda não foi configurado neste sistema.
            Fale com o gerente ou responsável pela sua empresa. Se precisar,
            copie a mensagem abaixo para enviar ao suporte.
          </p>
          <button onClick={copiarMensagem} className="btn-dorfic px-8 py-3 text-sm">
            {copiado ? 'Mensagem copiada' : 'Copiar mensagem de suporte'}
          </button>
        </>
      )}
    </div>
  );
}
