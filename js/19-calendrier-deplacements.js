/* Production IBC · 19-calendrier-deplacements.js — Calendrier type, chevauchements, glisser-déposer, IBU/couleur, dilution */
'use strict';
/* ====================================================================== calendrier type, chevauchements, déplacement, IBU / EBC, dilution */
/* --- 1. calendrier type de la recette (jours comptés depuis le 1er brassage, J+0) */
const DUREES = [['dh1', 'Dry-hop 1', 'J+'], ['dh2', 'Dry-hop 2', 'J+'], ['purge', 'Purge levure', 'J+'], ['cc', 'Cold crash', 'J+'], ['cond', 'Conditionnement', 'J+']];
function vCalendrierType(id) {
  const k = ['rec', id], r = S.rec[id], d = r.duree || {}, au = durAuto(r), fmt = d.fmt || au.fmt || 'F';
  const tl = calTimeline(r, TODAY, 1).filter(x => x.code !== 'B');
  return `<section class="card z-brw"><h3>Calendrier type <small>placé automatiquement dans le planning à chaque brassin</small></h3>
    <div class="fields">${DUREES.map(([c, label, unit]) => fld(k, 'duree.' + c, label, unit, 'n', '', true).replace('value=""', au[c] != null ? `value="" placeholder="auto ${au[c]}"` : 'value=""')).join('')}
      <div class="fld" style="grid-column:span 2;min-width:0"><span class="l">Conditionnement en</span><div class="seg" role="group" aria-label="Conditionnement">${[['F', 'Fûts'], ['C', 'Canettes'], ['FC', 'Les deux']].map(([v, t]) => `<button data-act="dur-fmt" data-id="${esc(id)}" data-v="${v}" aria-pressed="${fmt === v}" style="font-family:var(--f-body);font-size:14px">${t}</button>`).join('')}</div></div></div>
    <div class="note">${tl.length ? (DUREES.some(([c]) => num(d[c]) === null) ? `Cases vides = valeurs auto (${au.src}), modifiables. ` : '') + 'Exemple pour un brassin aujourd’hui : ' + tl.map(x => `${x.code === 'purge' ? 'purge' : x.code} le ${fmtD(x.d).slice(0, 5)}`).join(' · ') + '. Cuve occupée jusqu’au conditionnement.' : 'Renseigne au moins le jour de conditionnement pour que le planning place la fin du cycle et détecte les chevauchements.'}</div></section>`;
}

