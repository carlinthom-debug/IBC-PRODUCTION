/* Production IBC · 10-vue-couts-todo.js — Vues Coûts et To-do (tâches, équipe, absences) */
'use strict';
/* ====================================================================== vue COÛTS */
/* ====================================================================== vue TO-DO : tâches, équipe, charge de travail */
const T_DUR = { Fest: 10, B: 8, DH: 0.75, CC: 0.25, F: 4, C: 5, p: 3, ca: 4, K: 1.5, Fruit: 1.5, purge: 0.5 };
const T_PAL = ['#A4561A', '#2F6FB0', '#3B8E5A', '#8E44AD', '#C0392B', '#D4A017', '#16A085', '#7F8C8D'];
const JOURS1 = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const equipe = () => (S.cat?.equipe || []).filter(a => a && a.id);
const agentOf = id => equipe().find(a => a.id === id) || null;
const tInit = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const tDur = k => { const v = num(S.cat?.tDur?.[k]); return v !== null ? v : T_DUR[k] ?? 1; };
const wd = d => (parseD(d).getDay() + 6) % 7; /* 0 = lundi */
function capJour(a, d) { const js = a.jours || [0, 1, 2, 3, 4]; if (!js.includes(wd(d))) return 0; const ab = (a.abs || []).includes(d); return ab ? 0 : (num(a.h) ?? 35) / Math.max(1, js.length); }
/* membre de l'équipe qui correspond au compte connecté : e-mail renseigné dans l'équipe, sinon prénom de l'adresse (thomas@… → Thomas) */
function meAgent() {
  const u = (S.user || '').toLowerCase(); if (!u) return null; const loc = u.split('@')[0], first = normN(loc.split(/[._-]/)[0]);
  return equipe().find(a => (a.email || '').toLowerCase() === u) || equipe().find(a => a.id === loc || normN(a.nom) === normN(loc) || normN((a.nom || '').split(' ')[0]) === first) || null;
}
const absentsOn = d => equipe().filter(a => (a.abs || []).includes(d));
const isAbs = (a, d) => !!a && (a.abs || []).includes(d);
const asOf = o => Array.isArray(o?.as) ? o.as.filter(Boolean) : o?.a ? [o.a] : [];
const tid = (cuve, d, k) => `p-${cuve}-${d}-${k}`.replace(/[^\w-]/g, '_');
let todoClipboard = null, todoRedoFn = null;
/* tâches d'une période : celles du planning (une par code et par cuve) + celles ajoutées à la main */
function tachesDe(from, to) {
  const out = [];
  for (const t of agenda(from, to)) for (const k of t.codes) {
    if (!(k in T_DUR)) continue; const id = tid(t.cuve, t.d, k), o = S.taches[id] || {};
    out.push({ id, auto: true, d: t.d, code: k, cuve: t.cuve, lot: t.lot || '', titre: `${codeName(k)} ${t.cuve}`, nom: t.nom, h: num(o.h) ?? tDur(k), as: asOf(o), fait: !!o.fait, note: o.note || '' });
  }
  for (const [id, o] of Object.entries(S.taches)) if (o && o.t === 'm' && o.d >= from && o.d <= to) out.push({ id, auto: false, d: o.d, code: '', cuve: o.cuve || '', lot: o.lot && S.lots[o.lot] ? o.lot : '', titre: o.titre || 'Tâche', nom: o.lot && S.lots[o.lot] ? lotLabel(S.lots[o.lot]) : '', h: num(o.h) ?? 1, as: asOf(o), fait: !!o.fait, note: o.note || '' });
  return out.sort((x, y) => x.d.localeCompare(y.d) || (x.fait - y.fait) || x.titre.localeCompare(y.titre, 'fr'));
}
function tacheObj(t) { /* crée l'enregistrement d'une tâche du planning au premier changement */
  if (!S.taches[t.id]) S.taches[t.id] = { t: 'p', cuve: t.cuve, d: t.d, code: t.code };
  return S.taches[t.id];
}
function tCharge(list, days) {
  const res = {}; for (const a of equipe()) { const pj = {}; let cap = 0, h = 0; for (const d of days) { const c = capJour(a, d); pj[d] = { cap: c, h: 0 }; cap += c; } res[a.id] = { pj, cap, h }; }
  let libre = 0, nLibre = 0;
  for (const t of list) { const rs = t.as.map(a => res[a]).filter(Boolean); if (!rs.length) { if (!t.fait) { libre += t.h; nLibre++; } continue; } for (const r of rs) { r.h += t.h; if (r.pj[t.d]) r.pj[t.d].h += t.h; } }
  return { res, libre, nLibre };
}
const tPct = (h, cap) => cap > 0 ? h / cap * 100 : h > 0 ? Infinity : 0;
const tPctTxt = p => p === Infinity ? 'repos' : f(p, 0) + ' %';
const tPctCls = p => p > 100 ? 'over' : p >= 80 ? 'hi' : 'ok';
function vTodo() {
  if (!S.tStart) S.tStart = monday(TODAY);
  const days = Array.from({ length: 7 }, (_, i) => addD(S.tStart, i)), list = tachesDe(days[0], days[6]), eq = equipe();
  const { res, libre, nLibre } = tCharge(list, days);
  const flt = S.tFlt || 'all', hide = !!S.tHide;
  const shown = list.filter(t => (flt === 'all' || (flt === 'none' ? !t.as.length : t.as.includes(flt))) && !(hide && t.fait));
  let h = `<div class="row"><h2>To-do <span class="sub">semaine du ${esc(fmtD(days[0]).slice(0, 5))} au ${esc(fmtD(days[6]).slice(0, 5))}</span></h2><span class="spacer"></span>
    <button class="btn" data-act="twk" data-n="-7" aria-label="Semaine précédente">‹</button><button class="btn" data-act="twk" data-n="0">Cette semaine</button><button class="btn" data-act="twk" data-n="7" aria-label="Semaine suivante">›</button>
    ${eq.length ? `<button class="btn" data-act="t-auto"${nLibre ? '' : ' disabled'}>Répartir automatiquement</button>` : ''}<button class="btn pri" data-act="t-new">+ Tâche</button></div>`;
  if (!eq.length && canTeam()) h += `<section class="card z-brw"><h3>Créer l’équipe</h3><p class="note">Ajoute les personnes de la brasserie pour leur attribuer les tâches et suivre la charge de chacun (heures disponibles par semaine).</p>
    <div class="row"><button class="btn pri" data-act="t-seed">Créer Thomas et Erwan (35 h, lundi → vendredi)</button><button class="btn" data-act="t-addag">Ajouter une personne</button></div></section>`;
  if (S.tNew) h += vTacheForm();
  if (eq.length) h += `<section class="card"><h3>Charge de travail <small>heures attribuées ÷ heures disponibles</small></h3><div class="load">
    ${eq.map(a => { const r = res[a.id], p = tPct(r.h, r.cap); return `<div class="ld"><div class="ld-h"><span class="av" style="--ac:${esc(a.coul || '#777')}">${esc(tInit(a.nom))}</span><b>${esc(a.nom)}</b><span class="spacer"></span><span class="ld-p ${tPctCls(p)}">${tPctTxt(p)}</span></div>
      <div class="bar"><i class="${tPctCls(p)}" style="width:${Math.min(100, p === Infinity ? 100 : p)}%"></i></div>
      <div class="ld-s">${f(r.h, 1)} h sur ${f(r.cap, 0)} h</div>
      <div class="ld-d">${days.map(d => { const x = r.pj[d], q = tPct(x.h, x.cap); return `<span class="dd ${x.cap ? tPctCls(q) : x.h ? 'over' : 'off'}${d === TODAY ? ' today' : ''}" title="${esc(LONGD.format(parseD(d)))} : ${f(x.h, 1)} h / ${f(x.cap, 1)} h"><small>${JOURS1[wd(d)]}</small>${x.cap ? (x.h ? f(q, 0) : '·') : x.h ? '!' : '–'}</span>`; }).join('')}</div></div>`; }).join('')}
    <div class="ld libre"><div class="ld-h"><span class="av" style="--ac:#9AA39B">?</span><b>Non attribuées</b></div><div class="ld-big">${nLibre}</div><div class="ld-s">tâche${nLibre > 1 ? 's' : ''} · ${f(libre, 1)} h</div></div>
  </div></section>`;
  h += `<div class="row tflt"><div class="seg" role="group" aria-label="Filtrer">${[['all', 'Toutes'], ['none', 'Non attribuées'], ...eq.map(a => [a.id, a.nom])].map(([v, t]) => `<button data-act="t-flt" data-v="${esc(v)}" aria-pressed="${flt === v}">${esc(t)}</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" data-act="t-hide"${hide ? ' checked' : ''}> Masquer les tâches faites</label></div>`;
  h += `<p class="note">Glisse une tâche vers une autre journée pour modifier directement son planning. Les étapes de brassin déplacent aussi leur code dans le planning des cuves.</p>`;
  h += `<div class="tdays">${days.map(d => { const ts = shown.filter(t => t.d === d), tot = list.filter(t => t.d === d).reduce((s, t) => s + t.h, 0);
    return `<section class="card tday${d === TODAY ? ' today' : ''}${wd(d) > 4 ? ' we' : ''}" data-todo-day="${d}"><h3>${esc(LONGD.format(parseD(d)))}<small>${tot ? f(tot, 1) + ' h' : ''}</small></h3>${absentsOn(d).length ? `<div class="note tabs-abs">Absent${absentsOn(d).length > 1 ? 's' : ''} : ${absentsOn(d).map(a => esc(a.nom)).join(', ')}</div>` : ''}
      ${ts.length ? ts.map(tRow).join('') : `<div class="note">${list.some(t => t.d === d) ? 'Rien avec ce filtre.' : 'Rien de prévu.'}</div>`}</section>`; }).join('')}</div>`;
  h += vEquipe();
  return h;
}
function tRow(t) {
  const eq = equipe();
  return `<div class="trow${t.fait ? ' done' : ''}${t.auto || !t.fait ? ' todo-draggable' : ''}${S.todoSel === t.id ? ' todo-selected' : ''}${todoClipboard?.mode === 'cut' && todoClipboard.sourceId === t.id ? ' todo-cut' : ''}" data-todo-task="${esc(t.id)}" data-todo-source="${esc(t.d)}" title="Glisser vers un autre jour">
    <button class="tck" data-act="t-done" data-id="${esc(t.id)}" aria-pressed="${t.fait}" aria-label="${t.fait ? 'Marquer à faire' : 'Marquer faite'}">${t.fait ? '✓' : ''}</button>
    <div class="tt">${t.code ? cdBadge(t.code) + ' ' : ''}<b>${esc(t.titre)}</b>${t.nom ? ` <span class="tn">· ${esc(t.nom)}</span>` : ''}${t.lot ? ` <button class="lnk" data-act="golot" data-id="${esc(t.lot)}">lot ${esc(S.lots[t.lot]?.lot || '')} ›</button>` : ''}${t.lot && PACK.includes(t.code) && qualState(S.lots[t.lot]) !== 'ok' ? ' <span class="badge bad">qualité non libérée</span>' : ''}${t.note ? `<small>${esc(t.note)}</small>` : ''}</div>
    <span class="in th"><input inputmode="decimal" data-act="t-h" data-id="${esc(t.id)}" value="${esc(String(t.h).replace('.', ','))}" aria-label="Durée en heures"><i>h</i></span>
    <div class="tas" role="group" aria-label="Attribuer">${eq.map(x => ` <button class="av${t.as.includes(x.id) ? ' on' : ''}${isAbs(x, t.d) ? ' abs' : ''}" ${isAbs(x, t.d) && !t.as.includes(x.id) ? 'disabled ' : ''}style="--ac:${esc(x.coul || '#777')}" data-act="t-as" data-id="${esc(t.id)}" data-a="${esc(x.id)}" aria-pressed="${t.as.includes(x.id)}" title="${esc(x.nom)}${isAbs(x, t.d) ? ' · absent(e) ce jour' : ''}">${esc(tInit(x.nom))}</button>`).join('')}</div>
    ${t.cuve ? `<button class="btn sm ghost" data-act="todo-goplan" data-d="${esc(t.d)}" aria-label="Voir dans le planning">Planning</button>` : ''}${t.auto ? '' : `<button class="btn sm ghost" data-act="t-del" data-id="${esc(t.id)}" aria-label="Supprimer la tâche">×</button>`}
  </div>`;
}
function todoTaskById(id) {
  if (!id || !S.tStart) return null;
  const days = Array.from({ length: 7 }, (_, i) => addD(S.tStart, i));
  return tachesDe(days[0], days[6]).find(t => t.id === id) || null;
}
function copyTodoTask(cut = false) {
  const t = todoTaskById(S.todoSel);
  if (!t) return false;
  if (t.auto) { toast('Les étapes de brassin se déplacent par glisser-déposer'); return true; }
  const o = S.taches[t.id]; if (!o) return true;
  todoClipboard = { mode: cut ? 'cut' : 'copy', sourceId: t.id, task: clone(o) };
  render(); toast(cut ? 'Tâche coupée : clique un jour puis Ctrl+V' : 'Tâche copiée : clique un jour puis Ctrl+V');
  return true;
}
function pasteTodoTask() {
  const c = todoClipboard; if (!c?.task) return false;
  const target = S.todoTargetDate || c.task.d;
  if (!target || target === c.task.d) { toast('Sélectionne d’abord une autre journée'); return true; }
  const id = c.mode === 'cut' ? c.sourceId : 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const moved = { ...clone(c.task), t: 'm', d: target };
  const source = c.mode === 'cut' ? clone(S.taches[c.sourceId]) : null;
  S.taches[id] = moved; queue('tache', id);
  if (c.mode === 'cut' && c.sourceId !== id) { delete S.taches[c.sourceId]; delDoc('tache', c.sourceId); }
  S.todoSel = id; render();
  const undo = () => { delete S.taches[id]; delDoc('tache', id); if (source) { S.taches[c.sourceId] = source; queue('tache', c.sourceId); } S.todoSel = c.sourceId; render(); };
  const redo = () => { S.taches[id] = clone(moved); queue('tache', id); if (source) { delete S.taches[c.sourceId]; delDoc('tache', c.sourceId); } S.todoSel = id; render(); };
  todoRedoFn = redo; if (c.mode === 'cut') todoClipboard = null;
  toast(c.mode === 'cut' ? 'Tâche déplacée' : 'Tâche collée', undo);
  return true;
}
function vTacheForm() {
  const n = S.tNew;
  return `<section class="card z-brw"><h3>Nouvelle tâche</h3><div class="fields">
    <label class="fld" style="grid-column:span 2"><span class="l">Tâche</span><span class="in"><input id="tn-titre" value="${esc(n.titre || '')}" placeholder="Nettoyage NEP, commande malt, livraison…" autocomplete="off"></span></label>
    <label class="fld"><span class="l">Date</span><span class="in"><input type="date" id="tn-d" value="${esc(n.d)}"></span></label>
    <label class="fld"><span class="l">Durée</span><span class="in"><input id="tn-h" inputmode="decimal" value="${esc(String(n.h ?? 1).replace('.', ','))}"><i>h</i></span></label>
    <label class="fld"><span class="l">Pour *</span><span class="in"><select id="tn-a"><option value="">Choisir un responsable…</option>${equipe().map(a => `<option value="${esc(a.id)}"${n.a === a.id ? ' selected' : ''}>${esc(a.nom)}</option>`).join('')}</select></span></label>
    <label class="fld"><span class="l">Cuve (facultatif)</span><span class="in"><select id="tn-c"><option value=""></option>${cuvesSorted().map(([id]) => `<option>${esc(id)}</option>`).join('')}</select></span></label>
    <label class="fld"><span class="l">Lot (facultatif)</span><span class="in"><select id="tn-lot"><option value=""></option>${lotsSorted().filter(([lid, l]) => lid === n.lot || !['Terminé', 'Annulé'].includes(l.statut)).map(([lid, l]) => `<option value="${esc(lid)}"${lid === n.lot ? ' selected' : ''}>${esc(l.lot)} · ${esc(l.recette || '')}</option>`).join('')}</select></span></label>
    <label class="fld" style="grid-column:span 2"><span class="l">Note</span><span class="in"><input id="tn-note" autocomplete="off"></span></label>
    <div class="fld"><span class="l">Répéter</span><div class="seg">${[[0, 'Non'], [1, 'Chaque jour ouvré'], [7, 'Chaque semaine']].map(([v, t]) => `<button data-act="tn-rep" data-n="${v}" aria-pressed="${(n.rep || 0) === v}">${t}</button>`).join('')}</div></div>
  </div><div class="row"><span class="spacer"></span><button class="btn ghost" data-act="tn-cancel">Annuler</button><button class="btn pri" data-act="tn-ok">Ajouter</button></div></section>`;
}
function absRanges(list) { const out = []; for (const d of [...new Set(list)].sort()) { const l = out[out.length - 1]; if (l && addD(l[1], 1) === d) l[1] = d; else out.push([d, d]); } return out; }
function vEquipe() {
  const eq = equipe(); if (!eq.length || !canTeam()) return '';
  return `<details class="card"${S.eqOpen ? ' open' : ''} id="eqbox"><summary><h3 style="display:inline">Équipe et durées standard</h3></summary>
    <div class="eq">${(S.cat.equipe || []).map((a, i) => !a ? '' : `<div class="eqr"><span class="av" style="--ac:${esc(a.coul || '#777')}">${esc(tInit(a.nom))}</span>
      <label class="fld"><span class="l">Nom</span><span class="in"><input data-k="cat||equipe.${i}.nom" data-t="s" data-rr="1" value="${esc(a.nom || '')}"></span></label>
      <label class="fld"><span class="l">Heures / semaine</span><span class="in"><input data-k="cat||equipe.${i}.h" data-t="n" data-rr="1" inputmode="decimal" value="${esc(String(a.h ?? 35).replace('.', ','))}"><i>h</i></span></label>
      <div class="fld"><span class="l">Jours travaillés</span><div class="seg">${JOURS1.map((j, k) => `<button data-act="eq-j" data-i="${i}" data-n="${k}" aria-pressed="${(a.jours || [0, 1, 2, 3, 4]).includes(k)}" aria-label="${['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][k]}">${j}</button>`).join('')}</div></div>
      <div class="fld"><span class="l">Couleur</span><div class="sw">${T_PAL.map(c => `<button class="swc${a.coul === c ? ' on' : ''}" style="background:${c}" data-act="eq-c" data-i="${i}" data-v="${c}" aria-label="Couleur ${c}"></button>`).join('')}</div></div>
      <div class="fld abs"><span class="l">Absent</span><div class="row" style="gap:6px;flex-wrap:wrap;align-items:end"><label class="fld" style="gap:2px"><span class="l">du</span><span class="in" style="width:auto"><input type="date" id="eq-abs-${i}"></span></label><label class="fld" style="gap:2px"><span class="l">au</span><span class="in" style="width:auto"><input type="date" id="eq-abs2-${i}"></span></label><button class="btn sm" data-act="eq-abs" data-i="${i}">Ajouter</button></div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${absRanges((a.abs || []).filter(d => d >= addD(TODAY, -7))).map(([x, y]) => `<button class="chip" data-act="eq-unabs" data-i="${i}" data-v="${x}" data-w="${y}" title="Retirer">${esc(fmtD(x).slice(0, 5))}${x === y ? '' : ' → ' + esc(fmtD(y).slice(0, 5))} ×</button>`).join('')}</div></div>
      <button class="btn sm ghost" data-act="eq-del" data-i="${i}">Retirer</button></div>`).join('')}
      <div class="row"><button class="btn" data-act="t-addag">Ajouter une personne</button></div>
      <h4>Durée standard des tâches du planning</h4><div class="fields">${Object.keys(T_DUR).map(k => `<label class="fld"><span class="l">${esc(codeName(k))}</span><span class="in"><input data-k="cat||tDur.${k}" data-t="n" data-rr="1" inputmode="decimal" value="${esc(String(tDur(k)).replace('.', ','))}"><i>h</i></span></label>`).join('')}</div>
      <p class="note">Brassage : par jour de brassage (1 batch). Chaque tâche garde sa propre durée si tu la modifies dans la liste.</p></div></details>`;
}
function ensureCat() { if (!S.cat) S.cat = {}; if (!Array.isArray(S.cat.equipe)) S.cat.equipe = []; if (!Array.isArray(S.cat.cuves)) S.cat.cuves = []; return S.cat; }
function addAgent(nom, coul) { const c = ensureCat(); let id = normN(nom).replace(/ /g, '-') || 'agent'; while (c.equipe.some(a => a?.id === id)) id += '-2'; c.equipe.push({ id, nom, h: 35, jours: [0, 1, 2, 3, 4], coul: coul || T_PAL[c.equipe.length % T_PAL.length], abs: [] }); }
/* répartition : chaque tâche libre va à la personne la moins chargée ce jour-là (en % de sa disponibilité), le brassage en priorité */
function autoAssign() {
  const days = Array.from({ length: 7 }, (_, i) => addD(S.tStart, i)), list = tachesDe(days[0], days[6]), eq = equipe(); if (!eq.length) return;
  const { res } = tCharge(list, days), before = {}, touched = [];
  const todo = list.filter(t => !t.as.length && !t.fait).sort((x, y) => x.d.localeCompare(y.d) || y.h - x.h);
  for (const t of todo) {
    const cand = eq.filter(a => res[a.id].pj[t.d]?.cap > 0); if (!cand.length) continue;
    const sc = a => { const x = res[a.id]; return Math.max(0, (x.pj[t.d].h + t.h) / x.pj[t.d].cap - 1) * 10 + (x.h + t.h) / Math.max(1, x.cap); }; cand.sort((a, b) => sc(a) - sc(b));
    const a = cand[0]; before[t.id] = S.taches[t.id] ? clone(S.taches[t.id]) : null;
    const o = t.auto ? tacheObj(t) : S.taches[t.id]; o.as = [a.id]; delete o.a; res[a.id].pj[t.d].h += t.h; res[a.id].h += t.h; queue('tache', t.id); touched.push(t.id);
  }
  render();
  toast(touched.length ? `${touched.length} tâche${touched.length > 1 ? 's' : ''} attribuée${touched.length > 1 ? 's' : ''}` : 'Aucune tâche à attribuer (personne disponible ces jours-là ?)', touched.length ? () => { for (const id of touched) { if (before[id]) S.taches[id] = before[id]; else if (S.taches[id]) { S.taches[id].as = []; } queue('tache', id); } render(); } : null);
}
function todoClick(a, d, b) {
  const findT = id => { const days = Array.from({ length: 7 }, (_, i) => addD(S.tStart, i)); return tachesDe(days[0], days[6]).find(t => t.id === id); };
  switch (a) {
    case 'twk': S.tStart = +d.n ? addD(S.tStart, +d.n) : monday(TODAY); render(); return true;
    case 'todo-goplan': go('planning', { start: addD(monday(d.d), -7) }); return true;
    case 't-flt': S.tFlt = d.v; render(); return true;
    case 't-seed': addAgent('Thomas', '#A4561A'); addAgent('Erwan', '#2F6FB0'); queue('cat'); render(); return true;
    case 't-addag': { addAgent('Nouvelle personne'); S.eqOpen = true; queue('cat'); render(); return true; }
    case 't-new': S.tNew = { d: S.tStart <= TODAY && TODAY <= addD(S.tStart, 6) ? TODAY : S.tStart, h: 1, a: S.tFlt && S.tFlt !== 'all' && S.tFlt !== 'none' ? S.tFlt : '', rep: 0 }; render(); setTimeout(() => $('#tn-titre')?.focus(), 30); return true;
    case 'tn-cancel': S.tNew = null; render(); return true;
    case 'tn-rep': S.tNew.titre = $('#tn-titre')?.value || ''; S.tNew.rep = +d.n; render(); return true;
    case 'tn-ok': {
      const titre = ($('#tn-titre')?.value || '').trim(); if (!titre) { toast('Donne un nom à la tâche'); return true; }
      if (!($('#tn-a')?.value || '')) { toast('Attribue la tâche à une personne'); $('#tn-a')?.focus(); return true; }
      const d0 = $('#tn-d')?.value || TODAY, hh = parseNum($('#tn-h')?.value) ?? 1, ag = $('#tn-a')?.value || '', cu = $('#tn-c')?.value || '', note = $('#tn-note')?.value || '', lotSel = $('#tn-lot')?.value || '', rep = S.tNew.rep || 0;
      const dates = rep === 1 ? Array.from({ length: 28 }, (_, i) => addD(d0, i)).filter(x => wd(x) < 5) : rep === 7 ? Array.from({ length: 8 }, (_, i) => addD(d0, i * 7)) : [d0];
      const ids = []; for (const x of dates) { const id = 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); S.taches[id] = { t: 'm', titre, d: x, h: hh, as: ag ? [ag] : [], cuve: cu, lot: lotSel, note, fait: false }; queue('tache', id); ids.push(id); }
      S.tNew = null; render(); toast(dates.length > 1 ? `${dates.length} tâches ajoutées (${rep === 1 ? '4 semaines' : '8 semaines'})` : 'Tâche ajoutée', () => { for (const id of ids) { delete S.taches[id]; delDoc('tache', id); } render(); }); return true;
    }
    case 't-done-home': { const t = tachesDe(addD(TODAY, -365), TODAY).find(x => x.id === d.id); if (!t) return true; const o = t.auto ? tacheObj(t) : S.taches[d.id]; o.fait = !o.fait; if (o.fait) o.faitLe = new Date().toISOString(); queue('tache', d.id); render(); return true; }
    case 't-done': { const t = findT(d.id); if (!t) return true; const o = t.auto ? tacheObj(t) : S.taches[t.id]; o.fait = !o.fait; if (o.fait) o.faitLe = new Date().toISOString(); queue('tache', t.id); render(); return true; }
    case 't-as': { const t = findT(d.id); if (!t) return true; const o = t.auto ? tacheObj(t) : S.taches[t.id]; const cur = asOf(o); if (!cur.includes(d.a) && isAbs(equipe().find(x => x.id === d.a), t.d)) { toast(`${equipe().find(x => x.id === d.a)?.nom || 'Cette personne'} est absent(e) le ${fmtD(t.d)}`); return true; } o.as = cur.includes(d.a) ? cur.filter(x => x !== d.a) : [...cur, d.a]; delete o.a; queue('tache', t.id); render(); return true; }
    case 't-del': { const o = S.taches[d.id]; if (!o) return true; const bk = clone(o); delete S.taches[d.id]; delDoc('tache', d.id); render(); toast('Tâche supprimée', () => { S.taches[d.id] = bk; queue('tache', d.id); render(); }); return true; }
    case 't-auto': autoAssign(); return true;
    case 'eq-j': { const ag = S.cat.equipe[+d.i]; const js = new Set(ag.jours || [0, 1, 2, 3, 4]); js.has(+d.n) ? js.delete(+d.n) : js.add(+d.n); ag.jours = [...js].sort(); queue('cat'); S.eqOpen = true; render(); return true; }
    case 'eq-c': S.cat.equipe[+d.i].coul = d.v; queue('cat'); S.eqOpen = true; render(); return true;
    case 'eq-abs': { const v = $('#eq-abs-' + d.i)?.value; if (!v) { toast('Choisis la date de début'); return true; } let w = $('#eq-abs2-' + d.i)?.value || v; if (w < v) { toast('La date de fin précède le début'); return true; } if (diffD(w, v) > 366) w = addD(v, 366); const ag = S.cat.equipe[+d.i], ds = []; for (let x = v; x <= w; x = addD(x, 1)) ds.push(x); ag.abs = [...new Set([...(ag.abs || []), ...ds])]; queue('cat'); S.eqOpen = true; render(); return true; }
    case 'eq-unabs': { const ag = S.cat.equipe[+d.i]; ag.abs = (ag.abs || []).filter(x => x < d.v || x > (d.w || d.v)); queue('cat'); S.eqOpen = true; render(); return true; }
    case 'eq-del': { const bk = clone(S.cat.equipe); const ag = S.cat.equipe[+d.i]; S.cat.equipe.splice(+d.i, 1); queue('cat'); S.eqOpen = true; render(); toast(`${ag?.nom || 'Personne'} retiré·e de l’équipe (ses tâches redeviennent non attribuées)`, () => { S.cat.equipe = bk; queue('cat'); render(); }); return true; }
  }
  return false;
}

