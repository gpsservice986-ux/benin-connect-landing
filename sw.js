// Service Worker — Bénin Connect (benin-connect.com)
// Permet l'ouverture hors connexion de la page d'accueil et préserve le cache 30 jours des aperçus produits
const BC_SHELL_CACHE = 'bc-shell-v1';
const BC_PROTECTED = [BC_SHELL_CACHE, 'bc-preview-images-v1'];
const BC_PRECACHE = ['/', '/index.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(BC_SHELL_CACHE)
      .then((cache) => Promise.all(BC_PRECACHE.map((u) => cache.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !BC_PROTECTED.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.pathname.toLowerCase().endsWith('.apk')) return;
  if (url.hostname.includes('supabase.co') && !url.pathname.includes('/storage/v1/object/public/')) return;
  if (url.hostname.includes('googletagmanager.com') || url.hostname.includes('google-analytics.com')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const ct = (res && res.headers && res.headers.get('content-type')) || '';
          if (res && res.ok && ct.includes('text/html')) {
            caches.open(BC_SHELL_CACHE).then((c) => c.put('/index.html', res.clone())).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
    );
    return;
  }

  if (
    url.origin === self.location.origin ||
    url.hostname.includes('cdn.jsdelivr.net') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com')
  ) {
    event.respondWith(
      caches.open(BC_SHELL_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const net = fetch(req).then((res) => {
            if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
            return res;
          }).catch(() => cached);
          return cached || net;
        })
      )
    );
  }
});
