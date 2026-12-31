// Simple and effective in-memory rate limiting middleware
const attempts = new Map();

// Atrás do proxy da Railway, o X-Forwarded-For chega como
// "origem, ..., ip-real": o último item é o acrescentado pelo proxy.
// Usar o cabeçalho inteiro deixava trocar o prefixo a cada tentativa
// e furar o limite de login; a chave é só o último item.
function clientIpFromRequest(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '');
  const parts = forwarded.split(',').map(part => part.trim()).filter(Boolean);
  return parts[parts.length - 1] || req.socket?.remoteAddress || '127.0.0.1';
}

function rateLimiter({ windowMs = 15 * 60 * 1000, max = 20, message = 'Muitas requisições. Tente novamente mais tarde.' } = {}) {
  return (req, res, next) => {
    const ip = clientIpFromRequest(req);
    const key = `${ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();

    if (!attempts.has(key)) {
      attempts.set(key, []);
    }

    const timestamps = attempts.get(key).filter(ts => now - ts < windowMs);
    timestamps.push(now);
    attempts.set(key, timestamps);

    if (timestamps.length > max) {
      return res.status(429).json({ message });
    }

    next();
  };
}

module.exports = { rateLimiter, clientIpFromRequest };