/* durées auto : jours de dry-hop de la recette + médiane des brassins passés de cette recette dans le planning */
const median = a => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y); return b[Math.floor((b.length - 1) / 2)]; };
function durHist() {
  if (durMemo) return durMemo; const by = {}; durMemo = by; /* garde : cycles() peut redemander les durées pendant le calcul */
  for (const [, p] of cuvesSorted()) { const js = p.jours || {}, days = Object.keys(js).sort();
    for (const c of cycles(p)) { if (!c.rec) continue; const h = by[c.rec] = by[c.rec] || { dh: [], purge: [], cc: [], cond: [], F: 0, C: 0, n: 0 }; h.n++;
      const inC = days.filter(d => d > c.lastB && d <= c.end), first = k => inC.find(d => (js[d].codes || []).includes(k));
      const dhs = inC.filter(d => (js[d].codes || []).includes('DH')).map(d => diffD(d, c.start)); h.dh.push(dhs);
      const pu = first('purge'), cc = first('CC'), pk = inC.find(d => (js[d].codes || []).some(k => PACK.includes(k)));
      if (pu) h.purge.push(diffD(pu, c.start)); if (cc) h.cc.push(diffD(cc, c.start));
      if (pk) { h.cond.push(diffD(pk, c.start)); const cs = js[pk].codes || []; if (cs.some(k => k === 'F' || k === 'p')) h.F++; if (cs.some(k => k === 'C' || k === 'ca')) h.C++; } } }
  return durMemo = by;
}
function durAuto(r) {
  const rid = r ? (Object.entries(S.rec).find(([, x]) => x === r) || [])[0] : null, h = rid ? durHist()[rid] : null, o = {};
  const js = [...new Set((r?.dh || []).filter(x => x.n && num(x.j) !== null).map(x => num(x.j)))].sort((a, b) => a - b);
  if (js.length) { o.dh1 = js[0]; if (js.length > 1) o.dh2 = js[js.length - 1]; }
  else if (h) { const a = median(h.dh.filter(x => x.length).map(x => x[0])), b = median(h.dh.filter(x => x.length > 1).map(x => x[x.length - 1])); if (a !== null) o.dh1 = a; if (b !== null) o.dh2 = b; }
  if (h) { for (const k of ['purge', 'cc', 'cond']) { const m = median(h[k]); if (m !== null) o[k] = m; } if (h.F || h.C) o.fmt = h.F && h.C ? (h.F > 2 * h.C ? 'F' : h.C > 2 * h.F ? 'C' : 'FC') : h.F ? 'F' : 'C'; }
  const lastDH = o.dh2 ?? o.dh1;
  if (o.cc == null) o.cc = lastDH != null ? lastDH + 3 : 10;
  if (o.cond == null) o.cond = o.cc + 4;
  if (o.cond <= o.cc) o.cond = o.cc + 1;
  o.src = h ? `${h.n} brassin${h.n > 1 ? 's' : ''} passé${h.n > 1 ? 's' : ''}` : js.length ? 'dry-hops de la recette' : 'valeurs par défaut';
  return o;
}
function durEff(r) { const d = r?.duree || {}, a = durAuto(r), o = {}; for (const k of ['dh1', 'dh2', 'purge', 'cc', 'cond']) o[k] = num(d[k]) !== null ? num(d[k]) : a[k] ?? null; o.fmt = d.fmt || a.fmt || 'F'; return o; }
function calTimeline(r, start, nb) {
  const out = []; for (let i = 0; i < nb; i++) out.push({ d: addD(start, i), code: 'B' });
  const d = durEff(r), j = k => num(d[k]);
  if (j('dh1') !== null) out.push({ d: addD(start, j('dh1')), code: 'DH' });
  if (j('dh2') !== null) out.push({ d: addD(start, j('dh2')), code: 'DH' });
  if (j('purge') !== null) out.push({ d: addD(start, j('purge')), code: 'purge' });
  if (j('cc') !== null) out.push({ d: addD(start, j('cc')), code: 'CC' });
  if (j('cond') !== null) for (const c of (d.fmt || 'F') === 'FC' ? ['F', 'C'] : [(d.fmt || 'F')]) out.push({ d: addD(start, j('cond')), code: c });
  return out.sort((a, b) => a.d.localeCompare(b.d));
}
const cycleLen = (r, nb) => { const c = num(durEff(r).cond); return c !== null ? Math.max(c, nb - 1) : nb - 1 + 21; };
/* place un brassin complet dans une cuve ; renvoie l'état précédent pour Annuler */
function planCycle(cuve, start, recId, nb) {
  const p = S.plan[cuve]; if (!p) return null; const before = clone({ jours: p.jours || {}, recettes: p.recettes || {}, lots: p.lots || {} });
  p.jours = p.jours || {}; const r = S.rec[recId];
  for (const x of calTimeline(r, start, nb)) { const e = p.jours[x.d] || { codes: [], note: '' }; if (!e.codes.includes(x.code)) e.codes.push(x.code); p.jours[x.d] = e; }
  if (r && !p.jours[start].note) p.jours[start].note = r.nom || '';
  p.recettes = p.recettes || {}; if (recId) p.recettes[start] = recId;
  queue('plan', cuve); return before;
}
function restorePlan(cuve, before) { const p = S.plan[cuve]; if (!p || !before) return; p.jours = before.jours; p.recettes = before.recettes; if (before.lots) p.lots = before.lots; queue('plan', cuve); render(); }

