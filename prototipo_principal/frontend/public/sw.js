// Service worker minimo do N Neural: existe para a instalabilidade do
// web app. Nao guarda cache de proposito, para nunca servir uma versao
// antiga do sistema depois de um deploy no Railway.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});
