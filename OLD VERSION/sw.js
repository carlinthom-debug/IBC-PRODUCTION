/* Production IBC : hors ligne et notifications */
const CACHE = 'ibc-prod-20261214-1530';
/* Cloudflare redirige /index.html vers / : une réponse « redirigée » ne peut pas servir une page hors ligne, on la recopie proprement */
const plain = res => res.redirected ? res.blob().then(b => new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers })) : Promise.resolve(res);
const CORE = ['./', './index.html', './config.js', './supabase.js', './qrcode.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './icon-maskable-512.png', './xlsx.full.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(CORE.map(u => fetch(u, { cache: 'reload' }).then(res => { if (!res.ok) throw new Error(u); return plain(res).then(p => c.put(u, p)); })))  /* un fichier manquant ne bloque plus le mode hors ligne */).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ibc-prod-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const url = new URL(r.url), same = url.origin === location.origin;
  if (r.mode === 'navigate' || (same && /\/(index\.html|config\.js)?$/.test(url.pathname))) {
    const key = /config\.js$/.test(url.pathname) ? './config.js' : './index.html';
    e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); plain(cp).then(p => caches.open(CACHE).then(c => c.put(key, p))); } return res; }).catch(() => caches.match(key).then(h => h || new Response('Hors ligne : ouvre l’application une fois avec du réseau.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }))));
    return;
  }
  if (!same && !/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return;
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }).catch(() => new Response('', { status: 504 }))));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Production IBC', { body: d.body || '', icon: './icon-192.png', badge: './icon-192.png', tag: d.tag || 'ibc-taches', data: { url: d.url || './#accueil' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL(e.notification.data?.url || './#accueil', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => { for (const w of ws) { if ('focus' in w) { w.navigate(url).catch(() => {}); return w.focus(); } } return clients.openWindow(url); }));
});