/* --- 2. chevauchements : cycles bruts (sans fusion) et conflits */
function rawCycles(p) {
  const days = Object.keys(p?.jours || {}).filter(isIsoD).sort(), out = [];
  for (let i = 0; i < days.length; i++) {
    const d = days[i]; if (!(p.jours[d].codes || []).includes('B')) continue;
    const last = out[out.length - 1]; if (last && diffD(d, last.lastB) <= 3 && diffD(d, last.lastB) > 0) { last.lastB = d; last.nb++; continue; }
    out.push({ start: d, lastB: d, nb: 1 });
  }
  for (const c of out) {
    const rid = p.recettes?.[c.start], rc = S.rec[rid], cond = rc ? num(durEff(rc).cond) : null;
    const pks = days.filter(x => x > addD(c.lastB, 4) && diffD(x, c.start) <= 70 && (p.jours[x].codes || []).some(k => PACK.includes(k)));
    let pk = pks[0];
    if (cond !== null) { const exp = addD(c.start, cond); pk = pks.filter(x => Math.abs(diffD(x, exp)) <= 5).sort((a, b) => Math.abs(diffD(a, exp)) - Math.abs(diffD(b, exp)))[0]; c.end = pk || exp; }
    else c.end = pk || addD(c.lastB, 21);
    if (pk) c.end = packTail(p, days, c.end);
    c.estimated = !pk; c.rec = rid || '';
  }
  return out;
}
function clashes(cuve, extra) {
  const p = S.plan[cuve]; if (!p) return []; const cs = rawCycles(p); if (extra) cs.push(extra); cs.sort((a, b) => a.start.localeCompare(b.start));
  const out = []; for (let i = 1; i < cs.length; i++) for (let k = 0; k < i; k++) if (cs[i].start <= cs[k].end && cs[i].start !== cs[k].start) out.push({ a: cs[k], b: cs[i], from: cs[i].start, to: cs[k].end < cs[i].end ? cs[k].end : cs[i].end });
  return out;
}
function allClashes(fromD) {
  const out = []; for (const [id] of cuvesSorted()) for (const c of clashes(id)) if (c.to >= fromD) out.push({ cuve: id, ...c }); return out;
}
function abWarn() {
  const a = S.addBrew; if (!a) return ''; const r = S.rec[a.r], end = addD(a.d, cycleLen(r, a.nb));
  const deja = a.mode === 'lot' && a.lot ? cyclesOfLot(a.lot) : [];
  const avDeja = deja.length ? `<div class="warnbox">${esc(S.lots[a.lot]?.lot || a.lot)} est déjà au planning dans ${deja.map(x => esc(x.cuve) + ' le ' + fmtD(x.c.start).slice(0, 5)).join(', ')}. Il sera rattaché ici ; l’ancien brassin reste au planning sans lot (pour déplacer tout le cycle, utilise plutôt « Déplacer un brassin »).</div>` : '';
  const cl = a.c && a.d ? clashes(a.c, { start: a.d, lastB: addD(a.d, a.nb - 1), nb: a.nb, end }) .filter(x => x.a.start === a.d || x.b.start === a.d) : [];
  const tl = r ? calTimeline(r, a.d, a.nb).filter(x => x.code !== 'B') : [];
  return avDeja + (cl.length ? `<div class="warnbox">⚠ ${esc(a.c)} est déjà occupée du ${fmtD(cl[0].from)} au ${fmtD(cl[0].to)} (brassin du ${fmtD((cl[0].a.start === a.d ? cl[0].b : cl[0].a).start)}). Choisis une autre cuve ou une autre date.</div>` : '')
    + `<div class="note">${!a.r ? 'Sans recette, seuls les jours « B » sont ajoutés.' : tl.length ? 'Sera placé : ' + tl.map(x => `${x.code === 'purge' ? 'purge' : x.code} ${fmtD(x.d).slice(0, 5)}`).join(' · ') + ` · cuve occupée jusqu’au ${fmtD(end)}.` : 'Cette recette n’a pas de calendrier type : seuls les jours « B » sont ajoutés (Recettes › Calendrier type).'}</div>`;
}
function freeCuves(d, nb, recId) {
  const end = addD(d, cycleLen(S.rec[recId], nb));
  return cuvesSorted().filter(([id]) => !clashes(id, { start: d, lastB: addD(d, nb - 1), nb, end }).some(x => x.a.start === d || x.b.start === d)).map(([id]) => id);
}

