/* Production IBC · 12-vue-accueil.js — Vue Accueil */
'use strict';
/* ====================================================================== vue ACCUEIL */
const LONGD = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const SHORTD = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' });
const cdBadge = k => `<span class="cd ${k}">${k === 'Fruit' ? 'Fr' : k === 'purge' ? 'Pu' : esc(k)}</span>`;
const codeName = k => (CODES.find(c => c[0] === k) || [k, k])[1];
function agenda(from, to) {
  const out = [];
  for (const [id, p] of cuvesSorted()) {
    const days = Object.keys(p.jours || {}).filter(d => d >= from && d <= to && (p.jours[d].codes || []).length); if (!days.length) continue;
    const cs = cycles(p);
    for (const d of days) { const e = p.jours[d], c = cs.find(x => x.start <= d && d <= x.end) || null; out.push({ d, cuve: id, codes: e.codes, c, lot: c?.lot || '', nom: (c && (S.rec[c.rec]?.nom || c.label)) || e.note || '' }); }
  }
  return out.sort((a, b) => a.d.localeCompare(b.d) || a.cuve.localeCompare(b.cuve));
}
function lotFor(cuve, c) {
  const act = lotsSorted().filter(([, l]) => !['Terminé', 'Annulé'].includes(l.statut));
  const inWin = l => !c || !l.date || (l.date >= addD(c.start, -3) && l.date <= c.end);
  let hit = act.find(([, l]) => l.cuve === cuve && inWin(l));
  if (!hit && c) { const nm = normN(S.rec[c.rec]?.nom || c.label || ''); if (nm) hit = act.find(([, l]) => !l.cuve && l.date && normN(l.recette) === nm && inWin(l)); }
  return hit ? hit[0] : null;
}
function quickForm(id) {
  return `<div class="quick fields" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">
    ${cuveSelect(id, S.lots[id], fmCuveDefault(id))}
    <label class="fld"><span class="l">Date</span><span class="in"><input id="fm-d" type="date" value="${TODAY}"></span></label>
    <label class="fld"><span class="l">Densité</span><span class="in"><input id="fm-dens" inputmode="decimal" placeholder="1,012" enterkeyhint="done"><i>SG</i></span></label>
    <label class="fld"><span class="l">T° cuve</span><span class="in"><input id="fm-t" inputmode="decimal" enterkeyhint="done"><i>°C</i></span><span class="hint" id="fm-d20"></span></label>
    <label class="fld"><span class="l">pH</span><span class="in"><input id="fm-ph" inputmode="decimal" enterkeyhint="done"></span></label>
    <label class="fld" style="grid-column:span 2"><span class="l">Action / remarque</span><span class="in"><input id="fm-note" placeholder="Dry-hop, purge, cold crash…" autocomplete="off" enterkeyhint="done"></span></label>
    <div class="fld" style="justify-content:flex-end"><div class="row"><button class="btn pri" data-act="addferm" data-id="${esc(id)}">Ajouter</button><button class="btn ghost" data-act="quick" data-id="">Fermer</button></div></div>
  </div>`;
}
function vAccueil() {
  const todayTasks = tachesDe(TODAY, TODAY).filter(x => !x.fait), residualTasks = tachesDe(addD(TODAY, -365), addD(TODAY, -1)).filter(x => !x.fait), next = agenda(addD(TODAY, 1), addD(TODAY, 7));
  const lim = addD(TODAY, -60);
  const cours = lotsSorted().filter(([, l]) => l.statut === 'En brassage' || (l.statut === 'En fermentation' && l.date && l.date >= lim)).slice(0, 10);
  const task = t => {
    const lot = lotOfCycle(t.cuve, t.c), isB = t.codes.includes('B');
    const label = isB ? (lot ? 'Continuer le brassage' : 'Démarrer le brassage') : (lot ? 'Ouvrir le lot' : 'Voir le planning');
    return `<div class="task"><span class="codes">${t.codes.map(cdBadge).join('')}</span>
      <span class="tk">${bdot(beerCol(t.nom, t.c?.rec))}<b>${esc(t.cuve)}</b> · ${esc(t.nom || 'sans nom')}<small>${t.codes.map(codeName).join(' + ')}${lot ? ' · lot ' + esc(S.lots[lot].lot) : ''}${(() => { const ns = [...new Set(t.codes.flatMap(k => asOf(S.taches[tid(t.cuve, t.d, k)])))].map(x => agentOf(x)?.nom).filter(Boolean); return ns.length ? ' · ' + esc(ns.join(', ')) : ''; })()}</small></span>
      <span class="acts"><button class="btn sm${isB ? ' pri' : ''}" data-act="home-do" data-c="${esc(t.cuve)}" data-d="${t.d}">${label}</button></span></div>`;
  };
  const row = ([id, l]) => {
    const fm = (l.ferm || []).filter(x => num(x.dens)), last = fm[fm.length - 1], c = calc(l);
    const info = [l.date ? 'J+' + diffD(TODAY, l.date) : '', lotCuve(id), last ? `${sg(last.dens)} le ${fmtD(last.d).slice(0, 5)}` : (c.di ? 'DI ' + sg(c.di) : ''), last && c.pi ? 'AA ' + f((1 - plato(last.dens) / c.pi) * 100, 0) + ' %' : ''].filter(Boolean).join(' · ');
    return `<div class="task"><span class="pill ${statCls(l.statut)}">${l.statut === 'En brassage' ? 'Brassage' : 'Ferm.'}</span>
      <span class="tk">${bdot(beerCol(l.recette))}<b>${esc(l.lot)}</b> · ${esc(l.recette || 'sans recette')}<small>${esc(info) || '—'}</small></span>
      <span class="acts"><button class="btn sm" data-act="quick" data-id="${esc(id)}" aria-expanded="${S.quick === id}">+ Mesure</button><button class="btn sm" data-act="${l.statut === 'En brassage' ? 'open' : 'golot'}" data-id="${esc(id)}">Ouvrir</button></span>
      ${S.quick === id ? quickForm(id) : ''}</div>`;
  };
  const recapTask = x => {
    const lot = x.lot && S.lots[x.lot] ? S.lots[x.lot].lot : '', isB = x.auto && x.code === 'B';
    const action = x.auto ? `<button class="btn sm${isB ? ' pri' : ''}" data-act="home-do" data-c="${esc(x.cuve)}" data-d="${x.d}">${isB ? (lot ? 'Continuer le brassage' : 'Démarrer le brassage') : (lot ? 'Ouvrir le lot' : 'Voir le planning')}</button>` : '<button class="btn sm" data-act="view" data-v="todo">To-do</button>';
    const who = x.as.length ? ' · ' + esc(x.as.map(a => agentOf(a)?.nom || a).join(', ')) : ' · non attribuée';
    return `<div class="task"><span class="codes"><button class="tck" data-act="t-done-home" data-id="${esc(x.id)}" aria-pressed="false" aria-label="Marquer faite"></button>${x.auto ? x.code ? cdBadge(x.code) : '' : ''}</span><span class="tk">${x.auto ? `${bdot(beerCol(x.nom, x.code))}<b>${esc(x.cuve)}</b> · ${esc(x.nom || 'sans nom')}` : `<b>${esc(x.titre)}</b>${x.nom ? ' · ' + esc(x.nom) : ''}`}<small>${x.auto ? `${esc(codeName(x.code))}${lot ? ' · lot ' + esc(lot) : ''}` : `${f(x.h, 1)} h`}${who}${x.note ? ' · ' + esc(x.note) : ''}${x.d < TODAY ? ' · en retard du ' + esc(fmtD(x.d)) : ''}</small></span><span class="acts">${action}</span></div>`;
  };
  return `<div class="row"><h2>Aujourd’hui <span class="sub">${esc(LONGD.format(parseD(TODAY)))}</span></h2><span class="spacer"></span>
      <button class="btn" data-act="home-plan">Planifier un brassin</button><button class="btn pri" data-act="home-new">Nouveau lot</button></div>
    ${equipe().length ? vAFaireParPersonne(todayTasks, residualTasks, recapTask) : `<section class="card"><h3>À faire aujourd’hui <small>tâches non terminées</small></h3>
      ${todayTasks.length ? `<div class="tasks">${todayTasks.map(recapTask).join('')}</div>` : `<div class="note">Aucune tâche restante aujourd’hui.</div>`}
      ${residualTasks.length ? `<details class="card ferm-detail" open><summary><h3>Résidus en retard <small>${residualTasks.length} tâche${residualTasks.length > 1 ? 's' : ''}</small></h3></summary><div class="tasks">${residualTasks.map(recapTask).join('')}</div></details>` : ''}</section>`}
    ${vBackupAlert()}${vReady()}
    <div class="grid2" style="align-items:start">
      <section class="card"><h3>Lots en cours <small>brassés depuis 60 jours</small></h3>
        ${cours.length ? `<div class="tasks">${cours.map(row).join('')}</div>` : `<div class="note">Aucun lot en brassage ou en fermentation récente.</div>`}</section>
      <section class="card"><h3>Les 7 prochains jours</h3>
        ${next.length ? `<div class="tasks">${next.map(t => `<div class="task"><span class="when">${esc(SHORTD.format(parseD(t.d)))}</span><span class="tk">${bdot(beerCol(t.nom, t.c?.rec))}<b>${esc(t.cuve)}</b> · ${esc(t.nom || 'sans nom')}</span><span class="codes" style="justify-content:flex-end">${t.codes.map(cdBadge).join('')}</span></div>`).join('')}</div>` : `<div class="note">Rien de planifié sur les 7 prochains jours.</div>`}</section>
    </div>
    ${S.mode === 'local' ? `<div class="warnbox">Base partagée non configurée : les saisies faites ici restent sur cet appareil. Pour partager les données entre appareils, renseigne config.js (voir GUIDE).</div>` : ''}`;
}
function homeDo(cuve, d) {
  const p = S.plan[cuve]; if (!p) return; const e = p.jours?.[d] || { codes: [] };
  const c = cycles(p).find(x => x.start <= d && d <= x.end) || null, lot = lotOfCycle(cuve, c);
  if ((e.codes || []).includes('B')) {
    if (lot) { const nb = S.lots[lot].nb || 1; go('brassage', { cur: lot, batch: Math.max(0, Math.min(nb - 1, c ? diffD(d, c.start) : 0)), step: 'eau', newLot: null }); }
    else go('brassage', { newLot: { lot: nextLotNo(), rec: c?.rec || '', nom: c && !c.rec ? (c.label || '') : '', date: TODAY, cuve, nb: c?.nb || 1 } });
    return;
  }
  if (lot) go('lots', { sel: lot, lotOpen: true }); else go('planning', { start: monday(d) });
}

