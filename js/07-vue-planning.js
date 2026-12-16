/* Production IBC · 07-vue-planning.js — Vue Planning */
'use strict';
/* ====================================================================== vue PLANNING */
function cuveConfigs() {
  const by = new Map((S.cat?.cuves || []).filter(c => c?.id).map(c => [c.id, c]));
  for (const [id, p] of Object.entries(S.plan)) if (!by.has(id)) by.set(id, { id, cap: p.cap, ordre: p.ordre, sr: p.sr });
  return [...by.values()];
}
function activeCuveConfigs() { return cuveConfigs().filter(c => c.actif !== false); }
function ensureCuveConfig(id) {
  const cat = ensureCat(); let row = cat.cuves.find(c => c?.id === id);
  if (!row) { const p = S.plan[id] || {}; row = { id, cap: p.cap ?? null, ordre: p.ordre ?? cat.cuves.length, actif: true }; cat.cuves.push(row); }
  return row;
}
function cuvesSorted() {
  const active = new Set(activeCuveConfigs().map(c => c.id));
  return Object.entries(S.plan).filter(([id]) => active.has(id)).sort((a, b) => (a[1].ordre ?? 99) - (b[1].ordre ?? 99));
}
/* une mise en fût suivie de la mise en canette (ou l'inverse) les jours suivants : la cuve reste occupée jusqu'au dernier jour */
function packTail(p, days, end) { for (;;) { const nx = days.find(x => x > end && diffD(x, end) <= 3 && (p.jours[x].codes || []).some(k => PACK.includes(k))); if (!nx || (p.jours[nx].codes || []).includes('B')) return end; const between = days.some(x => x > end && x < nx && (p.jours[x].codes || []).includes('B')); if (between) return end; end = nx; } }
/* mémo des cycles le temps d'un affichage : le planning, les lots et l'accueil redemandent les mêmes cycles des dizaines de fois.
   Actif seulement pendant render() (rien ne modifie le planning pendant qu'on dessine), vidé à chaque affichage. */
let CYM = null;
function cycles(p) {
  if (CYM && p && typeof p === 'object') { let v = CYM.get(p); if (!v) { v = cyclesCalc(p); CYM.set(p, v); } return v; }
  return cyclesCalc(p);
}
function cyclesCalc(p) {
  const days = Object.keys(p?.jours || {}).filter(isIsoD).sort(); const out = [];
  for (let i = 0; i < days.length; i++) {
    const d = days[i]; if (!(p.jours[d].codes || []).includes('B')) continue;
    if (out.length && d <= out[out.length - 1].end) { const c = out[out.length - 1]; if (diffD(d, c.lastB) <= 3) { if (diffD(d, c.lastB) > 0) { c.nb++; c.lastB = d; } continue; } }
    const c = { start: d, lastB: d, nb: 1, end: null }; out.push(c);
    let j = i + 1; while (j < days.length && diffD(days[j], c.lastB) <= 3 && (p.jours[days[j]].codes || []).includes('B')) { c.nb++; c.lastB = days[j]; j++; }
    let pk = days.find(x => x > c.lastB && (p.jours[x].codes || []).some(k => PACK.includes(k)) && diffD(x, c.lastB) >= 5);
    const rr = S.rec[p.recettes?.[c.start]]; if (rr) { const exp = addD(c.start, durEff(rr).cond); const near = days.filter(x => x > c.lastB && Math.abs(diffD(x, exp)) <= 5 && (p.jours[x].codes || []).some(k => PACK.includes(k))).sort((a, b) => Math.abs(diffD(a, exp)) - Math.abs(diffD(b, exp)))[0]; if (near) pk = near; }
    c.end = pk && diffD(pk, c.start) <= 70 ? pk : addD(c.lastB, 21);
    if (!(pk && diffD(pk, c.start) <= 70)) { const nb = days.find(x => x > c.lastB && (p.jours[x].codes || []).includes('B')); const lc = days.filter(x => x > c.lastB && (!nb || x < nb) && diffD(x, c.start) <= 70 && (p.jours[x].codes || []).length).pop(); if (lc && addD(lc, 7) > c.end) c.end = nb && addD(lc, 7) >= nb ? addD(nb, -1) : addD(lc, 7); }
    if (pk && c.end === pk) c.end = packTail(p, days, pk);
    let best = '', bd = 99; for (const x of days) { const nt = p.jours[x].note; if (!nt || x < addD(c.start, -3) || x > c.end) continue; const dist = Math.abs(diffD(x, c.start)); if (dist < bd && !/^\d+°?$|^(p|ca|b|c|f|k|cc|dh\d?|sc|purge|azote)$/i.test(nt.trim())) { best = nt; bd = dist; } }
    c.label = best; c.rec = p.recettes?.[c.start] || autoRec(best);
    c.lot = linkedLot(p, c.start);
    if (c.lot) { const l = S.lots[c.lot]; c.note = best; c.label = l.recette || l.lot || best; c.rec = p.recettes?.[c.start] || recIdByName(l.recette) || c.rec; c.lotName = l.lot; }
  }
  return out;
}
function autoRec(label) {
  if (!label) return ''; const lw = normN(label).split(' ').filter(w => w.length > 2); let best = '', bs = 0;
  for (const [rid, r] of Object.entries(S.rec)) { const rw = normN(r.nom).split(' ').filter(w => w.length > 2); const s = rw.filter(w => lw.includes(w)).length / Math.max(1, rw.length); if (s > bs) { bs = s; best = rid; } }
  return bs >= .5 ? best : '';
}
