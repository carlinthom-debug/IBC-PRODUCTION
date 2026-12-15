/* Production IBC · 24-atelier.js — mode Atelier : la vue téléphone de la brasserie (sombre, gros boutons, une chose par écran).
   Écrans : Journée (tâches du jour), Mesure (pavé numérique), Cuves (état des fermenteurs), Brassage (brassins du jour).
   Réutilise les données et fonctions du Bureau : tâches (tachesDe), planning (cuvesSorted, cycles, agenda), lots (S.lots, queue). */
'use strict';

/* ---- état : ouvert par défaut sur téléphone, mémorisé par appareil */
(() => {
  let v = null; try { v = localStorage.getItem('ibc-atelier'); } catch (e) { /* */ }
  S.atelier = v === null ? window.innerWidth < 760 : v === '1';
  S.atTab = 'jour'; S.atKind = 'dens'; S.atVal = ''; S.atLot = null;
})();
function atelierSet(on) {
  S.atelier = !!on; try { localStorage.setItem('ibc-atelier', on ? '1' : '0'); } catch (e) { /* */ }
  document.body.classList.toggle('atelier', S.atelier); window.scrollTo(0, 0); render();
}

/* ---- petits outils */
const AT_DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const atDay = d => { const s = AT_DAY.format(new Date(d + 'T12:00:00')); return s.charAt(0).toUpperCase() + s.slice(1); };
const atWhen = d => { const n = diffD(d, TODAY); if (n === 0) return 'aujourd’hui'; if (n === 1) return 'demain'; if (n > 1 && n < 7) return new Intl.DateTimeFormat('fr-FR', { weekday: 'long' }).format(new Date(d + 'T12:00:00')); return fmtD(d); };
const atLastM = (l, k) => [...(l?.ferm || [])].reverse().find(m => num(m[k]) !== null) || null;
const AT_ICON = {
  jour: '<path d="M3 11 12 4l9 7v9H3z"/>', mesure: '<path d="M12 3v12"/><circle cx="12" cy="17" r="4"/>',
  cuves: '<rect x="6" y="3" width="12" height="18" rx="4"/><path d="M6 9h12"/>', brass: '<path d="M5 8h14l-2 13H7z"/><path d="M9 8V4h6v4"/>',
  bureau: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'
};
const atSvg = (k, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${AT_ICON[k]}</svg>`;

/* lots à suivre : en fermentation (ou en brassage), du plus récent au plus ancien */
const atCuve = id => S.lots[id]?.cuve || (typeof cyclesOfLot === 'function' ? cyclesOfLot(id)[0]?.cuve : '') || '';
const atLots = () => lotsSorted().filter(([, l]) => ['En fermentation', 'En brassage'].includes(l.statut));

/* état d'une cuve aujourd'hui, d'après le planning */
function atCuves() {
  const nextOf = {}; for (const t of agenda(addD(TODAY, 1), addD(TODAY, 14))) if (!nextOf[t.cuve]) nextOf[t.cuve] = t;
  return cuvesSorted().map(([id, p]) => {
    const c = cycles(p).find(x => x.start <= TODAY && TODAY <= x.end) || null;
    const lot = c?.lot && S.lots[c.lot] ? S.lots[c.lot] : null, nx = nextOf[id];
    const nom = c ? (S.rec[c.rec]?.nom || c.label || lot?.recette || 'Occupée') : '';
    return { id, cap: num(p.cap), occ: !!c, nom, col: c ? beerCol(nom, c.rec) : null, j: c ? diffD(TODAY, c.start) : null, dens: lot ? atLastM(lot, 'dens')?.dens : null, lotId: c?.lot || null,
      next: nx ? `${nx.codes.map(codeName).join(' + ')} ${atWhen(nx.d)}` : '' };
  });
}

/* ---- écrans */
function atHead(sub, title) {
  return `<header class="at-h"><div><div class="at-sub">${esc(sub)}</div><h1>${esc(title)}</h1></div><button class="at-ico" data-at="bureau" aria-label="Passer en mode Bureau" title="Passer en mode Bureau">${atSvg('bureau', 22)}</button></header>`;
}
function atJour() {
  const today = tachesDe(TODAY, TODAY), tomorrow = tachesDe(addD(TODAY, 1), addD(TODAY, 1));
  const todo = today.filter(t => !t.fait);
  const toMeasure = atLots().filter(([, l]) => l.statut === 'En fermentation' && !(l.ferm || []).some(m => m.d === TODAY));
  let now = '';
  if (todo.length) { const t = todo[0]; now = `<div class="at-now-t">${esc(t.titre)}</div><div class="at-now-s">${esc([t.nom, t.cuve].filter(Boolean).join(' · ') || 'Tâche du jour')}</div><button class="at-big dark" data-act="t-done-home" data-id="${esc(t.id)}">Marquer comme faite</button>`; }
  else if (toMeasure.length) { const [id, l] = toMeasure[0]; now = `<div class="at-now-t">Mesurer ${esc(l.lot)}${atCuve(id) ? ' · ' + esc(atCuve(id)) : ''}</div><div class="at-now-s">${esc(l.recette || '')} · densité et pH${atLastM(l, 'dens') ? ' · dernière ' + sg(atLastM(l, 'dens').dens) : ''}</div><button class="at-big dark" data-at="mesure" data-id="${esc(id)}">Saisir la mesure</button>`; }
  const task = t => `<button class="at-row${t.fait ? ' done' : ''}" data-act="t-done-home" data-id="${esc(t.id)}" aria-pressed="${t.fait}"><span class="at-ck">${t.fait ? '✓' : ''}</span><span class="at-rt"><b>${esc(t.titre)}</b><small>${esc(t.fait ? 'fait' : (t.nom || ''))}</small></span><span class="at-tag">${esc(t.cuve || '')}</span></button>`;
  const meas = ([id, l]) => `<button class="at-row" data-at="mesure" data-id="${esc(id)}"><span class="at-ck m">+</span><span class="at-rt"><b>Mesure ${esc(l.recette || l.lot)}</b><small>densité + pH · lot ${esc(l.lot)}</small></span><span class="at-tag">${esc(atCuve(id))}</span></button>`;
  return atHead(atDay(TODAY), 'Ma journée') + `<main class="at-main">
    ${now ? `<section class="at-now" aria-label="Maintenant"><div class="at-k">Maintenant</div>${now}</section>` : `<section class="at-card at-pad"><div class="at-k">Maintenant</div><div class="at-now-t ok">Rien d’urgent</div><div class="at-sub">Toutes les tâches du jour sont faites et les lots sont mesurés.</div></section>`}
    <section class="at-card" aria-label="Aujourd’hui"><h2 class="at-k at-pad">Aujourd’hui</h2>${today.map(task).join('')}${toMeasure.map(meas).join('')}${!today.length && !toMeasure.length ? '<div class="at-pad at-sub">Rien de prévu.</div>' : ''}</section>
    <section class="at-card at-pad" aria-label="Demain"><h2 class="at-k">Demain</h2>${tomorrow.length ? tomorrow.map(t => `<div class="at-line"><span class="at-pill">${esc(t.code ? codeName(t.code) : 'Tâche')}</span>${esc([t.nom, t.cuve].filter(Boolean).join(' · ') || t.titre)}</div>`).join('') : '<div class="at-sub">Rien de prévu.</div>'}</section>
  </main>`;
}
const AT_KIND = { dens: ['Densité', 'dens'], ph: ['pH', 'ph'], t: ['Température (°C)', 't'] };
function atMesure() {
  const ls = atLots(); if (!S.atLot || !S.lots[S.atLot]) S.atLot = ls[0]?.[0] || null;
  const l = S.lots[S.atLot];
  if (!l) return atHead('Mesure', 'Aucun lot en cours') + `<main class="at-main"><section class="at-card at-pad"><div class="at-sub">Aucun lot en fermentation pour l’instant.</div></section></main>`;
  const [lab, key] = AT_KIND[S.atKind], last = atLastM(l, key);
  const hint = last ? `Dernière : ${key === 'dens' ? sg(last.dens) : f(last[key], key === 'ph' ? 2 : 1)} le ${fmtD(last.d)}` : 'Première mesure de ce type';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'];
  return atHead(`${l.recette || ''}${l.date ? ' · J+' + diffD(TODAY, l.date) : ''}`, `${l.lot}${atCuve(S.atLot) ? ' · ' + atCuve(S.atLot) : ''}`) + `<main class="at-main">
    ${ls.length > 1 ? `<div class="at-lots" role="group" aria-label="Lot">${ls.map(([id, x]) => `<button data-at="lot" data-id="${esc(id)}" aria-pressed="${id === S.atLot}">${esc(x.lot)}</button>`).join('')}</div>` : ''}
    <div class="at-seg" role="group" aria-label="Type de mesure">${Object.entries(AT_KIND).map(([k, [n]]) => `<button data-at="kind" data-k="${k}" aria-pressed="${k === S.atKind}">${k === 't' ? 'T°' : n}</button>`).join('')}</div>
    <section class="at-card at-pad at-disp" aria-live="polite"><div class="at-sub">${esc(lab)}</div><div class="at-val" id="at-val">${esc(S.atVal || '—')}</div><div class="at-sub" id="at-hint">${esc(hint)}</div></section>
    <div class="at-pad3">${keys.map(k => `<button class="at-key" data-at="key" data-k="${esc(k)}" aria-label="${k === '⌫' ? 'Effacer' : k === ',' ? 'Virgule' : k}">${k}</button>`).join('')}</div>
    <button class="at-big" data-at="save">Enregistrer</button>
  </main>`;
}
function atCuvesV() {
  const cs = atCuves(), n = cs.filter(c => c.occ).length;
  return atHead(`${cs.length} fermenteurs · ${n} occupé${n > 1 ? 's' : ''}`, 'Cuves') + `<main class="at-main"><div class="at-grid">${cs.map(c => `
    <button class="at-tank${c.occ ? '' : ' free'}"${c.lotId ? ` data-at="mesure" data-id="${esc(c.lotId)}"` : ' disabled'}>
      <span class="at-tk-h"><b>${esc(c.id)}</b>${c.cap ? `<small>${f(c.cap, 0)} hL</small>` : ''}<i style="background:${c.col || '#4A514C'}"></i></span>
      <span class="at-tk-n">${esc(c.occ ? c.nom : 'Libre')}</span>
      <span class="at-tk-s">${esc(c.occ ? [c.j != null ? 'J+' + c.j : '', c.dens != null ? sg(c.dens) : ''].filter(Boolean).join(' · ') : (c.next || 'Disponible'))}</span>
      ${c.occ && c.next ? `<span class="at-tk-x">${esc(c.next)}</span>` : ''}
    </button>`).join('')}</div></main>`;
}
function atBrass() {
  const b = tachesDe(TODAY, addD(TODAY, 7)).filter(t => t.code === 'B' && !t.fait);
  const cur = lotsSorted().filter(([, l]) => l.statut === 'En brassage');
  return atHead('Brassage', 'Brassins') + `<main class="at-main">
    ${cur.length ? `<section class="at-card" aria-label="En cours"><h2 class="at-k at-pad">En cours</h2>${cur.map(([id, l]) => `<button class="at-row" data-at="brew" data-id="${esc(id)}"><span class="at-ck m">▶</span><span class="at-rt"><b>${esc(l.lot)} · ${esc(l.recette || '')}</b><small>ouvrir la saisie avec grands boutons et minuteurs</small></span><span class="at-tag">${esc(l.cuve || '')}</span></button>`).join('')}</section>` : ''}
    <section class="at-card" aria-label="À venir"><h2 class="at-k at-pad">Prochains brassages</h2>${b.length ? b.map(t => `<div class="at-row static"><span class="at-ck m">B</span><span class="at-rt"><b>${esc(t.nom || 'Brassin')}</b><small>${esc(atWhen(t.d))}</small></span><span class="at-tag">${esc(t.cuve)}</span></div>`).join('') : '<div class="at-pad at-sub">Aucun brassage dans les 7 jours.</div>'}</section>
    <button class="at-big ghost" data-at="brew">Ouvrir l’écran Brassage</button>
  </main>`;
}
function vAtelier() {
  const tabs = [['jour', 'Journée'], ['mesure', 'Mesure'], ['cuves', 'Cuves'], ['brass', 'Brassage']];
  const body = S.atTab === 'mesure' ? atMesure() : S.atTab === 'cuves' ? atCuvesV() : S.atTab === 'brass' ? atBrass() : atJour();
  return `<div class="at">${body}<nav class="at-nav" aria-label="Atelier">${tabs.map(([k, l]) => `<button data-at="tab" data-k="${k}"${S.atTab === k ? ' aria-current="page"' : ''}>${atSvg(k === 'brass' ? 'brass' : k, 26)}${l}</button>`).join('')}</nav></div>`;
}

/* ---- enregistrement d'une mesure : mêmes contrôles que la saisie du Bureau (addFerm) */
function atSave() {
  const l = S.lots[S.atLot]; if (!l) return;
  let v = parseNum(S.atVal); if (v === null) { toast('Tape une valeur avant d’enregistrer'); return; }
  const k = AT_KIND[S.atKind][1];
  if (k === 'dens' && v > 2) v = v / 1000;
  if (k === 'dens' && (v < 0.990 || v > 1.150)) { toast(`Densité ${sg(v)} inhabituelle : vérifie la saisie (attendu entre 0,990 et 1,150)`); return; }
  if (k === 'ph' && (v < 2.8 || v > 7)) { toast(`pH ${f(v, 2)} inhabituel : vérifie la saisie`); return; }
  if (k === 't' && (v < -5 || v > 105)) { toast(`Température ${f(v, 1)} °C inhabituelle : vérifie la saisie`); return; }
  l.ferm = l.ferm || [];
  let m = l.ferm.find(x => x.d === TODAY && x.src === 'atelier' && x[k] == null), added = false; /* densité puis pH du même jour : une seule ligne */
  if (!m) { m = { d: TODAY, dens: null, t: null, ph: null, note: '', src: 'atelier' }; if (atCuve(S.atLot)) m.cuve = atCuve(S.atLot); l.ferm.push(m); added = true; }
  m[k] = v; l.ferm.sort((a, b) => (a.d || '').localeCompare(b.d || ''));
  queue('lot', S.atLot);
  const id = S.atLot; S.atVal = '';
  if (S.atKind === 'dens') S.atKind = 'ph';
  render();
  toast(`${AT_KIND[k === 'dens' ? 'dens' : k === 'ph' ? 'ph' : 't'][0]} enregistrée pour ${l.lot}`, () => { const a = S.lots[id]?.ferm; if (!a) return; if (added && a.includes(m) && ['dens', 'ph', 't'].filter(x => x !== k).every(x => m[x] == null)) a.splice(a.indexOf(m), 1); else m[k] = null; queue('lot', id); render(); });
}

/* ---- clics de l'Atelier (attribut data-at, distinct des data-act du Bureau) */
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-at]'); if (!b) return;
  const a = b.dataset.at; e.preventDefault();
  if (a === 'bureau') { atelierSet(false); return; }
  if (a === 'atelier') { atelierSet(true); return; }
  if (a === 'tab') { S.atTab = b.dataset.k; S.atVal = ''; window.scrollTo(0, 0); render(); return; }
  if (a === 'mesure') { S.atTab = 'mesure'; if (b.dataset.id) S.atLot = b.dataset.id; S.atKind = 'dens'; S.atVal = ''; window.scrollTo(0, 0); render(); return; }
  if (a === 'lot') { S.atLot = b.dataset.id; S.atVal = ''; render(); return; }
  if (a === 'kind') { S.atKind = b.dataset.k; S.atVal = ''; render(); return; }
  if (a === 'key') {
    const k = b.dataset.k; S.atVal = k === '⌫' ? S.atVal.slice(0, -1) : k === ',' && S.atVal.includes(',') ? S.atVal : (S.atVal + k).slice(0, 7);
    const el = document.getElementById('at-val'); if (el) el.textContent = S.atVal || '—'; else render(); return;
  }
  if (a === 'save') { atSave(); return; }
  if (a === 'brew') { S.big = true; try { localStorage.setItem('ibc-big', '1'); } catch (x) { /* */ } atelierSet(false); go('brassage', b.dataset.id ? { cur: b.dataset.id, batch: 0, bTab: null, step: 'eau', newLot: null } : {}); return; }
});
document.body.classList.toggle('atelier', S.atelier);
