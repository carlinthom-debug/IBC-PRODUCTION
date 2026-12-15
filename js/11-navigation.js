/* Production IBC · 11-navigation.js — Navigation, adresses directes (#vue/élément), étapes du batch, messages */
'use strict';
/* ====================================================================== navigation */
const VIEWS = ['accueil', 'recettes', 'brassage', 'lots', 'planning', 'commande-stock', 'stock', 'todo', 'couts'];
function hashOf() { return '#' + S.view + (S.view === 'brassage' && S.cur ? '/' + encodeURIComponent(S.cur) : S.view === 'lots' && S.lotOpen && S.sel ? '/' + encodeURIComponent(S.sel) : S.view === 'recettes' && S.recOpen && S.rsel ? '/' + encodeURIComponent(S.rsel) : ''); }
function syncHash(push) { try { const h = hashOf(); if (location.hash !== h) history[push ? 'pushState' : 'replaceState'](null, '', h); } catch (e) { /* navigation sans historique */ } }
function readHash() {
  const m = /^#([a-z]+)(?:\/(.+))?$/.exec(location.hash || ''); if (!m || !(VIEWS.includes(m[1]) || m[1] === 'cuve')) return false;
  let id = null; try { id = m[2] ? decodeURIComponent(m[2]) : null; } catch (e) { id = null; }
  if (m[1] === 'recettes' && id && id.includes('~')) { const i = id.lastIndexOf('~'); S.rsecGo = id.slice(i + 1); id = id.slice(0, i) || null; } /* #recettes/<recette>~<section> */
  S.view = m[1];
  if (m[1] === 'brassage' && id) S.cur = id;
  if (m[1] === 'lots') { if (id) S.sel = id; S.lotOpen = !!id; }
  if (m[1] === 'recettes') { if (id) S.rsel = id; S.recOpen = !!id; }
  if (m[1] === 'cuve' && id) { S.pendingCuve = id; S.view = 'lots'; }
  return true;
}
function go(v, o = {}) { if (typeof canView === 'function' && !canView(v)) { toast('Cet onglet n’est pas accessible avec ton rôle'); return; } S.view = v; S.confirm = null; S.edit = null; S.quick = null; if (S.menu) { S.menu = false; renderMenu(); } if ('start' in o) { S.planDays = null; S.planPos = null; } Object.assign(S, o); syncHash(true); render(); window.scrollTo(0, 0); }
window.addEventListener('popstate', () => { if (readHash()) { S.edit = null; S.confirm = null; render(); } });

/* ====================================================================== étapes du batch */
const STEPS = [['eau', 'Eau'], ['cereales', 'Céréales'], ['empatage', 'Empâtage'], ['filtration', 'Filtration'], ['ebullition', 'Ébullition'], ['houblons', 'Houblons'], ['autres', 'Autres'], ['volumes', 'Volumes']];
const narrow = () => window.matchMedia('(max-width:900px)').matches;
const sec = (s, cls) => `<section class="card ${cls}${S.step === s || S.step === 'all' ? ' cur' : ''}" data-s="${s}">`;
function stepBar() {
  return `<div class="steps" role="group" aria-label="Étapes du batch">${STEPS.map(([s, t]) => `<button class="step" data-act="step" data-s="${s}" aria-pressed="${S.step === s}">${t}<span class="dot" data-sd="${s}" hidden></span></button>`).join('')}<button class="step only-narrow" data-act="step" data-s="all" aria-pressed="${S.step === 'all'}">Tout afficher</button></div>`;
}
function stepNav() {
  return `<div class="stepnav"><button class="btn" data-act="stepgo" data-n="-1">‹ Précédent</button><button class="btn pri" data-act="stepgo" data-n="1">Suivant ›</button></div>`;
}
function setStep(s, scroll = true) {
  S.step = s; const g = $('#bgrid'); if (!g) { render(); return; }
  g.querySelectorAll(':scope>section').forEach(n => n.classList.toggle('cur', s === 'all' || n.dataset.s === s));
  app.querySelectorAll('.step').forEach(b => { const on = b.dataset.s === s; b.setAttribute('aria-pressed', on); if (on && narrow()) b.scrollIntoView({ block: 'nearest', inline: 'center' }); });
  if (!scroll) return;
  if (narrow()) { const bar = $('.steps'); if (bar) window.scrollTo(0, Math.max(0, bar.getBoundingClientRect().top + window.scrollY - 60)); }
  else if (s !== 'all') g.querySelector(`[data-s="${s}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function stepDone(b, s) {
  const p = b.proc || {}, any = a => (a || []).some(x => x.n && num(x.q));
  switch (s) {
    case 'eau': return num(b.eau?.vol) !== null;
    case 'cereales': return any(b.grains);
    case 'empatage': return num(p.mash_t) !== null;
    case 'filtration': return num(p.fr_d) !== null || num(p.sp_vol) !== null;
    case 'ebullition': return num(p.pb_vol) !== null && num(p.pb_d) !== null;
    case 'houblons': return any(b.boil) || any(b.wp);
    case 'autres': return any(b.autres);
    case 'volumes': return num(p.t_cool) !== null || num(b.ajout) !== null;
  }
  return false;
}
function stepGo(n) {
  const L = S.lots[S.cur]; if (!L) return; const nb = L.nb || 1;
  const i = S.step === 'all' ? (n > 0 ? STEPS.length - 1 : 0) : STEPS.findIndex(x => x[0] === S.step), j = i + n;
  if (j >= 0 && j < STEPS.length) { setStep(STEPS[j][0]); return; }
  if (j < 0 && S.batch > 0) { S.batch--; S.step = STEPS[STEPS.length - 1][0]; render(); window.scrollTo(0, 0); return; }
  if (j >= STEPS.length) { S.batch = Math.min(nb, S.batch + 1); S.step = 'eau'; render(); window.scrollTo(0, 0); }
}
function rePart(lid, path) {
  const el = [...app.querySelectorAll('[data-part]')].find(n => n.dataset.part === lid + '|' + path);
  if (!el) { render(); return; }
  el.outerHTML = ingTable(lid, path, ...JSON.parse(el.dataset.args)); refreshCalcs();
}
function copyBatch1() {
  const L = S.lots[S.cur], i = S.batch; if (!L || i < 1 || !L.batches[i] || !L.batches[0]) return;
  const prev = clone(L.batches[i]), src = L.batches[0], id = S.cur;
  for (const k of ['grains', 'boil', 'wp', 'autres']) L.batches[i][k] = clone(src[k] || []);
  L.batches[i].eau = clone(src.eau || { sels: {} });
  queue('lot', id); render();
  toast(`Ingrédients et eau du batch 1 copiés dans le batch ${i + 1}`, () => { if (S.lots[id]?.batches[i]) { S.lots[id].batches[i] = prev; queue('lot', id); render(); } });
}

/* ====================================================================== messages */
let toastT = null, undoFn = null;
function toast(msg, undo) {
  const el = $('#toast'); undoFn = undo || null;
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">Annuler</button>' : ''}`; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; undoFn = null; }, undo ? 7000 : 3200);
}
