/* Production IBC · 23-recherche-sommaire.js — Contrôle de démarrage (Supabase relié ?), recherche globale, sommaire de la fiche recette */
'use strict';

/* ====================================================================== contrôle de démarrage */
/* Dit pourquoi l'application n'est pas reliée à Supabase ; vide si tout va bien. */
function cfgIssue() {
  if (!STANDALONE) return '';
  const c = window.IBC_CONFIG;
  if (!c) return 'config.js est absent ou illisible : l’application ne sait pas où se trouve la base.';
  if (!c.supabaseUrl || !c.supabaseKey) return 'config.js est vide (adresse ou clé Supabase manquante) : les saisies restent sur cet appareil et ne sont pas partagées.';
  if (!window.supabase?.createClient) return 'La bibliothèque supabase.js ne s’est pas chargée : vérifie qu’elle est bien publiée à côté d’index.html.';
  return '';
}
function vCfgAlert() {
  const m = cfgIssue();
  return m ? `<div class="warnbox cfgw" role="alert"><b>Supabase non relié.</b> ${esc(m)} Remets ton <code>config.js</code> (Project URL et clé publique « publishable ») à côté d’index.html, puis recharge la page.</div>` : '';
}
const appVersion = () => String(window.__VERSION__ || '').replace(/^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})$/, '$3/$2/$1 $4:$5') || '—';

/* ====================================================================== recherche globale (bouton ⌕, touche / ou Ctrl+K) */
const SRCH = { q: '', i: 0, items: [] };
const VIEW_L = { accueil: 'Accueil', recettes: 'Recettes', brassage: 'Brassage', lots: 'Lots', planning: 'Planning', 'commande-stock': 'Commande Stock', stock: 'Stock', todo: 'To-do', couts: 'Coûts' };
function searchItems(q) {
  const t = normN(q || '').split(' ').filter(Boolean); if (!t.length) return [];
  const hit = s => t.every(w => s.includes(w)), out = [];
  for (const v of VIEWS) if ((typeof canView !== 'function' || canView(v)) && hit(normN(VIEW_L[v] || v))) out.push({ k: 'Écran', t: VIEW_L[v] || v, s: '', go: () => go(v) });
  const recs = Object.entries(S.rec || {}).filter(([, r]) => hit(normN(`${r.nom} ${r.style || ''}`))).sort((a, b) => String(a[1].nom).localeCompare(String(b[1].nom), 'fr'));
  for (const [id, r] of recs) out.push({ k: 'Recette', t: r.nom || 'Sans nom', s: r.style || '', go: () => go('recettes', { rsel: id, recOpen: true }) });
  const lots = Object.entries(S.lots || {}).filter(([id, l]) => hit(normN(`${l.lot || ''} ${l.recette || ''} ${lotCuve(id)} ${l.statut || ''} ${l.style || ''}`))).sort((a, b) => String(b[1].date || '').localeCompare(String(a[1].date || '')));
  for (const [id, l] of lots) out.push({ k: 'Lot', t: `${l.lot || id} · ${l.recette || ''}`, s: [l.date ? fmtD(l.date) : '', lotCuve(id), l.statut].filter(Boolean).join(' · '), go: () => go('lots', { sel: id, lotOpen: true }) });
  return out.slice(0, 40);
}
function searchOpen() {
  const el = $('#search'); if (!el) return;
  el.hidden = false; SRCH.q = ''; SRCH.i = 0;
  el.innerHTML = `<div class="srch-box" role="dialog" aria-label="Rechercher"><div class="row"><span class="in" style="flex:1"><input id="srch-q" placeholder="Recette, lot (I042), cuve, écran…" autocomplete="off" enterkeyhint="go"></span><button class="btn sm ghost" data-srch="close">Fermer</button></div><div class="srch-r" id="srch-r"><div class="sub">Tape quelques lettres. Entrée ouvre le premier résultat, ↑ ↓ pour choisir.</div></div></div>`;
  setTimeout(() => $('#srch-q')?.focus(), 0);
}
function searchClose() { const el = $('#search'); if (el) { el.hidden = true; el.innerHTML = ''; } }
function searchDraw() {
  const box = $('#srch-r'); if (!box) return;
  SRCH.items = searchItems(SRCH.q); SRCH.i = Math.min(SRCH.i, Math.max(0, SRCH.items.length - 1));
  box.innerHTML = !SRCH.q.trim() ? '<div class="sub">Tape quelques lettres. Entrée ouvre le premier résultat, ↑ ↓ pour choisir.</div>'
    : SRCH.items.length ? SRCH.items.map((x, i) => `<button class="srch-it${i === SRCH.i ? ' on' : ''}" data-srch="go" data-i="${i}"><small>${esc(x.k)}</small><b>${esc(x.t)}</b>${x.s ? `<span>${esc(x.s)}</span>` : ''}</button>`).join('')
    : '<div class="sub">Rien ne correspond.</div>';
  box.querySelector('.srch-it.on')?.scrollIntoView({ block: 'nearest' });
}
function searchGo(i) { const x = SRCH.items[i]; if (!x) return; searchClose(); x.go(); }
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-srch]');
  if (b) { e.preventDefault(); if (b.dataset.srch === 'open') searchOpen(); else if (b.dataset.srch === 'close') searchClose(); else searchGo(+b.dataset.i); return; }
  if (e.target.id === 'search') searchClose();
});
document.addEventListener('input', e => { if (e.target.id === 'srch-q') { SRCH.q = e.target.value; SRCH.i = 0; searchDraw(); } });
document.addEventListener('keydown', e => {
  const open = !$('#search')?.hidden;
  if (open) {
    if (e.key === 'Escape') { e.preventDefault(); searchClose(); return; }
    if (e.target.id !== 'srch-q') return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); SRCH.i = Math.max(0, Math.min(SRCH.items.length - 1, SRCH.i + (e.key === 'ArrowDown' ? 1 : -1))); searchDraw(); return; }
    if (e.key === 'Enter') { e.preventDefault(); searchGo(SRCH.i); }
    return;
  }
  const editing = /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '') || e.target?.isContentEditable;
  if ((e.key === '/' && !editing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { if (S.login) return; e.preventDefault(); searchOpen(); }
}, true);

