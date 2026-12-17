/* Production IBC · 08-lot-reference.js — Le lot comme référence : liens lot ↔ planning ↔ tâches */
'use strict';
/* ====================================================================== le lot est la référence
   Chaque brassin du planning est rattaché à un lot : plan[cuve].lots[jour du 1er B] = id du lot.
   Nom, couleur et recette du cycle viennent du lot ; les tâches To-do, la fiche et le planning se répondent. */
const recIdByName = nm => { if (!nm) return ''; const n = normN(nm); const hit = Object.entries(S.rec).find(([, r]) => normN(r.nom) === n); return hit ? hit[0] : autoRec(nm); };
const linkedLot = (p, start) => { const id = p?.lots?.[start]; return id && S.lots[id] ? id : ''; };
const lotOfCycle = (cuve, c) => !c ? null : (c.lot || linkedLot(S.plan[cuve], c.start) || lotFor(cuve, c));
const lotLabel = l => !l ? '' : (l.recette && normN(l.recette) !== normN(l.lot) ? `${l.recette} · ${l.lot}` : (l.lot || l.recette || ''));
function linkLot(cuve, start, lotId) {
  const p = S.plan[cuve]; if (!p) return; p.lots = p.lots || {};
  for (const [cid, q] of Object.entries(S.plan)) for (const [k, v] of Object.entries(q.lots || {})) if (lotId && v === lotId && !(cid === cuve && k === start)) { delete q.lots[k]; if (cid !== cuve) queue('plan', cid); }
  if (lotId) p.lots[start] = lotId; else delete p.lots[start];
  queue('plan', cuve);
}
function cyclesOfLot(lotId) { const out = []; for (const [cid, p] of cuvesSorted()) for (const c of cycles(p)) if (c.lot === lotId) out.push({ cuve: cid, c }); return out; }
/* rattachement automatique des brassins déjà au planning : même cuve et date du lot dans le cycle, ou même recette à ±3 jours */
function guessLot(cuve, c, taken) {
  const ok = ([id, l]) => !taken.has(id) && l.date;
  const ls = Object.entries(S.lots).filter(ok);
  let hit = ls.filter(([, l]) => l.cuve === cuve && l.date >= addD(c.start, -3) && l.date <= c.end).sort((a, b) => Math.abs(diffD(a[1].date, c.start)) - Math.abs(diffD(b[1].date, c.start)))[0];
  if (!hit) { const nm = normN(S.rec[c.rec]?.nom || c.label || ''); if (nm) hit = ls.find(([, l]) => !l.cuve && Math.abs(diffD(l.date, c.start)) <= 3 && normN(l.recette) === nm); }
  return hit ? hit[0] : '';
}
function autoLinkLots() {
  if (S.autoLinked || !S.got.lots || !S.got.plan || !S.got.rec || !Object.keys(S.lots).length || !Object.keys(S.plan).length) return; S.autoLinked = true;
  const taken = new Set(); for (const p of Object.values(S.plan)) for (const v of Object.values(p.lots || {})) if (S.lots[v]) taken.add(v);
  let n = 0;
  for (const [cid, p] of cuvesSorted()) for (const c of cycles(p)) {
    if (c.lot) continue; const id = guessLot(cid, c, taken); if (!id) continue;
    p.lots = p.lots || {}; p.lots[c.start] = id; taken.add(id); queue('plan', cid); n++;
  }
  if (n) toast(`${n} brassin${n > 1 ? 's' : ''} du planning rattaché${n > 1 ? 's à leur lot' : ' à son lot'} (vérifiable dans chaque case du planning)`);
}
function planDates(cuve, c) { const p = S.plan[cuve], out = []; for (const [d, e] of Object.entries(p?.jours || {}).sort()) if (d >= c.start && d <= c.end && (e.codes || []).length) out.push({ d, codes: e.codes }); return out; }
function vLotPlanning(id) {
  const l = S.lots[id], cs = cyclesOfLot(id);
  const allCodes = Object.keys(T_DUR);
  const defaultCuve = cs[0]?.cuve || l.cuve || '';
  const defaultDate = cs[0]?.start || l.date || TODAY;
  const addBar = defaultCuve ? `<div class="row" style="margin-top:8px;gap:8px;align-items:flex-end">
    ${cs.length > 1 ? `<label class="fld" style="min-width:110px"><span class="l">Cuve</span><span class="in"><select id="ladd-c">${cs.map(({ cuve }) => `<option value="${esc(cuve)}">${esc(cuve)}</option>`).join('')}</select></span></label>` : `<input type="hidden" id="ladd-c" value="${esc(defaultCuve)}">`}
    <label class="fld" style="min-width:120px"><span class="l">Étape</span><span class="in"><select id="ladd-k">${allCodes.map(k => `<option value="${esc(k)}">${esc(codeTxt(k))} — ${esc(codeName(k))} (${tDur(k)} h)</option>`).join('')}</select></span></label>
    <label class="fld"><span class="l">Date</span><span class="in"><input type="date" id="ladd-d" value="${esc(defaultDate)}"></span></label>
    <button class="btn sm pri" data-act="lot-addstep" data-id="${esc(id)}">+ Ajouter</button>
  </div>` : '';

  if (!cs.length) return `<section class="card"><h3>Planning et tâches</h3><div class="note">Ce lot n’est rattaché à aucun brassin du planning.${l.cuve ? '' : ' Indique d’abord sa cuve.'}</div>
    <div class="row">${l.cuve && S.plan[l.cuve] ? `<button class="btn" data-act="lot-plan" data-id="${esc(id)}">Placer au planning de ${esc(l.cuve)} le ${fmtD(l.date)}</button>` : ''}<button class="btn ghost" data-act="view" data-v="planning">Ouvrir le planning</button></div>${addBar}</section>`;
  return `<section class="card"><h3>Planning et tâches <small>${cs.map(({ cuve, c }) => `${esc(cuve)} · ${fmtD(c.start).slice(0, 5)} → ${fmtD(c.end).slice(0, 5)}`).join(' · ')}</small></h3>
    ${cs.map(({ cuve, c }) => `<div class="lsteps">${planDates(cuve, c).map(x => `<div class="stp${x.d < TODAY ? ' past' : ''}${x.d === TODAY ? ' today' : ''}"><span class="when">${esc(SHORTD.format(parseD(x.d)))}</span>
      <span class="codes">${x.codes.map(k => { const tt = S.taches[tid(cuve, x.d, k)], as = asOf(tt); return `<button class="stc${tt?.fait ? ' done' : ''}" data-act="lot-tk" data-c="${esc(cuve)}" data-d="${x.d}" data-k="${esc(k)}" aria-pressed="${!!tt?.fait}" title="${esc(codeName(k))} : ${tt?.fait ? 'fait' : 'à faire'}${as.length ? ' · ' + esc(as.map(a => agentOf(a)?.nom || a).join(', ')) : ''}">${cdBadge(k)}${tt?.fait ? '<i>✓</i>' : ''}${as.length ? `<small>${esc(as.map(a => tInit(agentOf(a)?.nom || a)).join(' '))}</small>` : ''}</button>`; }).join('')}</span></div>`).join('')}</div>
      <div class="row"><span class="note">Touche une étape pour la cocher faite (elle l’est aussi dans To-do).</span><span class="spacer"></span><button class="btn sm" data-act="lot-goplan" data-c="${esc(cuve)}" data-d="${c.start}">Voir au planning</button><button class="btn sm" data-act="lot-gotodo" data-d="${c.start}">To-do</button></div>`).join('')}
    ${addBar}
    ${(() => { const ms = Object.entries(S.taches).filter(([, t]) => t?.t === 'm' && t.lot === id).sort((a, b) => (a[1].d || '').localeCompare(b[1].d || '')); return ms.length ? `<div class="sub">Autres tâches du lot</div><div class="tasks">${ms.map(([tk, t]) => `<div class="task"><span class="codes"><button class="tck" data-act="t-done-home" data-id="${esc(tk)}" aria-pressed="${!!t.fait}" aria-label="Faite">${t.fait ? '✓' : ''}</button></span><span class="tk"><b>${esc(t.titre || 'Tâche')}</b><small>${fmtD(t.d)} · ${f(num(t.h) ?? 1, 1)} h${asOf(t).length ? ' · ' + esc(asOf(t).map(a => agentOf(a)?.nom || a).join(', ')) : ''}</small></span></div>`).join('')}</div>` : ''; })()}
  </section>`;
}
/* planning : même lecture que Calendrier_2026 (barres pleines couleur bière, codes en texte, dates verticales, colonne du jour) */
function feries(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  const P = isoD(new Date(y, mo - 1, da));
  return new Set([`${y}-01-01`, addD(P, 1), `${y}-05-01`, `${y}-05-08`, addD(P, 39), addD(P, 50), `${y}-07-14`, `${y}-08-15`, `${y}-11-01`, `${y}-11-11`, `${y}-12-25`]);
}
const FER = {}; const isFerie = d => { const y = +d.slice(0, 4); return (FER[y] = FER[y] || feries(y)).has(d); };
function capCol(p) { if (p.sr) return '#5B9BD5'; const c = num(p.cap); return c === null ? '#C9CCC4' : c >= 60 ? '#ED7D31' : c >= 40 ? '#FFD966' : c >= 30 ? '#FFC000' : c >= 20 ? '#FF5050' : c >= 15 ? '#70AD47' : '#D883FF'; }
function inkOn(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 'inherit'; const n = parseInt(m[1], 16), lin = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; const L = .2126 * lin(n >> 16) + .7152 * lin((n >> 8) & 255) + .0722 * lin(n & 255); return L > .26 ? '#141414' : '#FFFFFF'; }
const MOIS3 = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const codeTxt = k => k === 'purge' ? 'Pu' : k;
function lotForPlan(cuve) {
  const p = S.plan[cuve], planned = p ? cycles(p).map(c => ({ c, id: lotOfCycle(cuve, c) })).filter(x => x.id && S.lots[x.id] && !['Terminé', 'Annulé'].includes(S.lots[x.id].statut)) : [];
  const current = planned.find(x => x.c.start <= TODAY && TODAY <= x.c.end) || planned.filter(x => x.c.start >= TODAY).sort((a, b) => a.c.start.localeCompare(b.c.start))[0];
  if (current) return [current.id, S.lots[current.id]];
  return lotsSorted().filter(([, l]) => l.cuve === cuve && !['Terminé', 'Annulé'].includes(l.statut))
    .sort((a, b) => String(b[1].date || '').localeCompare(String(a[1].date || '')))[0] || null;
}
function prochaineAction(cuve) {
  const end = addD(TODAY, 365);
  return tachesDe(TODAY, end).filter(t => t.cuve === cuve && !t.fait).sort((a, b) => a.d.localeCompare(b.d) || a.titre.localeCompare(b.titre, 'fr'))[0] || null;
}
function planCuves() {
  return cuveConfigs().filter(c => S.showInactive || c.actif !== false).sort((a, b) => (a.ordre ?? 99) - (b.ordre ?? 99))
    .map(c => [c.id, { ...(S.plan[c.id] || {}), cap: c.cap ?? S.plan[c.id]?.cap, ordre: c.ordre, actif: c.actif }]);
}
const SVG_PLAN_POS = [[2.3, 2.0], [4.5, 2.0], [2.4, 5.2], [5.0, 5.2], [7.4, 5.2], [9.8, 5.2], [12.4, 5.2], [2.4, 8.6], [5.0, 8.6], [7.4, 8.6], [9.8, 8.6], [12.4, 8.6]];
function svgPlanPosition(c, i) { return [num(c.layoutX) ?? SVG_PLAN_POS[i]?.[0] ?? 2 + (i % 5) * 2.5, num(c.layoutY) ?? SVG_PLAN_POS[i]?.[1] ?? 11]; }
function vPlanSvg(all) {
  const tanks = all.map(([id, p], i) => { const [x, y] = svgPlanPosition(p, i), lot = lotForPlan(id), action = prochaineAction(id), r = Math.max(.42, Math.min(.82, .38 + (num(p.cap) || 20) / 160));
    const lotName = lot ? (lot[1].lot || lot[0]) : 'Aucun lot', beer = lot ? (lot[1].recette || lot[1].nom || 'Produit non renseigné') : 'Aucun produit';
    const tip = `${id}${p.cap ? ' · ' + p.cap + ' hL' : ''} · lot ${lotName} · ${beer}${action ? ' · prochaine action : ' + action.titre + ' le ' + fmtD(action.d) : ''}`;
    return `<g class="bp-svg-tank${canPlanEdit() ? ' plan-draggable' : ''}${p.actif === false ? ' off' : ''}" data-bp-id="${esc(id)}" data-act="ferm-sheet" data-id="${esc(id)}" role="button" tabindex="0" aria-label="${esc(tip)}" transform="translate(${x} ${y})"><title>${esc(tip)}</title><circle r="${r}" fill="${lot ? 'var(--c-cc)' : 'var(--surface)'}" stroke="var(--ink)" stroke-width=".08"/><circle r="${Math.max(.16, r - .22)}" fill="none" stroke="var(--ink)" stroke-width=".05"/><text y=".${r > .6 ? '02' : '01'}" text-anchor="middle" class="bp-svg-label">${esc(id)}</text><text y="${r + .34}" text-anchor="middle" class="bp-svg-cap">${esc(lotName)} · ${esc(beer)}</text></g>`;
  }).join('');
  return `<svg class="brewery-svg" viewBox="0 0 15 15" role="group" aria-label="Plan interactif de la brasserie"><rect x=".35" y=".35" width="14.3" height="14.3" fill="none" stroke="var(--ink)" stroke-width=".08"/><rect x=".7" y=".7" width="13.6" height="11" fill="var(--surface)" stroke="var(--line)" stroke-width=".06"/><rect x="3" y="12" width="9" height="2" fill="var(--sunk)" stroke="var(--ink)" stroke-width=".08"/><text x="7.5" y="13.2" text-anchor="middle" class="bp-svg-room">SALLE BRASSAGE</text><rect x="6.1" y="1" width="3" height="1" fill="var(--sunk)" stroke="var(--ink)" stroke-width=".06"/><text x="7.6" y="1.65" text-anchor="middle" class="bp-svg-room">LAVEUSE</text>${tanks}</svg>`;
}
function vPlanBrasserie() {
  const tank = ([id, p]) => { const lot = lotForPlan(id), action = prochaineAction(id); return `<article class="bp-tank${S.planEdit && p.actif !== false ? ' plan-draggable' : ''}${p.actif === false ? ' off' : ''}" data-bp-id="${esc(id)}"><div class="bp-head"><h3>${esc(id)}</h3><span class="bp-cap">${p.cap ? esc(String(p.cap)) + ' hL' : 'fermenteur'}${p.actif === false ? ' · inactif' : ''}</span></div>
    ${lot ? `<button class="bp-lot" data-act="golot" data-id="${esc(lot[0])}" title="Ouvrir la fiche du lot"><b>${esc(lot[1].lot || lot[0])}</b><small>${esc(lot[1].recette || 'Produit non renseigné')} · ${esc(lot[1].statut || '')}</small><small>▣ Ouvrir le lot</small></button>` : `<div class="bp-empty">Aucun lot contenu <button class="btn sm" data-act="ab-open" data-c="${esc(id)}" data-d="${TODAY}">Attribuer un brassin</button></div>`}
    <div class="bp-next"><b>Prochaine action</b>${action ? `<span>${esc(action.titre)} · <strong>${esc(fmtD(action.d))}</strong></span>` : '<span class="bp-empty">Aucune action prévue</span>'}</div></article>`; };
  const all = planCuves();
  return `<section class="card brewery-plan"><div class="row"><h2>Plan de la brasserie</h2><span class="spacer"></span>${canPlanEdit() ? `<button class="btn sm${S.planEdit ? ' pri' : ''}" data-act="plan-edit">${S.planEdit ? 'Terminer' : 'Modifier le plan'}</button>` : ''}${canTeam() ? `<button class="btn sm ghost" data-act="plan-inactive">${S.showInactive ? 'Masquer les inactifs' : 'Afficher les inactifs'}</button>` : ''}</div>${canPlanEdit() && S.planEdit ? '<div class="note plan-edit-note">Glisse directement une cuve sur le plan pour modifier sa position. Un clic simple ouvre sa fiche.</div>' : ''}${!canPlanEdit() && window.innerWidth <= 760 ? '<div class="note">Le déplacement des cuves est disponible sur ordinateur. Appuie sur une cuve pour ouvrir sa fiche.</div>' : ''}<div class="brewery-map">${vPlanSvg(all)}</div></section>`;
}
const PLAN_STEP = 28, PLAN_MAX = 364;
function vPlanning() {
  if (!S.start) { S.start = addD(TODAY, -planLead()); S.planCenter = TODAY; }   /* première ouverture : aujourd'hui au milieu de l'écran */
  /* défilement horizontal sans fin : 4 semaines de marge de chaque côté, recharge en approchant d'un bord */
  if (!S.planDays) { const base = window.innerWidth <= 760 ? 28 : (S.span || 6) * 7; S.ganttAnchor = S.planCenter ? { center: S.planCenter } : S.start; S.planCenter = null; S.start = addD(S.start, -PLAN_STEP); S.planDays = base + 2 * PLAN_STEP; }
  const n = S.planDays, days = Array.from({ length: n }, (_, i) => addD(S.start, i));
  const cv = cuvesSorted();
  let h = `<div class="row"><h2>Planning des cuves</h2><span class="spacer"></span>
    <button class="btn" data-act="wk" data-n="-7" aria-label="Semaine précédente">‹</button><button class="btn" data-act="today">Aujourd’hui</button><button class="btn" data-act="wk" data-n="7" aria-label="Semaine suivante">›</button>
    <button class="btn${S.moveMode ? ' pri' : ''}" data-act="movemode" aria-pressed="${!!S.moveMode}">${S.moveMode ? 'Déplacement actif' : 'Déplacer un brassin'}</button>${canTeam() ? '<button class="btn" data-act="ferm-open">Gestion des fermenteurs</button>' : ''}<button class="btn pri" data-act="addbrew">Planifier un brassin</button></div>
    <div class="legend xl">${CODES.map(([c, t]) => `<span><b>${codeTxt(c)}</b> ${t}</span>`).join('')}<span><i class="xlsw we"></i>Week-end</span><span><i class="xlsw fer"></i>Férié</span><span><i class="xlsw tod"></i>Aujourd’hui</span></div>`;
  if (S.fermMgr) h += vFermManager();
  if (!cv.length) return h + `<div class="empty">Aucune cuve. Le calendrier se remplit à l’import.</div>`;
  const occ = {}, labels = {}, mv = {}, clash = {}, lotAt = {};
  for (const [id, p] of cv) { for (const c of rawCycles(p)) mv[id + c.start] = c.start; for (const x of clashes(id)) { let d = x.from; while (d <= x.to) { clash[id + d] = 1; d = addD(d, 1); } } }
  const cls = allClashes(addD(TODAY, -7));
  const vEnd = days[days.length - 1];
  for (const [id, p] of cv) { let prev = null; for (const c of cycles(p)) {
    /* bière non nommée : même bière que le brassin précédent de la cuve, affichée avec « ? » */
    if (!c.label && !c.rec && prev?.rec) { c.label = prev.label; c.rec = prev.rec; c.guess = true; } if (c.label || c.rec) prev = c;
    let d = c.start; while (d <= c.end) { occ[id + d] = beerCol(c.label, c.rec); d = addD(d, 1); }
    /* comme dans le fichier : le nom écrit à sa date ; sinon (recette sans note visible) au premier jour affiché */
    const noteVis = Object.keys(p.jours || {}).some(x => x >= S.start && x <= vEnd && x >= addD(c.start, -3) && x <= c.end && (p.jours[x].note || '').trim() === c.label && c.label);
    const nvis = c.lot ? Object.keys(p.jours || {}).some(x => x >= S.start && x <= vEnd && x >= addD(c.start, -3) && x <= c.end && (p.jours[x].note || '').trim() && !/^\d+°?$|^(p|ca|b|c|f|k|cc|dh\d?|sc|purge|azote)$/i.test(p.jours[x].note.trim())) : noteVis;
    { let d2 = c.start; while (d2 <= c.end) { if (c.lot) lotAt[id + d2] = c.lot; d2 = addD(d2, 1); } }
    if (!nvis && c.end >= S.start && c.start <= vEnd) { const first = c.start < S.start ? S.start : c.start; labels[id + first] = (c.lot ? lotLabel(S.lots[c.lot]) : (S.rec[c.rec]?.nom || c.label || 'Brassin')) + (c.guess ? ' ?' : ''); } } }
  /* calculés une fois par affichage (avant : une fois par case, soit ~2 400 cases × toutes les tâches) */
  const DCM = {}, dc = d => DCM[d] ?? (DCM[d] = (() => { const dt = parseD(d); return `${dt.getDay() % 6 === 0 ? ' we' : ''}${isFerie(d) ? ' fer' : ''}${d === TODAY ? ' today' : ''}${d.slice(8) === '01' ? ' m1' : ''}`; })());
  const FREE = {}; for (const t of Object.values(S.taches)) if (t?.t === 'm') (FREE[t.cuve + '|' + t.d] = FREE[t.cuve + '|' + t.d] || []).push(t);
  const ORD = ['B', 'C', 'F', 'DH', 'CC', 'p', 'ca', 'Fruit', 'K', 'purge', 'Fest'];
  const jour = d => { const set = new Set(); for (const [, p] of cv) for (const k of p.jours?.[d]?.codes || []) set.add(k); return ORD.filter(k => set.has(k)).map(codeTxt); };
  const cell = (id, p, d, top) => {
    const e = p.jours?.[d], bc = occ[id + d], lb = labels[id + d];
    const free = FREE[id + '|' + d] || [];
    const inner = top ? (e?.codes || []).map(k => { const done = !!S.taches[tid(id, d, k)]?.fait; return `<span class="xc${S.moveMode && k !== 'B' ? ' action-movable' : ''}${done ? ' action-done' : ''}" data-code="${esc(k)}" title="${done ? 'Action faite' : 'Action à faire'}">${esc(codeTxt(k))}${done ? ' ✓' : ''}</span>`; }).join('') + free.map(t => `<span class="free-task${t.fait ? ' action-done' : ''}" title="${esc(t.fait ? 'Tâche faite' : 'Tâche libre')}">${esc(t.titre || 'Tâche')}</span>`).join('') : lb ? `<span class="lbl">${esc(lb)}</span>` : e?.note && e.note.trim() ? `<span class="nt">${esc(e.note)}</span>` : '';
    return `<td class="d ${top ? 't1' : 't2'}${dc(d)}${bc ? ' occ' : ''}${clash[id + d] ? ' clash' : ''}${top && S.moveMode && mv[id + d] ? ' mv' : ''}"${top && mv[id + d] ? ` data-s="${mv[id + d]}"` : ''}${bc ? ` style="--bc:${bc};--bi:${inkOn(bc)}"` : ''} data-act="cell" data-c="${esc(id)}" data-d="${d}" title="${esc(id)} · ${fmtD(d)}${lotAt[id + d] ? ' · lot ' + esc(S.lots[lotAt[id + d]]?.lot || '') : ''}${e?.note ? ' · ' + esc(e.note) : ''}">${inner}${top && lotAt[id + d] && (e?.codes || []).some(k => PACK.includes(k)) && qualState(S.lots[lotAt[id + d]]) !== 'ok' ? '<b class="qwarn" title="Qualité non libérée">!</b>' : ''}</td>`;
  };
  h += `<div class="gantt-top-scroll" id="gantt-top-scroll" aria-hidden="true"><div class="gantt-top-scroll-inner" id="gantt-top-scroll-inner"></div></div><div class="gantt xl" id="gantt-xl-wrap"><table><thead><tr><th class="cv"><span class="sr-only">Cuve</span></th>${days.map(d => { const dt = parseD(d); return `<th class="dh${dc(d)}" data-d="${d}" title="${esc(LONGD.format(dt))}"><span>${dt.getDate()}-${MOIS3[dt.getMonth()]}</span></th>`; }).join('')}</tr>
    <tr class="dj"><th class="cv">Du jour</th>${days.map(d => `<td class="${dc(d).trim()}">${jour(d).map(k => `<i>${esc(k)}</i>`).join('')}</td>`).join('')}</tr></thead><tbody>
    ${cv.map(([id, p]) => { const pc = capCol(p); return `<tr class="gap"><td colspan="${n + 1}"></td></tr><tr class="r1"><th class="cv" scope="row" rowspan="2"><span class="pill" style="background:${pc};color:${inkOn(pc)}">${esc(id)}${p.cap ? ' – ' + esc(String(p.cap)) + ' hL' : ''}${p.sr ? ' (sr)' : ''}</span></th>${days.map(d => cell(id, p, d, true)).join('')}</tr>
      <tr class="r2">${days.map(d => cell(id, p, d, false)).join('')}</tr>`; }).join('')}
  <tr class="gap"><td colspan="${n + 1}"></td></tr>${packRows(days)}</tbody></table></div>`;
  if (S.moveMode) h = h.replace('<div class="gantt xl">', '<div class="note">Mode déplacement : fais glisser le premier jour d’un brassin (case marquée ⇄) pour déplacer tout le cycle, ou un code souligné (DH, CC, F, C, etc.) pour déplacer uniquement cette action.</div><div class="gantt xl">');
  if (cls.length) h = h.replace('<div class="gantt xl">', `<div class="warnbox">⚠ Chevauchement${cls.length > 1 ? 's' : ''} : ${cls.slice(0, 4).map(x => `${esc(x.cuve)} du ${fmtD(x.from).slice(0, 5)} au ${fmtD(x.to).slice(0, 5)}`).join(' · ')}${cls.length > 4 ? ` · +${cls.length - 4}` : ''}. Les cases concernées sont hachurées en rouge.</div><div class="gantt xl">`);
  return h + vPlanBrasserie();
}
/* attribuer un brassin à un fermenteur : nouveau brassin (recette) ou lot déjà créé, depuis le bouton du planning,
   une case vide du planning, la fiche d'un fermenteur ou le plan de la brasserie */