/* --- 3. déplacer un brassin (glisser-déposer) */
function cycleAt(cuve, d) { const p = S.plan[cuve]; return p ? rawCycles(p).find(c => c.start <= d && d <= c.end) || null : null; }
function moveCycle(fromC, start, toC, toD) {
  const pf = S.plan[fromC], pt = S.plan[toC]; if (!pf || !pt) return;
  const c = rawCycles(pf).find(x => x.start === start); if (!c) return;
  const delta = diffD(toD, start); if (!delta && fromC === toC) return;
  const bf = clone({ jours: pf.jours || {}, recettes: pf.recettes || {}, lots: pf.lots || {} }), bt = fromC === toC ? null : clone({ jours: pt.jours || {}, recettes: pt.recettes || {}, lots: pt.lots || {} });
  /* jours partagés avec un autre cycle (chevauchement) : on ne déplace que les étapes de ce brassin */
  const others = rawCycles(pf).filter(x => x.start !== c.start), r = S.rec[pf.recettes?.[c.start]];
  const own = r ? calTimeline(r, c.start, c.nb).reduce((m, x) => ((m[x.d] = m[x.d] || []).push(x.code), m), {}) : null;
  const moved = {}; for (const [d, e] of Object.entries(pf.jours || {})) {
    if (d < c.start || d > c.end) continue;
    const shared = others.some(o => d >= o.start && d <= o.end);
    if (!shared) { moved[addD(d, delta)] = e; delete pf.jours[d]; continue; }
    const mine = (e.codes || []).filter(k => own ? (own[d] || []).includes(k) : k === 'B' && d <= c.lastB); if (!mine.length) continue;
    moved[addD(d, delta)] = { codes: mine, note: d === c.start ? e.note || '' : '' };
    const rest = (e.codes || []).filter(k => !mine.includes(k)); if (rest.length) pf.jours[d] = { codes: rest, note: d === c.start ? '' : e.note || '' }; else delete pf.jours[d];
  }
  const rid = pf.recettes?.[c.start]; if (rid) delete pf.recettes[c.start];
  const lk = pf.lots?.[c.start]; if (lk) delete pf.lots[c.start];
  pt.jours = pt.jours || {};
  for (const [d, e] of Object.entries(moved)) { const t = pt.jours[d]; pt.jours[d] = t ? { codes: [...new Set([...(t.codes || []), ...(e.codes || [])])], note: t.note || e.note || '' } : e; }
  if (rid) { pt.recettes = pt.recettes || {}; pt.recettes[toD] = rid; }
  if (lk) { pt.lots = pt.lots || {}; pt.lots[toD] = lk; const l = S.lots[lk]; if (l && !['Terminé', 'Annulé'].includes(l.statut)) { l.cuve = toC; if (l.statut === 'Planifié' || l.date > TODAY) l.date = addD(l.date, delta); queue('lot', lk); } }
  /* lot rattaché : suit sa cuve */
  if (!lk) for (const [lid, l] of Object.entries(S.lots)) if (l.cuve === fromC && l.date && Math.abs(diffD(l.date, start)) <= 3 && !['Terminé', 'Annulé'].includes(l.statut)) { if (l.cuve !== toC || delta) { l.cuve = toC; if (l.statut === 'Planifié' || l.date > TODAY) l.date = addD(l.date, delta); queue('lot', lid); } }
  queue('plan', fromC); if (bt) queue('plan', toC); render();
  const cl = clashes(toC).filter(x => x.a.start === toD || x.b.start === toD);
  toast(`Brassin déplacé : ${fromC} ${fmtD(start).slice(0, 5)} → ${toC} ${fmtD(toD).slice(0, 5)}${cl.length ? ' · ⚠ chevauchement' : ''}`, () => { pf.jours = bf.jours; pf.recettes = bf.recettes; pf.lots = bf.lots; queue('plan', fromC); if (bt) { pt.jours = bt.jours; pt.recettes = bt.recettes; pt.lots = bt.lots; queue('plan', toC); } render(); });
}
function moveAction(fromC, fromD, code, toC, toD) {
  if (!code || code === 'B' || (fromC === toC && fromD === toD)) return;
  const fp = S.plan[fromC], tp = S.plan[toC], fe = fp?.jours?.[fromD], te = tp?.jours?.[toD];
  if (!fp || !tp || !fe?.codes?.includes(code)) return;
  if (te?.codes?.includes(code)) { toast(`${codeTxt(code)} existe déjà sur ${toC} le ${fmtD(toD).slice(0, 5)}`); return; }
  const before = { fj: clone(fp.jours), tj: fromC === toC ? null : clone(tp.jours), oldId: tid(fromC, fromD, code), newId: tid(toC, toD, code), oldTask: null };
  fe.codes = fe.codes.filter(k => k !== code);
  if (!fe.codes.length && !fe.note) delete fp.jours[fromD];
  tp.jours[toD] = { ...(te || {}), codes: [...(te?.codes || []), code] };
  const oldTask = S.taches[before.oldId];
  if (oldTask) { before.oldTask = clone(oldTask); S.taches[before.newId] = { ...oldTask, t: 'p', cuve: toC, d: toD }; delete S.taches[before.oldId]; }
  queue('plan', fromC); if (toC !== fromC) queue('plan', toC);
  if (oldTask) { delDoc('tache', before.oldId); queue('tache', before.newId); }
  render();
  toast(`${codeTxt(code)} déplacé : ${fromC} ${fmtD(fromD).slice(0, 5)} → ${toC} ${fmtD(toD).slice(0, 5)}`, () => {
    fp.jours = before.fj; if (toC !== fromC) tp.jours = before.tj; else fp.jours = before.fj;
    queue('plan', fromC); if (toC !== fromC) queue('plan', toC);
    if (before.oldTask) { S.taches[before.oldId] = before.oldTask; queue('tache', before.oldId); }
    if (before.newId !== before.oldId) { delete S.taches[before.newId]; delDoc('tache', before.newId); }
    render();
  });
  todoRedoFn = () => moveAction(fromC, fromD, code, toC, toD);
}
function movePlanTank(fromId, toId) {
  if (!fromId || !toId || fromId === toId) return;
  const c = ensureCat(), all = cuveConfigs().sort((a, b) => (a.ordre ?? 99) - (b.ordre ?? 99)), from = all.findIndex(x => x.id === fromId), to = all.findIndex(x => x.id === toId);
  if (from < 0 || to < 0) return;
  const [moved] = all.splice(from, 1); all.splice(to, 0, moved);
  all.forEach((x, i) => { const row = c.cuves.find(y => y?.id === x.id); if (row) row.ordre = i; });
  queue('cat'); render(); toast(`${fromId} déplacé dans le plan`);
}
let planTankDrag = null;
let svgTankDrag = null;
const svgPlanPoint = (svg, e) => { const r = svg.getBoundingClientRect(); return { x: Math.max(.6, Math.min(14.4, (e.clientX - r.left) / r.width * 15)), y: Math.max(.6, Math.min(14.4, (e.clientY - r.top) / r.height * 15)) }; };
app.addEventListener('pointerdown', e => {
  if (S.view !== 'planning' || !S.planEdit || !canPlanEdit()) return;
  const tank = e.target.closest('.bp-svg-tank.plan-draggable'), svg = tank?.closest('svg'); if (!tank || !svg) return;
  e.preventDefault(); svgTankDrag = { id: tank.dataset.bpId, svg, tank, x: e.clientX, y: e.clientY, pointerId: e.pointerId, on: false }; try { tank.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
});
app.addEventListener('pointermove', e => { if (!svgTankDrag || e.pointerId !== svgTankDrag.pointerId) return; if (!svgTankDrag.on && Math.hypot(e.clientX - svgTankDrag.x, e.clientY - svgTankDrag.y) > 5) { svgTankDrag.on = true; document.body.classList.add('dragging'); } if (!svgTankDrag.on) return; const p = svgPlanPoint(svgTankDrag.svg, e); svgTankDrag.tank.setAttribute('transform', `translate(${p.x} ${p.y})`); });
const endSvgTankDrag = e => { if (!svgTankDrag || (e && e.pointerId !== svgTankDrag.pointerId)) return; const d0 = svgTankDrag; svgTankDrag = null; document.body.classList.remove('dragging'); if (!d0.on || !e) return; S.noClick = Date.now(); const p = svgPlanPoint(d0.svg, e), c = ensureCuveConfig(d0.id); c.layoutX = Math.round(p.x * 100) / 100; c.layoutY = Math.round(p.y * 100) / 100; queue('cat'); render(); toast(`${d0.id} repositionné sur le plan`); };
app.addEventListener('pointerup', endSvgTankDrag); app.addEventListener('pointercancel', () => endSvgTankDrag(null));
app.addEventListener('pointerdown', e => {
  if (S.view !== 'planning' || !S.planEdit || !canPlanEdit()) return;
  const tank = e.target.closest('.bp-tank.plan-draggable'); if (!tank || e.target.closest('button')) return;
  e.preventDefault(); planTankDrag = { id: tank.dataset.bpId, x: e.clientX, y: e.clientY, on: false, pointerId: e.pointerId };
  try { tank.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
});
app.addEventListener('pointermove', e => {
  if (!planTankDrag || e.pointerId !== planTankDrag.pointerId) return;
  if (!planTankDrag.on && Math.hypot(e.clientX - planTankDrag.x, e.clientY - planTankDrag.y) > 6) { planTankDrag.on = true; document.body.classList.add('dragging'); }
  if (!planTankDrag.on) return;
  const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.bp-tank.plan-draggable');
  app.querySelectorAll('.bp-drop').forEach(n => n.classList.remove('bp-drop')); if (target) target.classList.add('bp-drop');
});
const endPlanTankDrag = e => {
  if (!planTankDrag || (e && e.pointerId !== planTankDrag.pointerId)) return;
  const d0 = planTankDrag; planTankDrag = null; document.body.classList.remove('dragging'); app.querySelectorAll('.bp-drop').forEach(n => n.classList.remove('bp-drop'));
  if (!d0.on || !e) return; const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.bp-tank.plan-draggable'); if (target) movePlanTank(d0.id, target.dataset.bpId);
};
app.addEventListener('pointerup', endPlanTankDrag); app.addEventListener('pointercancel', () => endPlanTankDrag(null));
let drag = null;
app.addEventListener('pointerdown', e => {
  if (S.view !== 'planning' || !S.moveMode) return;
  const xc = e.target.closest('.xc.action-movable');
  if (xc) { const td = xc.closest('td.d'); if (!td) return; e.preventDefault(); drag = { kind: 'action', c: td.dataset.c, start: td.dataset.d, code: xc.dataset.code, x: e.clientX, y: e.clientY, on: false, id: e.pointerId }; try { xc.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } return; }
  const td = e.target.closest('td.d.mv'); if (!td) return;
  e.preventDefault(); drag = { kind: 'cycle', c: td.dataset.c, start: td.dataset.s, x: e.clientX, y: e.clientY, on: false, id: e.pointerId }; try { td.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
});
app.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) { drag.on = true; document.body.classList.add('dragging'); }
  if (!drag.on) return;
  const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('td.d');
  app.querySelectorAll('td.drop').forEach(n => n.classList.remove('drop')); if (t) t.classList.add('drop');
  let g = $('#dragghost'); if (!g) { g = document.createElement('div'); g.id = 'dragghost'; g.className = 'dragghost'; document.body.appendChild(g); }
  g.style.left = e.clientX + 12 + 'px'; g.style.top = e.clientY + 12 + 'px';
  g.textContent = t ? `${drag.kind === 'action' ? codeTxt(drag.code) + ' · ' : ''}${t.dataset.c} · ${fmtD(t.dataset.d).slice(0, 5)}` : 'Hors planning';
});
const endDrag = e => {
  if (!drag || (e && e.pointerId !== drag.id)) return; const d0 = drag; drag = null; document.body.classList.remove('dragging'); $('#dragghost')?.remove();
  app.querySelectorAll('td.drop').forEach(n => n.classList.remove('drop'));
  if (!d0.on || !e) return; S.noClick = Date.now();
  const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('td.d'); if (t) d0.kind === 'action' ? moveAction(d0.c, d0.start, d0.code, t.dataset.c, t.dataset.d) : moveCycle(d0.c, d0.start, t.dataset.c, t.dataset.d);
};
app.addEventListener('pointerup', endDrag); app.addEventListener('pointercancel', () => endDrag(null));