/* ====================================================================== fiche recette : résumé collant et sommaire des sections */
/* adresse directe d'une section : #recettes/<recette>~<section>, par exemple #recettes/happy-guinguette~eau */
const REC_SECS = [['consignes', 'Consignes'], ['stats', 'Stats'], ['eau', 'Eau'], ['calendrier', 'Calendrier'], ['cereales', 'Céréales'], ['houblons', 'Houblons'], ['levure', 'Levure'], ['autres', 'Autres'], ['estimation', 'Coûts'], ['notes', 'Notes']];
const recAnc = (html, k) => html ? html.replace('<section ', `<section id="rs-${k}" `) : '';
function recSumVals(r) {
  const c = recCalc(r), cb = r.cible || {};
  const og = c.ogEst ?? num(cb.og), fg = c.fgEst ?? num(cb.fg), abv = c.abv ?? num(r.alc);
  const it = (l, v, u = '') => `<span class="rs-i"><small>${l}</small><b>${v}</b>${u ? `<i>${u}</i>` : ''}</span>`;
  return it('Pré-ébu', f(c.pb, 0), 'L') + it('Par batch', f(c.vfvR, 0), 'L') + it('DI', sg(og)) + it('DF', sg(fg)) + it('ALC', f(abv, 1), '%') + it('IBU', f(c.ibu, 0)) + it('EBC', f(c.ebc, 0)) + it('Matière', f(c.matL, 2), '€/L');
}
/* fiche recette en onglets (audit, action 11) : chaque onglet regroupe des sections ; « Tout » garde la fiche complète */
const REC_TABS = [['ingredients', 'Ingrédients', ['cereales', 'houblons', 'levure', 'autres']], ['resume', 'Consignes et stats', ['consignes', 'stats']], ['eau', 'Eau', ['eau']],
  ['calendrier', 'Calendrier', ['calendrier']], ['couts', 'Coûts et notes', ['estimation', 'notes']], ['tout', 'Tout', null]];
const recTabOf = k => (REC_TABS.find(([, , s]) => s && s.includes(k)) || REC_TABS[0])[0];
function recTab() { if (!S.recTab) { try { S.recTab = localStorage.getItem('ibc-rec-onglet') || ''; } catch (e) { /* */ } } return REC_TABS.some(([k]) => k === S.recTab) ? S.recTab : 'ingredients'; }
/* masque les sections hors de l'onglet choisi (elles restent dans la page : calculs et saisies inchangés) */
function recTabHide(html) { const g = REC_TABS.find(([k]) => k === recTab())[2]; return g ? html.replace(/<section id="rs-(\w+)"/g, (m, k) => g.includes(k) ? m : m + ' hidden').replace('<div class="rgrid">', '<div class="rgrid rg-one">') : html; }
function vRecSum(id, present) {
  const t = recTab(), tabs = REC_TABS.filter(([, , s]) => !s || s.some(k => present.includes(k)));
  return `<div class="rsum"><div class="rs-v" data-rsum>${recSumVals(S.rec[id])}</div>
    <nav class="rs-n rs-tabs" role="tablist" aria-label="Onglets de la recette">${tabs.map(([k, l]) => `<button role="tab" data-act="rtab" data-v="${k}" aria-selected="${k === t}" class="${k === t ? 'on' : ''}">${l}</button>`).join('')}</nav></div>`;
}
function recSecGo(k) {
  if (recTabOf(k) !== recTab() && recTab() !== 'tout') { S.recTab = recTabOf(k); render(); }
  const el = document.getElementById('rs-' + k); if (!el) return;
  el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  el.classList.remove('rs-flash'); void el.offsetWidth; el.classList.add('rs-flash');
}
document.addEventListener('click', e => {
  const a = e.target.closest?.('[data-rsec]'); if (!a) return;
  e.preventDefault(); try { history.replaceState(null, '', a.getAttribute('href')); } catch (x) { /* */ }
  recSecGo(a.dataset.rsec);
});