function abLots() { return lotsSorted().filter(([, l]) => !['Terminé', 'Annulé'].includes(l.statut)); }
function vAddBrew() {
  const a = S.addBrew, recs = Object.entries(S.rec).sort((x, y) => x[1].nom.localeCompare(y[1].nom, 'fr')), lots = abLots(), lot = a.lot && S.lots[a.lot];
  const ou = id => { const cs = cyclesOfLot(id); return cs.length ? ` · déjà au planning (${cs.map(x => x.cuve).join(', ')})` : ' · pas encore au planning'; };
  return `<div class="sheet" role="dialog" aria-label="Attribuer un brassin"><div class="sheet-in" style="max-width:640px"><div class="row"><h3>Attribuer un brassin${a.c ? ' · ' + esc(a.c) : ''}</h3><span class="spacer"></span><button class="x" data-act="ab-cancel" aria-label="Fermer">×</button></div>
    <div class="seg" role="group" aria-label="Type de brassin"><button data-act="ab-mode" data-m="rec" aria-pressed="${a.mode !== 'lot'}">Nouveau brassin (recette)</button><button data-act="ab-mode" data-m="lot" aria-pressed="${a.mode === 'lot'}">Lot existant${lots.length ? ` (${lots.length})` : ''}</button></div>
    <div class="fields">
    <label class="fld"><span class="l">Fermenteur</span><span class="in"><select id="ab-c">${cuvesSorted().map(([id, p]) => `<option${id === a.c ? ' selected' : ''}>${esc(id)}</option>`).join('')}</select></span></label>
    <label class="fld"><span class="l">Premier jour de brassage</span><span class="in"><input type="date" id="ab-d" value="${esc(a.d)}"></span></label>
    ${a.mode === 'lot' ? `<label class="fld" style="grid-column:1/-1"><span class="l">Lot</span><span class="in"><select id="ab-lot"><option value=""></option>${lots.map(([lid, l]) => `<option value="${esc(lid)}"${lid === a.lot ? ' selected' : ''}>${esc(l.lot || lid)} · ${esc(l.recette || '?')} · ${esc(l.statut || '')}${l.date ? ' · ' + fmtD(l.date) : ''}${ou(lid)}</option>`).join('')}</select></span></label>
      ${lot ? `<div class="note" style="grid-column:1/-1">Recette ${esc(lot.recette || '—')} · ${lot.nb || 1} batch${(lot.nb || 1) > 1 ? 's' : ''} (fiche du lot). La cuve du lot devient ${esc(a.c)}.</div>` : ''}`
    : `<label class="fld"><span class="l">Recette</span><span class="in"><select id="ab-r"><option value=""></option>${recs.map(([rid, r]) => `<option value="${esc(rid)}"${rid === a.r ? ' selected' : ''}>${esc(r.nom)}</option>`).join('')}</select></span></label>
    <div class="fld"><span class="l">Nombre de batchs (1 par jour)</span><div class="seg">${[1, 2, 3, 4].map(k => `<button data-act="ab-nb" data-n="${k}" aria-pressed="${k === a.nb}">${k}</button>`).join('')}</div></div>`}
  </div><div id="ab-warn">${abWarn()}</div><div class="row"><span class="spacer"></span><button class="btn ghost" data-act="ab-cancel">Annuler</button><button class="btn pri" data-act="ab-ok">${a.mode === 'lot' ? 'Placer ce lot dans ' + esc(a.c || 'la cuve') : 'Ajouter au planning'}</button></div></div></div>`;
}
function vFermManager() {
  const c = ensureCat(), rows = cuveConfigs();
  return `<section class="card ferm-manager"><div class="row"><h3>Gestion des fermenteurs</h3><span class="spacer"></span><button class="btn sm ghost" data-act="ferm-open">Fermer</button></div>
    <p class="note">Ajoute, désactive ou réactive les fermenteurs disponibles dans le planning. La désactivation conserve l’historique.</p>
    <div>${rows.length ? rows.map(x => `<div class="ferm-row${x.actif === false ? ' off' : ''}"><label class="fld"><span class="l">Nom</span><span class="in"><input value="${esc(x.id)}" readonly></span></label>
      <label class="fld"><span class="l">Capacité</span><span class="in"><input data-fermenter-cap="${esc(x.id)}" inputmode="decimal" value="${x.cap == null ? '' : esc(String(x.cap).replace('.', ','))}"><i>hL</i></span></label>
      <button class="btn sm${x.actif === false ? ' pri' : ' ghost'}" data-act="ferm-toggle" data-id="${esc(x.id)}">${x.actif === false ? 'Réactiver' : 'Désactiver'}</button></div>`).join('') : '<div class="empty">Aucun fermenteur configuré.</div>'}</div>
    <div class="sub">Ajouter un fermenteur</div><div class="fields"><label class="fld"><span class="l">Nom</span><span class="in"><input id="ferm-new-id" placeholder="F61" autocomplete="off"></span></label>
      <label class="fld"><span class="l">Capacité</span><span class="in"><input id="ferm-new-cap" inputmode="decimal" placeholder="25"><i>hL</i></span></label>
      <div class="fld" style="justify-content:flex-end"><button class="btn pri" data-act="ferm-add">Ajouter</button></div></div></section>`;
}
function upcoming() {
  const end = S.horizon ? addD(TODAY, S.horizon) : '9999';
  const out = []; for (const [id, p] of cuvesSorted()) for (const c of cycles(p)) if (c.start >= TODAY && c.start <= end) out.push({ ...c, cuve: id, cap: p.cap });
  return out.sort((a, b) => a.start.localeCompare(b.start));
}
function besoins(list) {
  const agg = { grains: new Map(), houblons: new Map(), levures: new Map(), autres: new Map() }; const nore = [];
  for (const b of list) {
    const r = S.rec[b.rec]; if (!r) { nore.push(b); continue; }
    const add = (cat, arr, mult) => { for (const x of arr || []) { if (!x.n || !num(x.q)) continue; const key = normN(x.n); const e = agg[cat].get(key) || { n: x.n, q: 0, brews: new Set() }; e.q += x.q * mult; e.brews.add(b.cuve + b.start); agg[cat].set(key, e); } };
    add('grains', r.grains, b.nb); add('houblons', r.boil, b.nb); add('houblons', r.wp, b.nb); add('houblons', r.dh, b.nb); add('levures', r.levures, b.nb); add('autres', r.autres, b.nb);
  }
  return { agg, nore };
}
function vBesoins() {
  const list = upcoming(); const { agg, nore } = besoins(list);
  const recs = Object.entries(S.rec).sort((a, b) => a[1].nom.localeCompare(b[1].nom, 'fr'));
  let tot = 0;
  const block = (cat, title, unit, z) => {
    const rows = [...agg[cat].values()].sort((a, b) => b.q - a.q); if (!rows.length) return '';
    return `<section class="card z-${z}"><h3>${title}</h3><div class="tbl-wrap"><table><thead><tr><th>Article</th><th class="r">Quantité</th><th class="r">Brassins</th><th class="r">Coût estimé</th></tr></thead><tbody>
      ${rows.map(e => { const it = catItem(cat, e.n); const c = num(it?.p) ? e.q * it.p : null; if (c) tot += c; return `<tr><td>${esc(e.n)}</td><td class="num">${f(e.q, e.q < 10 ? 2 : 0)} ${unit === 'u' ? esc(it?.u || '') : unit}</td><td class="num">${e.brews.size}</td><td class="num">${c == null ? '<span style="color:var(--bad)">prix ?</span>' : eur(c, 0)}</td></tr>`; }).join('')}
    </tbody></table></div></section>`;
  };
  const blocks = block('grains', 'Céréales', 'kg', 'cer') + block('houblons', 'Houblons', 'kg', 'hop') + block('levures', 'Levures', 'paquets', 'yst') + block('autres', 'Autres ingrédients', 'u', 'yst');
  return `<div class="row" style="margin-top:8px"><h2>Matières premières à commander</h2><span class="spacer"></span>
      <div class="seg" role="group" aria-label="Horizon">${[[14, '2 sem.'], [28, '4 sem.'], [56, '8 sem.'], [0, 'Tout']].map(([v, t]) => `<button data-act="hz" data-n="${v}" aria-pressed="${S.horizon === v}" style="font-family:var(--f-body);font-size:14px">${t}</button>`).join('')}</div>
      <button class="btn" data-act="csv-besoins">Exporter</button></div>
    <div class="grid2" style="align-items:start">
      <section class="card"><h3>Brassins à venir <small>${list.length} brassin${list.length > 1 ? 's' : ''}</small></h3>
        ${list.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Cuve</th><th class="r">Batchs</th><th>Recette</th></tr></thead><tbody>
        ${list.map(b => `<tr><td>${fmtD(b.start)}</td><td class="mono">${esc(b.cuve)}</td><td class="num">${b.nb}</td><td><span class="in" style="min-height:36px;min-width:190px"><select data-act="assign" data-c="${esc(b.cuve)}" data-d="${b.start}" aria-label="Recette du brassin" style="padding:5px 8px"><option value="">${b.label ? '« ' + esc(b.label) + ' » ?' : 'Choisir…'}</option>${recs.map(([rid, r]) => `<option value="${esc(rid)}"${rid === b.rec ? ' selected' : ''}>${esc(r.nom)}</option>`).join('')}</select></span></td></tr>`).join('')}
        </tbody></table></div>` : `<div class="empty">Aucun brassin planifié sur la période.</div>`}
        ${nore.length ? `<div class="warnbox">${nore.length} brassin${nore.length > 1 ? 's' : ''} sans recette : choisis-la pour les compter dans les besoins.</div>` : ''}
        <div class="note">Quantités = recette du dernier lot brassé × nombre de batchs. Stock non déduit.</div>
      </section>
      <div style="display:flex;flex-direction:column;gap:16px;min-width:0">${blocks || '<div class="empty">Pas de besoin calculé : aucun brassin avec recette sur la période.</div>'}
        ${tot ? `<div class="kpi cost"><div class="k">Coût matière estimé</div><div class="v">${eur(tot, 0)}</div></div>` : ''}</div>
    </div>`;
}
function vCommandeStock() {
  return `<div class="row"><h2>Commande Stock</h2><span class="spacer"></span><span class="note">Prévisions de matières premières à partir du planning</span></div>${vBesoins()}`;
}
function vFermSheet(id) {
  const c = cuveConfigs().find(x => x.id === id) || { id }, lot = lotForPlan(id), action = prochaineAction(id), p = S.plan[id];
  const tasks = tachesDe(TODAY, addD(TODAY, 365)).filter(t => t.cuve === id && !t.fait).sort((a, b) => a.d.localeCompare(b.d) || a.titre.localeCompare(b.titre, 'fr')).slice(0, 8);
  return `<div class="sheet" role="dialog" aria-label="Fiche fermenteur"><div class="sheet-in" style="max-width:680px"><div class="row"><h3>Fermenteur ${esc(id)}</h3><span class="spacer"></span><button class="x" data-act="sheet-close" aria-label="Fermer">×</button></div>
    <div class="kpis"><div class="kpi"><div class="k">Capacité</div><div class="v">${c.cap ? esc(String(c.cap)) + ' hL' : '—'}</div></div><div class="kpi"><div class="k">État</div><div class="v">${c.actif === false ? 'Inactif' : 'Actif'}</div></div></div>
    <details class="card ferm-detail" open><summary><h3>Contenu</h3></summary><div class="row" style="margin-bottom:8px"><span class="spacer"></span><button class="btn sm" data-act="ab-open" data-c="${esc(id)}" data-d="${TODAY}">Attribuer un brassin à ${esc(id)}</button></div>${lot ? `<div class="row"><div><b>${esc(lot[1].lot || lot[0])}</b><div class="sub">${esc(lot[1].recette || lot[1].nom || 'Produit non renseigné')} · ${esc(lot[1].statut || '')}</div></div><span class="spacer"></span><button class="btn pri" data-act="golot" data-id="${esc(lot[0])}">Ouvrir la fiche du lot</button></div>` : '<div class="empty">Aucun lot actuellement relié au planning de ce fermenteur.</div>'}</details>
    <details class="card ferm-detail" open><summary><h3>Prochaine action</h3></summary>${action ? `<div class="task"><span class="tk"><b>${esc(action.titre)}</b><small>${esc(fmtD(action.d))}${action.as.length ? ' · ' + esc(action.as.map(a => agentOf(a)?.nom || a).join(', ')) : ''}</small></span></div>` : '<div class="empty">Aucune action prévue.</div>'}</details>
    ${tasks.length > 1 ? `<details class="card ferm-detail"><summary><h3>Actions à venir</h3></summary><div class="tasks">${tasks.map(t => `<div class="task"><span class="tk"><b>${esc(t.titre)}</b><small>${esc(fmtD(t.d))}${t.as.length ? ' · ' + esc(t.as.map(a => agentOf(a)?.nom || a).join(', ')) : ''}</small></span></div>`).join('')}</div></details>` : ''}
  </div></div>`;
}