/* --- déplacement direct des tâches dans la vue To-do */
function moveTodoTask(id, targetDate) {
  const days = Array.from({ length: 7 }, (_, i) => addD(S.tStart, i));
  const task = tachesDe(days[0], days[6]).find(x => x.id === id);
  if (!task || !targetDate || task.d === targetDate) return;
  const before = { plan: null, oldTask: null, newTask: null, oldId: id, newId: id };

  if (!task.auto) {
    const o = S.taches[id]; if (!o) return;
    before.oldTask = clone(o);
    o.d = targetDate;
    queue('tache', id);
  } else {
    const p = S.plan[task.cuve], from = p?.jours?.[task.d], to = p?.jours?.[targetDate];
    if (!p || !from || !from.codes?.includes(task.code)) return;
    if (to?.codes?.includes(task.code)) { toast('Cette étape existe déjà ce jour-là'); return; }
    before.plan = { jours: clone(p.jours), recettes: clone(p.recettes || {}), lots: clone(p.lots || {}) };
    from.codes = from.codes.filter(k => k !== task.code);
    p.jours[targetDate] = { ...(to || {}), codes: [...(to?.codes || []), task.code] };
    if (!p.jours[targetDate].codes.length) delete p.jours[targetDate];
    if (task.code === 'B') {
      p.recettes = p.recettes || {};
      if (p.recettes[task.d] !== undefined) { p.recettes[targetDate] = p.recettes[task.d]; delete p.recettes[task.d]; }
      p.lots = p.lots || {};
      if (p.lots[task.d] !== undefined) { p.lots[targetDate] = p.lots[task.d]; delete p.lots[task.d]; }
    }
    const old = S.taches[id];
    const newId = tid(task.cuve, targetDate, task.code);
    before.newId = newId;
    if (old) { before.oldTask = clone(old); S.taches[newId] = { ...old, d: targetDate }; before.newTask = clone(S.taches[newId]); delete S.taches[id]; }
    queue('plan', task.cuve);
    if (old) { delDoc('tache', id); queue('tache', newId); }
  }
  render();
  toast(`Tâche déplacée au ${fmtD(targetDate).slice(0, 5)}`, () => {
    if (!task.auto) { const o = S.taches[id]; if (o) { o.d = task.d; queue('tache', id); } }
    else {
      const p = S.plan[task.cuve]; if (p && before.plan) { p.jours = before.plan.jours; p.recettes = before.plan.recettes; p.lots = before.plan.lots; queue('plan', task.cuve); }
      if (before.oldTask) { S.taches[id] = before.oldTask; queue('tache', id); }
      if (before.newId !== id) { delete S.taches[before.newId]; delDoc('tache', before.newId); }
    }
    render();
  });
  todoRedoFn = () => moveTodoTask(id, targetDate);
}

