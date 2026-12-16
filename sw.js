/* Production IBC : hors ligne et notifications */
const CACHE = 'ibc-prod-20261216-1800';
const CORE = ['./', './index.html', './config.js', './supabase.js', './qrcode.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './icon-maskable-512.png', './xlsx.full.min.js', './modele_prod.json', './fenetres.json', './css/app.css?v=20261216-1800', './css/bureau.css?v=20261216-1800', './css/atelier.css?v=20261216-1800', './css/defilement.css?v=20261216-1800', './js/00-version.js?v=20261216-1800', './js/01-etat-outils-catalogue.js?v=20261216-1800', './js/02-calculs-lot.js?v=20261216-1800', './js/03-stockage-synchro.js?v=20261216-1800', './js/04-fragments-interface.js?v=20261216-1800', './js/05-vue-brassage.js?v=20261216-1800', './js/06-vue-lots.js?v=20261216-1800', './js/07-vue-planning.js?v=20261216-1800', './js/08-lot-reference.js?v=20261216-1800', './js/09-vue-stock.js?v=20261216-1800', './js/10-vue-couts-todo.js?v=20261216-1800', './js/11-navigation.js?v=20261216-1800', './js/12-vue-accueil.js?v=20261216-1800', './js/13-menu-roles-sauvegardes.js?v=20261216-1800', './js/14-vue-recettes.js?v=20261216-1800', './js/15-recette-stats-eau.js?v=20261216-1800', './js/16-consignes-mode-brasserie.js?v=20261216-1800', './js/17-impression-qr-notifications.js?v=20261216-1800', './js/18-cinetique-ph.js?v=20261216-1800', './js/19-calendrier-deplacements.js?v=20261216-1800', './js/20-rendu.js?v=20261216-1800', './js/21-interactions.js?v=20261216-1800', './js/22-exports.js?v=20261216-1800', './js/23-recherche-sommaire.js?v=20261216-1800', './js/24-atelier.js?v=20261216-1800', './js/25-atelier-brassage.js?v=20261216-1800', './js/26-liens-donnees.js?v=20261216-1800', './js/27-lecture-documents.js?v=20261216-1800', './js/99-demarrage.js?v=20261216-1800'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(CORE.map(u => c.add(u)))  /* un fichier manquant ne bloque plus le mode hors ligne */).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ibc-prod-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const url = new URL(r.url), same = url.origin === location.origin;
  if (same && /\/tests\.html$/.test(url.pathname)) return; /* page de tests : toujours en ligne, jamais mise en cache à la place de l'application */
  if (r.mode === 'navigate' || (same && /\/(index\.html|config\.js)?$/.test(url.pathname))) {
    const key = /config\.js$/.test(url.pathname) ? './config.js' : './index.html';
    e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(key, cp)); } return res; }).catch(() => caches.match(key).then(h => h || new Response('Hors ligne : ouvre l’application une fois avec du réseau.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }))));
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