/* « À faire » de l'accueil réparti par personne de l'équipe (le compte connecté en premier), puis les tâches non attribuées.
   Une tâche attribuée à deux personnes apparaît chez chacune ; les retards sont rangés sous les tâches du jour, avec leur date. */
function vAFaireParPersonne(today, late, recapTask) {
  const me = meAgent(), eq = [...equipe()].sort((a, b) => (b === me) - (a === me));
  const groupes = [...eq.map(a => ({ a, f: x => x.as.includes(a.id) })), { a: null, f: x => !x.as.length }];
  const h = x => x.reduce((s, t) => s + (num(t.h) || 0), 0);
  const carte = ({ a, f: pred }) => {
    const td = today.filter(pred), lt = late.filter(pred), n = td.length + lt.length;
    if (!a && !n) return '';
    const abs = a && isAbs(a, TODAY);
    return `<section class="card afp${a && a === me ? ' moi' : ''}${n ? '' : ' vide'}"><h3><span class="av" style="--ac:${esc(a?.coul || '#9AA39B')}">${esc(a ? tInit(a.nom) : '?')}</span>${esc(a ? a.nom : 'Non attribuées')}${a && a === me ? ' <span class="afp-moi">(toi)</span>' : ''}
      <small>${n ? `${n} tâche${n > 1 ? 's' : ''} · ${f(h([...td, ...lt]), 1)} h` : 'rien à faire'}${abs ? ' · absent aujourd’hui' : ''}</small></h3>
      ${td.length ? `<div class="tasks">${td.map(recapTask).join('')}</div>` : n ? '' : '<div class="note">Aucune tâche aujourd’hui.</div>'}
      ${lt.length ? `<div class="sub afp-retard">En retard · ${lt.length}</div><div class="tasks">${lt.map(recapTask).join('')}</div>` : ''}
      ${!a && n && canTeam?.() ? '<div class="row"><span class="spacer"></span><button class="btn sm" data-act="view" data-v="todo">Attribuer dans To-do</button></div>' : ''}</section>`;
  };
  const tot = today.length + late.length;
  return `<div class="row afp-t"><h3 style="margin:0">À faire <small>${tot ? `${tot} tâche${tot > 1 ? 's' : ''} non terminée${tot > 1 ? 's' : ''}, par personne` : 'tout est fait'}</small></h3></div>
    <div class="afp-grid">${groupes.map(carte).join('')}</div>`;
}