let todoDrag = null;
app.addEventListener('pointerdown', e => {
  if (S.view !== 'todo') return;
  if (e.target.closest('button,input,select,textarea')) return;
  const row = e.target.closest('.trow.todo-draggable'); if (!row) return;
  e.preventDefault();
  todoDrag = { id: row.dataset.todoTask, source: row.dataset.todoSource, x: e.clientX, y: e.clientY, on: false, pointerId: e.pointerId };
  try { row.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
});
app.addEventListener('pointermove', e => {
  if (!todoDrag || e.pointerId !== todoDrag.pointerId) return;
  if (!todoDrag.on && Math.hypot(e.clientX - todoDrag.x, e.clientY - todoDrag.y) > 6) { todoDrag.on = true; document.body.classList.add('dragging'); }
  if (!todoDrag.on) return;
  const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-todo-day]');
  app.querySelectorAll('.todo-drop').forEach(n => n.classList.remove('todo-drop')); if (target) target.classList.add('todo-drop');
  let g = $('#dragghost'); if (!g) { g = document.createElement('div'); g.id = 'dragghost'; g.className = 'dragghost'; document.body.appendChild(g); }
  g.style.left = e.clientX + 12 + 'px'; g.style.top = e.clientY + 12 + 'px';
  g.textContent = target ? `Tâche · ${fmtD(target.dataset.todoDay).slice(0, 5)}` : 'Hors planning';
});
const endTodoDrag = e => {
  if (!todoDrag || (e && e.pointerId !== todoDrag.pointerId)) return;
  const d0 = todoDrag; todoDrag = null; document.body.classList.remove('dragging'); $('#dragghost')?.remove();
  app.querySelectorAll('.todo-drop').forEach(n => n.classList.remove('todo-drop'));
  if (!d0.on || !e) return;
  S.noClick = Date.now();
  const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-todo-day]');
  if (target) moveTodoTask(d0.id, target.dataset.todoDay);
};
app.addEventListener('pointerup', endTodoDrag); app.addEventListener('pointercancel', () => endTodoDrag(null));

