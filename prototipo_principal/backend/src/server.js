const express = require('express');
const cors = require('cors');
const { rateLimiter } = require('./middleware/rateLimiter');
const authRoutes = require('./routes/authRoutes');
const clienteRoutes = require('./routes/clienteRoutes');
const osRoutes = require('./routes/osRoutes');
const pecaRoutes = require('./routes/pecaRoutes');
const fornecedorRoutes = require('./routes/fornecedorRoutes');
const tecnicoRoutes = require('./routes/tecnicoRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const empresaRoutes = require('./routes/empresaRoutes');
const masterRoutes = require('./routes/masterRoutes');
const statusConfigRoutes = require('./routes/statusConfigRoutes');
const preferenciaRoutes = require('./routes/preferenciaRoutes');
const configuracaoRoutes = require('./routes/configuracaoRoutes');
const notificacaoRoutes = require('./routes/notificacaoRoutes');
const contaRoutes = require('./routes/contaRoutes');
const relatorioRoutes = require('./routes/relatorioRoutes');
const db = require('./db/database');

const app = express();
app.disable('x-powered-by');
const PORT = process.env.PORT || 4000;

// Security Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// Configure CORS
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(origin => origin.trim())
  : ['http://localhost:3000', 'http://127.0.0.1:3000'];

console.log('CORS origens permitidas:', allowedOrigins);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
      callback(null, true);
    } else {
      // Origem fora da lista: sem cabeçalhos CORS (o navegador bloqueia),
      // sem transformar a requisição em erro 500.
      callback(null, false);
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Empresa-Id'],
  optionsSuccessStatus: 204
};

// Responde preflights OPTIONS antes de qualquer outro middleware
// Express 5 não aceita '*' como padrão de rota — usar '/{*path}' (glob)
app.options('/{*path}', cors(corsOptions));
app.use(cors(corsOptions));

app.use(express.json({ limit: '10mb' }));

// Healthcheck (não depende do banco estar pronto)
app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({
      status: 'ok',
      service: 'Neural API',
      database: 'connected'
    });
  } catch (error) {
    console.error('Falha ao verificar a conexão com o PostgreSQL:', error.message);
    res.status(503).json({
      status: 'error',
      service: 'Neural API',
      database: 'disconnected'
    });
  }
});

// Rate Limiting for Auth Endpoints
const authLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Muitas tentativas de autenticação. Por favor, aguarde alguns minutos.'
});

// Register API Routes (auth primeiro, sem o guard do banco — /plans não usa banco)
app.use('/api/auth', authLimiter, authRoutes);

// Guard do banco: todas as rotas abaixo precisam do banco inicializado
app.use(async (req, res, next) => {
  try {
    await db.ready;
    next();
  } catch (err) {
    next(err);
  }
});
app.use('/api/clientes', clienteRoutes);
// status-config antes de osRoutes: senão PUT/GET /os/status-config
// cai em /os/:id e responde 404 (rota existia mas nunca era alcançada).
app.use('/api/os', statusConfigRoutes);
app.use('/api/os', osRoutes);
app.use('/api/pecas', pecaRoutes);
app.use('/api/fornecedores', fornecedorRoutes);
app.use('/api/tecnicos', tecnicoRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/empresa', empresaRoutes);
app.use('/api/master/empresas', masterRoutes);
app.use('/api/preferencias', preferenciaRoutes);
app.use('/api/configuracoes', configuracaoRoutes);
app.use('/api/notificacoes', notificacaoRoutes);
app.use('/api/conta', contaRoutes);
app.use('/api/relatorios', relatorioRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);

  // Garante CORS mesmo em respostas de erro
  const origin = req.headers.origin;
  if (origin && (!process.env.NODE_ENV || process.env.NODE_ENV !== 'production' || allowedOrigins.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }

  const isProd = process.env.NODE_ENV === 'production';
  // Banco indisponível (ex.: Supabase pausado) não é erro de credencial
  // nem erro interno genérico: responde 503 com a causa honesta.
  const dbUnavailable = err.code === 'DB_UNAVAILABLE';
  res.status(dbUnavailable ? 503 : (err.status || 500)).json({
    message: dbUnavailable
      ? 'Banco de dados indisponível no momento. Tente novamente em alguns minutos.'
      : 'Erro interno no servidor.',
    ...(dbUnavailable ? { code: 'DB_UNAVAILABLE' } : {}),
    ...(isProd ? {} : { error: err.message })
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Servidor Neural executando na porta ${PORT}`);
  });

  // Dispara a inicialização do banco após o servidor subir
  db.ready
    .then(() => {
      console.log('Banco de dados inicializado com sucesso.');
    })
    .catch(err => {
      console.error('Falha ao inicializar o banco de dados:', err.message);
      console.error('O servidor está no ar mas as rotas de banco retornarão erro.');
    });
}

module.exports = app;
