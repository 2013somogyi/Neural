import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
// Cabeçalhos de segurança da página (a API já manda os dela).
const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      react(),
      tailwindcss()
    ],
    optimizeDeps: {
      include: ['fflate']
    },
    server: {
      host: '127.0.0.1',
      port: 3000,
      headers: securityHeaders,
      proxy: {
        '/api': {
          target: env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:4000',
          changeOrigin: true
        }
      }
    },
    preview: {
      allowedHosts: ['neural-frontend-production.up.railway.app'],
      headers: securityHeaders
    }
  };
})