/* --- 6. postes de conditionnement : enfûteuse et encaneteuse, d'après les codes des cuves */
function packRows(days) {
  const rows = [['Enfûteuse', ['F', 'p'], 'Mise en fût'], ['Encaneteuse', ['C', 'ca'], 'Mise en canette'], ['Festival', ['Fest'], 'Une tâche = 10 h']];
  const ab = `<tr class="pack absr"><th class="cv" scope="row"><b>Absences</b><small>Équipe</small></th>${days.map(d => { const as = absentsOn(d); return `<td class="pk${parseD(d).getDay() % 6 === 0 ? ' we' : ''}${d === TODAY ? ' today' : ''}" title="${as.length ? esc('Absent : ' + as.map(a => a.nom).join(', ') + ' · ' + fmtD(d)) : ''}">${as.map(a => `<span class="pkc ab">${esc(tInit(a.nom))}</span>`).join('')}</td>`; }).join('')}</tr>`;
  return rows.map(([nm, codes, t]) => `<tr class="pack"><th class="cv" scope="row"><b>${nm}</b><small>${t}</small></th>${days.map(d => {
    const tanks = cuvesSorted().filter(([, p]) => (p.jours?.[d]?.codes || []).some(k => codes.includes(k))).map(([id]) => id);
    const dt = parseD(d), we = dt.getDay() % 6 === 0;
    return `<td class="pk${we ? ' we' : ''}${isFerie(d) ? ' fer' : ''}${d === TODAY ? ' today' : ''}${tanks.length > 1 ? ' busy' : ''}" title="${tanks.length ? esc(nm + ' · ' + fmtD(d) + ' : ' + tanks.join(', ')) : ''}">${tanks.map(c => `<span class="pkc">${esc(c)}</span>`).join('')}</td>`;
  }).join('')}</tr>`).join('') + ab;
}

