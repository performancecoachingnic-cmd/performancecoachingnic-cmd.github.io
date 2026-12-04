// Iron Log – Service Worker: App startet auch offline. Eigene Dateien: aus dem Speicher, im Hintergrund aktualisiert.
// Server-Anfragen (andere Adresse) laufen nie über den Speicher.
const VERSION = 'ironlog-v13';
const START = ['./', './index.html', './app.html', './manifest.webmanifest', './css/tokens.css', './css/ui.css', './js/main.js', './icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(START)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== VERSION && !x.startsWith('ironlog-alt')).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /\/(rest|auth|functions)\/v1\//.test(u.pathname)) return;
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const alt = await c.match(e.request, { ignoreSearch: true });
    const neu = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => alt);
    return alt || neu;
  }));
});
// Erinnerungen vom Server (wie in der alten App)
self.addEventListener('push', (e) => {
  let d = { title: 'Iron Log', body: '' }; try { d = e.data.json(); } catch (_) { /* leer */ }
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, tag: d.tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', vibrate: [400, 150, 400, 150, 800], renotify: true, requireInteraction: true }));
});
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.openWindow('./')); });
