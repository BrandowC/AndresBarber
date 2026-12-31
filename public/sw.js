// Service worker mínimo: hace la PWA instalable y siempre prefiere la versión más nueva.
// Red primero; si no hay internet, muestra lo último guardado. Supabase nunca se guarda.
const CACHE = 'andres-barber-v2';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // El video va directo a la red: Safari falla si el service worker responde sus pedidos por partes.
  if (req.method !== 'GET' || url.origin !== self.location.origin || req.headers.has('range') || url.pathname.endsWith('.mp4')) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('/')))
  );
});

// Avisos de citas nuevas (llegan aunque la app esté cerrada).
self.addEventListener('push', (e) => {
  const data = e.data ? e.data.json() : {};
  e.waitUntil(
    self.registration.showNotification(data.title || 'Andrés Barber Shop', {
      body: data.body || 'Tienes una cita nueva.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      vibrate: [200, 100, 200],
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => (list.length ? list[0].focus() : self.clients.openWindow('/')))
  );
});