/* --- 4. IBU (Tinseth) et couleur (Morey) */
const AA_TYP = [[/green ?bullet/, 12.5], [/east ?kent|ekg|golding/, 5.5], [/comet/, 10], [/willamette/, 5], [/first ?gold/, 7.5], [/spalter/, 4.5], [/bramling/, 6.5], [/elixir/, 5], [/citra/, 12.5], [/mosaic/, 12.25], [/simcoe/, 13], [/amarillo/, 9], [/cascade/, 6.5], [/centennial/, 10], [/chinook/, 13], [/columbus|ctz|tomahawk|zeus/, 15.5], [/magnum/, 13.5], [/hersbrucker/, 3], [/saaz/, 3.5], [/huell|melon/, 7], [/nelson/, 12], [/galaxy/, 14], [/strata/, 15], [/sabro/, 14], [/idaho ?7/, 13], [/el ?dorado/, 15], [/talus/, 9], [/motueka/, 7], [/nectaron/, 11], [/riwaka/, 5.5], [/hallertau blanc/, 10], [/mandarina/, 8], [/cashmere/, 8], [/azacca/, 15], [/ekuanot/, 14], [/loral/, 11], [/sultana/, 13.5], [/hbc/, 15], [/goldings|ekg/, 5.5], [/perle/, 7], [/tettnang/, 4.5], [/mittelfr/, 4.5], [/saphir/, 3.5], [/polaris/, 20], [/herkules/, 15], [/warrior/, 16], [/summit/, 17], [/bravo/, 15.5], [/nugget/, 13], [/vic secret/, 16], [/enigma/, 15], [/ella/, 15], [/topaz/, 16], [/waimea/, 17], [/wai-iti|waiiti/, 3], [/barbe rouge/, 8], [/aramis/, 7], [/triskel/, 8], [/mistral/, 7], [/fuggle/, 4.5]];
const EBC_TYP = [[/chocolat|chocolate/, 900], [/roast|tor+efi|torr/, 1100], [/black|noir|carafa/, 1300], [/special ?b/, 300], [/brown/, 150], [/caramunich|cara ?munich/, 120], [/crystal ?(\d+)/, null], [/cara ?(\d+)/, null], [/carared|cara red/, 50], [/caraaroma|cara aroma/, 400], [/carapils|carafoam|dextrin/, 4], [/caramel|crystal|cara/, 60], [/melano/, 60], [/biscuit|amber|ambr/, 55], [/honey|miel/, 50], [/munich ?2|munich dark|munich fonc/, 25], [/munich/, 15], [/vienna|vienne/, 8], [/maris|pale ale|pale|golden promise/, 6], [/pils|pilsen|pilsner|lager/, 3.5], [/chit/, 3], [/rye|seigle/, 7], [/acid/, 4], [/wheat|bl[eé]|weizen|froment/, 4], [/oat|avoine|flocon/, 2], [/epeautre|spelt/, 4], [/smoked|fum/, 6], [/sucre|dextrose|candi|glucose/, 0], [/ma[iï]s|corn|riz|rice/, 1]];
function hopAA(n) {
  const c = num(catItem('houblons', n)?.aa); if (c !== null) return c;
  const k = normN(n), h = AA_TYP.find(([re]) => re.test(k)); if (!h) return null;
  return /cryo|hyper|dyna|lupu|incognito|t45/.test(k) ? h[1] * 2 : h[1];
}
function maltEBC(n) {
  const c = num(catItem('grains', n)?.ebc); if (c !== null) return c;
  const k = normN(n);
  for (const [re, v] of EBC_TYP) { const m = k.match(re); if (!m) continue; if (v === null) { const x = +m[1]; return x ? (x >= 150 ? x : x * 1.97 * 1.3) : 60; } return v; }
  return null;
}
function ibuEbc(boil, grains, volL, og, wp, hsMin) {
  if (!num(volL)) return { ibu: null, ebc: null, missAA: 0, missEBC: 0 };
  const g = num(og) ?? 1.050, big = 1.65 * Math.pow(0.000125, g - 1);
  let ibu = 0, missAA = 0; for (const x of boil || []) { if (!x.n || !num(x.q)) continue; const aa = hopAA(x.n); if (aa === null) { missAA++; continue; } const t = num(x.t) ?? 60; ibu += big * ((1 - Math.exp(-0.04 * t)) / 4.15) * (aa / 100) * x.q * 1e6 / volL; }
  /* whirlpool / hop-stand : utilisation divisée par 2 tous les 10 °C sous 100 °C (estimation) */
  const hs = num(hsMin) ?? 20; for (const x of wp || []) { if (!x.n || !num(x.q)) continue; const aa = hopAA(x.n); if (aa === null) { missAA++; continue; } const T = num(x.t) ?? 95, f = Math.min(1, Math.pow(2, (T - 100) / 10)); ibu += f * big * ((1 - Math.exp(-0.04 * hs)) / 4.15) * (aa / 100) * x.q * 1e6 / volL; }
  let mcu = 0, missEBC = 0, any = false; for (const x of grains || []) { if (!x.n || !num(x.q)) continue; const e = maltEBC(x.n); if (e === null) { missEBC++; continue; } any = true; const lov = (e * 0.508 + 0.76) / 1.3546; mcu += x.q * 2.20462 * lov / (volL / 3.78541); }
  return { ibu: [...(boil || []), ...(wp || [])].some(x => x.n && num(x.q)) ? ibu : null, ebc: any ? 1.4922 * Math.pow(mcu, 0.6859) * 1.97 : null, missAA, missEBC };
}
function ebcHex(ebc) {
  const st = [[0, '#F8F4B4'], [6, '#F6E36B'], [10, '#EBC243'], [16, '#D9952B'], [25, '#B8661B'], [40, '#8A3D12'], [60, '#5C2108'], [90, '#36140A'], [200, '#1A0A05']];
  if (num(ebc) === null) return 'transparent'; for (let i = 1; i < st.length; i++) if (ebc <= st[i][0]) return st[i - 1][1]; return st[st.length - 1][1];
}

/* --- 5. dilution : eau à ajouter pour ramener la densité mesurée à la DI visée */
function dilution(vol, dMes, dVis) { if (!num(vol) || !num(dMes) || !num(dVis) || dMes <= dVis || dVis <= 1) return null; return vol * ((dMes - 1) / (dVis - 1) - 1); }
