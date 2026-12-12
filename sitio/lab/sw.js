/* OdontoLAB: copia de las pantallas para abrir rápido y aguantar un corte de internet. Los datos siempre se piden al servidor. */
const NAME = 'odontolab-1';
const FILES = ['/lab/', '/lab/lab.css', '/lab/core.js', '/lab/demo.js', '/lab/vistas.js', '/lab/app.js', '/lab/manifest.webmanifest', '/img/icono.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || FILES.indexOf(u.pathname) < 0) return;
  /* primero la red (para ver siempre la última versión); si no hay internet, la copia */
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(NAME).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(m => m || caches.match('/lab/'))));
});
