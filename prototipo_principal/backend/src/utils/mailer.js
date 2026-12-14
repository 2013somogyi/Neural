// Envio de e-mail transacional via Resend (HTTPS, sem dependência nova).
// Configuração no Railway (serviço backend):
//   RESEND_API_KEY  -> chave criada em resend.com (API Keys)
//   EMAIL_FROM      -> remetente verificado, ex.: "Neural <nao-responda@seudominio.com.br>"
// Sem essas variáveis, o envio falha com erro honesto (nunca sucesso falso
// e o código nunca é exposto na tela, na API ou em log).
function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

async function sendEmail({ to, subject, text }) {
  if (!emailConfigured()) {
    const error = new Error('Envio de e-mail não configurado no servidor.');
    error.code = 'EMAIL_NOT_CONFIGURED';
    throw error;
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }),
  });
  if (!response.ok) {
    const error = new Error(`Falha ao enviar e-mail (HTTP ${response.status}).`);
    error.code = 'EMAIL_SEND_FAILED';
    throw error;
  }
  return response.json().catch(() => ({}));
}

module.exports = { emailConfigured, sendEmail };
