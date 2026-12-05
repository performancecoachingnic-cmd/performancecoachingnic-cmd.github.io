// Iron Log – Service Worker: App startet auch offline. Eigene Dateien: aus dem Speicher, im Hintergrund aktualisiert.
// Server-Anfragen (andere Adresse) laufen nie über den Speicher.
const VERSION = 'ironlog-v27';
const START = ['./', './app.html', './manifest.webmanifest', './css/tokens.css', './css/ui.css', './js/main.js', './icons/icon-192.png', './datenschutz.html', './impressum.html'];
// Cloudflare Pages leitet /app.html → /app und /index.html → / um. Safari lehnt umgeleitete Antworten aus dem
// Service Worker ab („Response served by service worker has redirections“, Nic 04.12.2026): darum jede Antwort
// vor dem Speichern und Ausliefern „sauber“ kopieren (gleicher Inhalt, ohne Umleitungs-Kennzeichen).
const sauber = async (r) => (r && r.redirected ? new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: r.headers }) : r);
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(START.map((u) => fetch(u, { cache: 'reload' }).then(sauber).then((r) => (r && r.ok ? c.put(u, r) : null)).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== VERSION && !x.startsWith('ironlog-alt')).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /\/(rest|auth|functions)\/v1\//.test(u.pathname)) return;
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const alt = await c.match(e.request, { ignoreSearch: true });
    const neu = fetch(e.request).then(sauber).then((r) => { if (r && r.ok) c.put(e.request, r.clone()); return r; }).catch(() => alt);
    return alt ? sauber(alt) : neu;
  }));
});
// Mitteilungen (Erinnerungen vom Server, Nic 04.12.2026)
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Iron Log', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Iron Log', { body: d.body || '', tag: d.tag || undefined, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', vibrate: [400, 150, 400], renotify: !!d.tag, data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((L) => {
    for (const c of L) if ('focus' in c) return c.focus();
    return self.clients.openWindow((e.notification.data && e.notification.data.url) || './');
  }));
});