function vCouts() {
  const rows = Object.entries(S.lots).map(([id, l]) => ({ id, l, c: calc(l) })).filter(r => r.c.volCond);
  const s = S.sort, key = { date: r => r.l.date || '', lot: r => r.l.lot, recette: r => r.l.recette, vol: r => r.c.volCond, mat: r => r.c.mat, droits: r => r.c.droits, emb: r => r.c.emb, htdi: r => r.c.htdi, mpl: r => r.c.mat / (r.c.vfv || 1) }[s.k];
  rows.sort((a, b) => { const x = key(a), y = key(b); return (x > y ? 1 : x < y ? -1 : 0) * s.d; });
  const V = rows.reduce((a, r) => a + r.c.volCond, 0), M = rows.reduce((a, r) => a + r.c.mat, 0), D = rows.reduce((a, r) => a + r.c.droits, 0), E = rows.reduce((a, r) => a + r.c.emb, 0);
  const byR = new Map(); for (const r of rows) { const k = r.l.recette || '—'; const e = byR.get(k) || { v: 0, c: 0, n: 0 }; e.v += r.c.volCond; e.c += r.c.htdi * r.c.volCond; e.n++; byR.set(k, e); }
  const br = [...byR.entries()].map(([k, e]) => ({ k, v: e.c / e.v, n: e.n })).sort((a, b) => b.v - a.v);
  const mx = Math.max(...br.map(b => b.v), 1);
  const th = (k, t, r = '') => `<th class="${r}"><button data-act="sort" data-k="${k}">${t}${s.k === k ? (s.d > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
  return `<div class="row"><h2>Coûts de production</h2><span class="spacer"></span><button class="btn" data-act="csv-couts">Exporter</button></div>
    <div class="kpis">
      <div class="kpi"><div class="k">Volume conditionné</div><div class="v">${f(V, 0)} <small>L</small></div></div>
      <div class="kpi"><div class="k">Coût matière</div><div class="v">${eur(M, 0)}</div></div>
      <div class="kpi"><div class="k">Droits d’accise</div><div class="v">${eur(D, 0)}</div></div>
      <div class="kpi"><div class="k">Emballage</div><div class="v">${eur(E, 0)}</div></div>
      <div class="kpi"><div class="k">€ / L HTDI moyen</div><div class="v">${V ? f((M + D + E) / V, 2) : '—'}</div></div>
      <div class="kpi"><div class="k">Lots conditionnés</div><div class="v">${rows.length}</div></div>
    </div>
    <div class="grid2" style="align-items:start">
      <section class="card"><h3>€ / L HTDI par recette <small>moyenne pondérée par le volume</small></h3>
        <div style="display:flex;flex-direction:column;gap:6px">${br.map(b => `<div style="display:grid;grid-template-columns:minmax(0,150px) minmax(0,1fr) 54px;gap:8px;align-items:center;font-size:13px"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(b.k)}">${esc(b.k)}</span><span style="height:12px;border-radius:3px;background:${beerCol(b.k)};box-shadow:inset 0 0 0 1px rgb(0 0 0 / .15);width:${(b.v / mx * 100).toFixed(1)}%"></span><span class="num" style="text-align:right">${f(b.v, 2)}</span></div>`).join('')}</div>
      </section>
      ${vCatalogue()}
    </div>
    <div class="tbl-wrap"><table><thead><tr>${th('lot', 'Lot')}${th('recette', 'Recette')}${th('date', 'Date')}${th('vol', 'Vol. cond.', 'r')}${th('mat', 'Matière', 'r')}${th('droits', 'Droits', 'r')}${th('emb', 'Emballage', 'r')}${th('htdi', '€/L HTDI', 'r')}<th class="r">Marges</th></tr></thead><tbody>
      ${rows.map(r => { const ms = fmts().map(fm => ({ fm, u: r.c.units[fm.k] })).filter(x => x.u?.mp != null);
        return `<tr class="click" data-act="golot" data-id="${esc(r.id)}"><td class="mono">${esc(r.l.lot)}</td><td>${bdot(beerCol(r.l.recette))}${esc(r.l.recette)}</td><td>${fmtD(r.l.date)}</td><td class="num">${f(r.c.volCond, 0)}</td><td class="num">${eur(r.c.mat, 0)}</td><td class="num">${eur(r.c.droits, 0)}</td><td class="num">${eur(r.c.emb, 0)}</td><td class="num"><b>${f(r.c.htdi, 2)}</b></td><td class="r">${ms.map(x => `<span class="badge ${margeCls(x.fm.fam, x.u.mp)}" title="${esc(x.fm.label)}">${pct(x.u.mp)}</span>`).join(' ') || '—'}</td></tr>`; }).join('')}
    </tbody></table></div>`;
}
function vCatalogue() {
  const t = S.catTab, cats = [['grains', 'Céréales'], ['houblons', 'Houblons'], ['levures', 'Levures'], ['autres', 'Autres'], ['params', 'Emballage et taxes']];
  let body = '';
  if (!S.cat) body = `<div class="empty">Catalogue non chargé.</div>`;
  else if (t === 'params') {
    const k = ['cat', ''];
    body = `<div class="fields">${fld(k, 'params.accise', 'Accise', '€/hl/% vol')}${fld(k, 'params.pertes', 'Pertes par défaut', 'L')}${fld(k, 'params.etiq', 'Étiquette', '€')}
      ${fld(k, 'params.margeFutVert', 'Fûts : vert si marge ≥', '0-1')}${fld(k, 'params.margeFutRouge', 'Fûts : rouge si <', '0-1')}${fld(k, 'params.margeCdtVert', 'Canettes/bout. : vert ≥', '0-1')}${fld(k, 'params.margeCdtRouge', 'Canettes/bout. : rouge <', '0-1')}
      ${fmts().filter(fm => fm.k !== 'vrac').map(fm => fld(k, `formats.${fmts().indexOf(fm)}.pu`, fm.label, '€ / u.')).join('')}</div>
      <div class="note">Accise 2026, brasseries ≤ 200 000 hl/an : 4,12 €/hl/% vol (douane.gouv.fr).</div>`;
  } else {
    const list = (S.cat[t] || []).map((it, i) => ({ it, i })).filter(x => !S.catQ || normN(x.it.n).includes(normN(S.catQ)));
    const extra = t === 'houblons' ? [['type', 'Type', 's'], ['f', '×T90', 'n'], ['aa', 'α %', 'n']] : t === 'grains' ? [['ebc', 'EBC', 'n']] : t === 'autres' ? [['u', 'Unité', 's']] : [];
    body = `<div class="row"><span class="in" style="flex:1"><input id="catq" placeholder="Chercher" value="${esc(S.catQ)}" autocomplete="off"></span><button class="btn sm" data-act="catadd">+ Ajouter</button></div>
      <div class="tbl-wrap" style="max-height:420px;overflow:auto"><table><thead><tr><th>Nom</th><th class="r">Prix (€)</th>${extra.map(e => `<th class="r">${e[1]}</th>`).join('')}</tr></thead><tbody>
      ${list.map(({ it, i }) => `<tr><td style="min-width:180px"><span class="in" style="min-height:34px"><input data-k="cat||${t}.${i}.n" data-t="s" value="${esc(it.n)}" style="padding:4px 8px;font-size:14px" aria-label="Nom"></span></td>
        <td class="r"><span class="in" style="min-height:34px;width:96px;margin-left:auto;${num(it.p) ? '' : 'border-color:var(--bad)'}"><input inputmode="decimal" data-k="cat||${t}.${i}.p" data-t="n" value="${it.p == null ? '' : String(it.p).replace('.', ',')}" style="padding:4px 8px;font-size:14px;text-align:right" aria-label="Prix"></span></td>
        ${extra.map(([k2, , ty]) => `<td class="r"><span class="in" style="min-height:34px;width:84px;margin-left:auto"><input ${ty === 'n' ? 'inputmode="decimal"' : ''} data-k="cat||${t}.${i}.${k2}" data-t="${ty}" value="${esc(it[k2] == null ? '' : String(it[k2]).replace('.', ','))}" style="padding:4px 8px;font-size:14px" aria-label="${k2}"></span></td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
      ${t === 'houblons' || t === 'grains' ? `<div class="note">${t === 'houblons' ? 'α % : acides alpha du lot (sur la fiche fournisseur).' : 'EBC : couleur du malt.'} Vide = valeur typique de la variété, utilisée pour estimer ${t === 'houblons' ? 'les IBU' : 'la couleur'}.</div>` : ''}
      <div class="note">Un prix modifié ici s’applique aux nouvelles saisies. Les lots déjà brassés gardent le prix du jour où l’ingrédient a été saisi.</div>`;
  }
  return `<section class="card"><h3>Prix et paramètres</h3><div class="chips">${cats.map(([k, tt]) => `<button class="chip" data-act="cattab" data-t="${k}" aria-pressed="${t === k}">${tt}</button>`).join('')}</div>${body}</section>`;
}
