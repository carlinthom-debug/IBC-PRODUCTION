/* Production IBC · 21-interactions.js — Clics et saisies (tous les data-act) */
'use strict';
/* ====================================================================== interactions */
const s_keepTab = () => S.bTab; /* changer de lot garde l'onglet ouvert (fermentation, qualité) */
function parseNum(s) { s = String(s).trim().replace(/\s/g, '').replace(',', '.'); if (s === '') return null; const v = parseFloat(s); return isFinite(v) ? v : null; }
document.addEventListener('input', e => { if (e.target.id !== 'fm-dens' && e.target.id !== 'fm-t') return; const h = document.getElementById('fm-d20'); if (!h) return; const d = parseNum($('#fm-dens')?.value), t = parseNum($('#fm-t')?.value), dd = d && d > 900 ? d / 1000 : d && d < 2 ? d : null, c = dens20(dd, t); h.textContent = c && t !== null && Math.abs(t - 20) >= 1 ? `≈ ${sg(c)} à 20 °C` : ''; });
app.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'recq') { S.rq = el.value; const n = $('#reclist'); if (n) n.innerHTML = recRows(recsFiltered()); return; }
  if (el.id === 'lotq') { S.q = el.value; const n = $('#lotlist'); if (n) n.innerHTML = lotRows(lotsFiltered()); return; }
  if (el.id === 'catq') { S.catQ = el.value; clearTimeout(S.qt); S.qt = setTimeout(() => { const pos = el.selectionStart; render(); const n = $('#catq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 250); return; }
  if (el.id === 'lotpick') { S.cur = el.value; S.batch = 0; S.bTab = s_keepTab(); S.step = 'eau'; S.confirm = null; syncHash(false); render(); return; }
  if (el.dataset.act === 'assign') { const p = S.plan[el.dataset.c]; if (!p) return; p.recettes = p.recettes || {}; p.recettes[el.dataset.d] = el.value; queue('plan', el.dataset.c); render(); return; }
  if (el.dataset.act === 't-h') { const days = Array.from({ length: 7 }, (_, i) => addD(S.tStart, i)), t = tachesDe(days[0], days[6]).find(x => x.id === el.dataset.id); if (!t) return; const o = t.auto ? tacheObj(t) : S.taches[t.id]; o.h = parseNum(el.value); queue('tache', t.id); clearTimeout(S.tht); S.tht = setTimeout(() => { const pos = el.selectionStart, id = el.dataset.id; render(); const n = document.querySelector(`[data-act="t-h"][data-id="${CSS.escape(id)}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { /* */ } } }, 700); return; }
  if (el.dataset.act === 't-hide') { S.tHide = el.checked; render(); return; }
  if (el.dataset.fermenterCap) { const c = ensureCuveConfig(el.dataset.fermenterCap); c.cap = parseNum(el.value); if (S.plan[c.id]) S.plan[c.id].cap = c.cap; queue('cat'); if (S.plan[c.id]) queue('plan', c.id); return; }
  if (el.id === 'eauq') { S.eauQ = el.value; const tb = $('#eautb'); if (tb) tb.innerHTML = eauRows(S.eauQ); return; }
  if (el.id === 'traceq') { S.tq = el.value; clearTimeout(S.tqt); S.tqt = setTimeout(() => { const pos = el.selectionStart; render(); const n = $('#traceq'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { /* */ } } }, 250); return; }
  if (!el.dataset.k) return;
  const [kind, id, path] = el.dataset.k.split('|'); const o = objOf(kind, id); if (!o) return;
  const v = el.dataset.t === 'n' ? parseNum(el.value) : (el.value === '' ? (el.dataset.t === 's' ? '' : null) : el.value);
  setP(o, path, v);
  if (kind === 'rec' && TGT_PATHS.includes(path)) { recEditing = path; if (o.autoT) delete o.autoT[path]; }
  if (el.dataset.cat && path.endsWith('.n') && kind === 'lot') { const it = catItem(el.dataset.cat, v); setP(o, path.slice(0, -2) + '.pu', it && num(it.p) ? it.p : null); const lp = path.slice(0, -2) + '.lf'; if (!getP(o, lp)) { const lf = lastLf(v, id); if (lf) setP(o, lp, lf); } }
  queue(kind, id);
  if (kind === 'cat') indexCat();
  if (el.tagName === 'SELECT' && path === 'statut') { render(); return; }
  refreshCalcs();
});
document.addEventListener('toggle', e => { if (e.target.id === 'eaud') S.eauOpen = e.target.open; if (e.target.id === 'eaur') S.eauResOpen = e.target.open; }, true);
app.addEventListener('focusout', e => {
  if (!recEditing || recRender) return; recEditing = null;
  const r = S.view === 'recettes' ? S.rec[S.rsel] : null; if (r && recAutoSync(r)) { queue('rec', S.rsel); setTimeout(refreshCalcs, 0); }
});
app.addEventListener('click', e => {
  if (S.view !== 'todo') return;
  const row = e.target.closest('.trow.todo-draggable');
  if (row && !e.target.closest('button,input,select,textarea')) { S.todoSel = row.dataset.todoTask; S.todoTargetDate = row.dataset.todoSource; render(); return; }
  const day = e.target.closest('[data-todo-day]');
  if (day && !e.target.closest('.trow')) { S.todoTargetDate = day.dataset.todoDay; render(); }
});
document.addEventListener('click', async e => {
  if (S.menu && !e.target.closest('#menu,[data-act="menu"]')) { S.menu = false; renderMenu(); }
  const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT') return;
  if (S.noClick && Date.now() - S.noClick < 400 && b.dataset.act === 'cell') return;
  const a = b.dataset.act, d = b.dataset;
  const L = S.lots[S.cur];
  if (todoClick(a, d, b)) return;
  switch (a) {
    case 'view': go(d.v, { lotOpen: false }); return;
    case 'view-recettes': go('recettes'); return;
    case 'view-stock': go('stock'); return;
    case 'stk-new': S.stk = { kind: d.k, d: TODAY, lignes: [], msg: '', raw: '' }; render(); return;
    case 'stk-flt': S.stkF = d.v; render(); return;
    case 'stk-add': stkSync(); S.stk.lignes.push({ n: '', cls: 'cereales', q: null, u: 'kg', lot: '', ddm: '', pu: null }); render(); return;
    case 'stk-rm': stkSync(); S.stk.lignes.splice(+d.i, 1); render(); return;
    case 'stk-reparse': { stkSync(); const r = docParse(docRowsFromText(S.stk.raw), S.stk.kind); stkApply(r); render(); return; }
    case 'stk-save': stkSave(); return;
    case 'stk-del': { const o = S.taches[d.id]; if (!o) return; delete S.taches[d.id]; delDoc('tache', d.id); render(); toast('Document supprimé', () => { S.taches[d.id] = o; queue('tache', d.id); render(); }); return; }
    case 'stk-count': { const x = stkItems().find(i => i.k === d.k); if (!x) return; const v = window.prompt(`Quantité comptée de « ${x.n} » (${x.u || 'unité'}) :`, x.stock !== null ? String(Math.round(x.stock * 10) / 10) : ''); const q = stkTxt(v); if (v === null || q === null) return;
      const id = 'stk-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); S.taches[id] = { t: 's', kind: 'inv', d: TODAY, titre: 'Inventaire', fourn: '', ref: '', src: 'comptage', lignes: [{ n: x.n, cls: x.cls, q, u: x.u || '', lot: '', ddm: '', pu: null }] }; queue('tache', id); render(); toast('Inventaire enregistré'); return; }
    case 'view-lots': go('lots'); return;
    case 'view-couts': go('couts'); return;
    case 'big': setBig(!S.big); return;
    case 'stp': doStep(b); return;
    case 'tmr-start': startTimer(d.id, +d.b, d.k); return;
    case 'tmr': timerAct(d.id, d.a); return;
    case 'tmr-open': { const [lid, bi] = d.id.split('|'); go('brassage', { cur: lid, batch: +bi, newLot: null }); return; }
    case 'cc-note': noteCC(d.id); return;
    case 'print': printFiche(d.id); return;
    case 'menu': S.menu = !S.menu; renderMenu(); return;
    case 'backup': S.menu = false; renderMenu(); backup(); return;
    case 'bk-open': S.menu = false; renderMenu(); S.bkv = true; loadBackups(); return;
    case 'audit-open': S.menu = false; renderMenu(); S.audit = true; loadAudit(); return;
    case 'users': S.menu = false; renderMenu(); S.usv = true; loadUsers(); return;
    case 'u-add': { const em = ($('#u-email')?.value || '').trim(); if (!em) { toast('Indique une adresse e-mail'); return; } setUser(em, $('#u-nom')?.value || '', $('#u-role')?.value || 'assistant'); return; }
    case 'u-del': { const em = d.email; if (S.confirmDel !== em) { S.confirmDel = em; toast(`Retirer ${em} ? Touche « Retirer » une 2e fois pour confirmer`); return; } S.confirmDel = null; S.sb.rpc('ibc_membre_suppr', { p_email: em }).then(r => { if (r.error) toast(r.error.message); else { auditEvent('member_remove', 'membres/' + em, { email: em }); toast(`${em} retiré : son accès sera refusé au prochain appel`); loadUsers(); } }); return; }
    case 'bk-dl': getBackup(d.p, false); return;
    case 'bk-rs': getBackup(d.p, true); return;
    case 'import': S.menu = false; renderMenu(); $('#impfile').click(); return;
    case 'imp-ok': applyImport(); return;
    case 'install': S.menu = false; renderMenu(); S.inst = true; render(); return;
    case 'login': supaLogin(($('#lg-email')?.value || '').trim(), $('#lg-pw')?.value || ''); return;
    case 'logout': S.menu = false; renderMenu(); supaLogout(); return;
    case 'qr': S.menu = false; renderMenu(); qrSheet(); return;
    case 'push': S.menu = false; renderMenu(); pushToggle(); return;
    case 'inst-go': { const p = deferredInstall; deferredInstall = null; S.inst = false; render(); try { await p?.prompt(); } catch (err) { /* refusé */ } return; }
    case 'undo': { const fn = undoFn; undoFn = null; $('#toast').hidden = true; if (fn) fn(); return; }
    case 'step': setStep(d.s); return;
    case 'rsel': { const nw = window.innerWidth < 980; S.rsel = d.id; S.recOpen = true; S.confirm = null; S.rnew = null; syncHash(nw); render(); if (nw) window.scrollTo(0, 0); return; }
    case 'rback': S.recOpen = false; syncHash(false); render(); return;
    case 'rnew': S.rnew = { nom: '', from: '' }; S.recOpen = false; render(); $('#rn-nom')?.focus(); return;
    case 'eau-mode': { const P = S.cat.params = S.cat.params || {};
      if (d.v === 'manuel') { P.eau_res = P.eau_res || {}; const cur = eauRes(); for (const k in cur) P.eau_res[k] = Math.round(cur[k] * 10) / 10; P.eau_res_manuel = true; }
      else delete P.eau_res_manuel;
      queue('cat'); render(); toast(d.v === 'manuel' ? 'Eau du réseau : saisie manuelle' : 'Eau du réseau : automatique'); return; }
    case 'eau-viser': { const r = S.rec[S.rsel], x = EAU_STYLES[+d.i]; if (!r || !x) return; r.cible = r.cible || {}; r.cible.eau = r.cible.eau || {};
      for (const k in x.ion) { const m = eauMid(x.ion[k]); if (m != null) r.cible.eau[k] = Math.round(m * 10) / 10; }
      queue('rec', S.rsel); render(); toast(`Profil visé : ${x.n}`); return; }
    case 'rauto': { const r = S.rec[d.id]; if (!r) return;
      const man = TGT_PATHS.filter(p => { const v = getP(r, p); return v != null && v !== '' && !r.autoT?.[p]; });
      if (man.length && !confirm(`Remplacer ${man.length} cible${man.length > 1 ? 's' : ''} saisie${man.length > 1 ? 's' : ''} à la main par le calcul automatique ?`)) return;
      for (const p of TGT_PATHS) setP(r, p, null); r.autoT = {}; recAutoSync(r); queue('rec', d.id); render(); toast('Cibles recalculées d’après la recette'); return; }
    case 'rdup': { const r = S.rec[d.id]; S.rnew = { nom: (r?.nom || '') + ' (copie)', from: d.id }; S.recOpen = false; syncHash(false); render(); window.scrollTo(0, 0); $('#rn-nom')?.focus(); return; }
    case 'rn-cancel': S.rnew = null; render(); return;
    case 'rn-ok': recCreate(); return;
    case 'rdel': S.confirm = { type: 'delrec', id: d.id }; render(); return;
    case 'rbrew': go('brassage', { newLot: { lot: nextLotNo(), rec: d.id, nom: '', date: TODAY, cuve: '', nb: 1 } }); return;
    case 'rplan': go('planning', { addBrew: { c: cuvesSorted()[0]?.[0] || '', d: TODAY, r: d.id, nb: 1 } }); return;
    case 'raddrow': { const r = S.rec[d.id]; if (!r) return; (r[d.p] = r[d.p] || []).push({ n: '', q: null }); reRecPart(d.id, d.p); [...app.querySelectorAll('input[data-k]')].find(n => n.dataset.k === `rec|${d.id}|${d.p}.${r[d.p].length - 1}.n`)?.focus(); return; }
    case 'rdelrow': {
      const id = d.id, p = d.p, i = +d.i, a = S.rec[id]?.[p]; if (!a) return; const [gone] = a.splice(i, 1); queue('rec', id); reRecPart(id, p);
      if (gone && (gone.n || num(gone.q) !== null)) toast(`Ligne retirée${gone.n ? ' : ' + gone.n : ''}`, () => { const b = S.rec[id]?.[p]; if (!b) return; b.splice(Math.min(i, b.length), 0, gone); queue('rec', id); reRecPart(id, p); });
      return;
    }
    case 'stepgo': stepGo(+d.n); return;
    case 'copyb': copyBatch1(); return;
    case 'quick': S.quick = S.quick === d.id ? null : (d.id || null); render(); if (S.quick) $('#fm-dens')?.focus(); return;
    case 'home-do': homeDo(d.c, d.d); return;
    case 'home-new': go('brassage', { newLot: { lot: nextLotNo(), rec: '', nom: '', date: TODAY, cuve: '', nb: 1 } }); return;
    case 'home-plan': go('planning', { addBrew: { c: cuvesSorted()[0]?.[0] || '', d: TODAY, r: '', nb: 1 } }); return;
    case 'batch': S.batch = +d.b; S.bTab = null; S.step = 'eau'; render(); return;
    case 'btab': S.bTab = d.t; render(); window.scrollTo(0, 0); return;
    case 'lot-edit': go('brassage', { cur: d.id, bTab: d.t, newLot: null }); return;
    case 'nb': {
      const n = +d.n; if (!L) return; const has = i => { const x = L.batches[i]; return x && (x.grains?.length || Object.keys(x.proc || {}).length); };
      if (n < L.nb && [...Array(L.nb).keys()].slice(n).some(has)) { S.confirm = { type: 'nb', n, id: S.cur }; render(); return; }
      setNb(L, n); queue('lot', S.cur); render(); return;
    }
    case 'okc': {
      const c = S.confirm; S.confirm = null;
      if (c?.type === 'nb') { setNb(S.lots[c.id], c.n); queue('lot', c.id); }
      if (c?.type === 'delrec') { const nm = S.rec[c.id]?.nom; delete S.rec[c.id]; await delDoc('rec', c.id); S.rsel = null; S.recOpen = false; syncHash(false); toast(`Recette ${nm} supprimée`); }
      if (c?.type === 'dellot') { for (const [cid, q] of Object.entries(S.plan)) for (const [k, v] of Object.entries(q.lots || {})) if (v === c.id) { delete q.lots[k]; queue('plan', cid); } delete S.lots[c.id]; await delDoc('lot', c.id); S.sel = null; S.lotOpen = false; }
      render(); return;
    }
    case 'cancelc': S.confirm = null; render(); return;
    case 'addrow': { const l = S.lots[d.lot]; const arr = getP(l, d.p) || []; arr.push({ n: '', q: null, pu: null }); setP(l, d.p, arr); rePart(d.lot, d.p); [...app.querySelectorAll('input[data-k]')].find(n => n.dataset.k === `lot|${d.lot}|${d.p}.${arr.length - 1}.n`)?.focus(); return; }
    case 'delrow': {
      const l = S.lots[d.lot], arr = getP(l, d.p) || [], i = +d.i, [gone] = arr.splice(i, 1), lot = d.lot, p = d.p; queue('lot', lot); rePart(lot, p);
      if (gone && (gone.n || num(gone.q) !== null)) toast(`Ligne retirée${gone.n ? ' : ' + gone.n : ''}`, () => { const a = getP(S.lots[lot], p); if (!a) return; a.splice(Math.min(i, a.length), 0, gone); queue('lot', lot); rePart(lot, p); });
      return;
    }
    case 'newlot': S.newLot = { lot: nextLotNo(), rec: '', nom: '', date: TODAY, cuve: '', nb: 1 }; render(); return;
    case 'nl-nb': readNew(); S.newLot.nb = +d.n; render(); return;
    case 'nl-cancel': S.newLot = null; render(); return;
    case 'nl-ok': createLot(); return;
    case 'golot': go('lots', { sel: d.id, lotOpen: true }); return;
    case 'trace': S.trace = !S.trace; render(); if (S.trace) setTimeout(() => $('#traceq')?.focus(), 30); return;
    case 'trace-close': S.trace = false; render(); return;
    case 'csv-trace': csvTrace(); return;
    case 'q-score': { const l = S.lots[d.id]; l.qual = l.qual || {}; l.qual.deg = l.qual.deg || {}; const n = +d.n; l.qual.deg[d.k] = l.qual.deg[d.k] === n ? null : n; if (!l.qual.deg.d) l.qual.deg.d = TODAY; queue('lot', d.id); render(); return; }
    case 'q-def': { const l = S.lots[d.id]; l.qual = l.qual || {}; const a = new Set(l.qual.defauts || []); a.has(d.k) ? a.delete(d.k) : a.add(d.k); l.qual.defauts = [...a]; queue('lot', d.id); render(); return; }
    case 'q-set': { const l = S.lots[d.id]; l.qual = l.qual || {}; l.qual[d.k] = d.v || null; queue('lot', d.id); render(); return; }
    case 'q-lib': { const l = S.lots[d.id]; l.qual = l.qual || {}; const motif = ($('#q-motif-' + CSS.escape(d.id))?.value || '').trim();
      if (d.v === 'bloque' && !motif) { toast('Indique le motif du blocage'); $('#q-motif-' + CSS.escape(d.id))?.focus(); return; }
      const bk = clone(l.qual.lib || null); l.qual.lib = d.v ? { etat: d.v, par: S.user || (equipe()[0]?.nom ?? ''), le: new Date().toISOString(), motif } : null; queue('lot', d.id); render();
      toast(d.v === 'ok' ? `${l.lot} libéré pour conditionnement` : d.v === 'bloque' ? `${l.lot} bloqué` : 'Statut qualité remis à valider', () => { l.qual.lib = bk; queue('lot', d.id); render(); }); return; }
    case 'lot-goplan': go('planning', { start: addD(monday(d.d), -7) }); return;
    case 'lot-gotodo': go('todo', { tStart: monday(d.d) }); return;
    case 'lot-plan': { const l = S.lots[d.id]; if (!l?.cuve || !S.plan[l.cuve]) return; const before = planCycle(l.cuve, l.date || TODAY, recIdByName(l.recette), l.nb || 1); linkLot(l.cuve, l.date || TODAY, d.id); render(); toast(`${l.lot} placé au planning de ${l.cuve}`, () => restorePlan(l.cuve, before)); return; }
    case 'lot-tk': { const t = { id: tid(d.c, d.d, d.k), cuve: d.c, d: d.d, code: d.k }; const o = tacheObj(t); o.fait = !o.fait; if (o.fait) o.faitLe = new Date().toISOString(); queue('tache', t.id); render(); return; }
    case 'lot-addstep': {
      const cuve = ($('#ladd-c')?.value || '').trim();
      const k = ($('#ladd-k')?.value || '').trim();
      const date = ($('#ladd-d')?.value || '').trim();
      if (!cuve || !k || !date || !S.plan[cuve]) { toast('Cuve, étape ou date invalide'); return; }
      S.plan[cuve].jours = S.plan[cuve].jours || {};
      const day = S.plan[cuve].jours[date] = S.plan[cuve].jours[date] || { codes: [], note: '' };
      day.codes = day.codes || [];
      if (!day.codes.includes(k)) day.codes.push(k);
      const tId = tid(cuve, date, k);
      if (!S.taches[tId]) S.taches[tId] = { t: 'p', cuve, d: date, code: k, h: tDur(k) };
      { const who = $('#ladd-a') ? $('#ladd-a').value : (meAgent()?.id || ''); if (who && !asOf(S.taches[tId]).includes(who)) S.taches[tId].as = [...asOf(S.taches[tId]), who]; }
      if (k === 'B' && d.id && S.lots[d.id] && !cyclesOfLot(d.id).length) linkLot(cuve, date, d.id);
      queue('plan', cuve);
      queue('tache', tId);
      render();
      toast(`${codeTxt(k)} ajouté sur ${cuve} le ${fmtD(date)}`);
      return;
    }
    case 'sh-newlot': { const c = cycles(S.plan[d.c] || {}).find(x => x.start === d.s); S.edit = null; S.newLotLink = { c: d.c, s: d.s }; go('brassage', { newLot: { lot: nextLotNo(), rec: c?.rec || '', nom: c && !c.rec ? (c.label || '') : '', date: d.s, cuve: d.c, nb: c?.nb || 1 } }); return; }
    case 'open': go('brassage', { cur: d.id, batch: 0, bTab: null, step: 'eau', newLot: null }); return;
    case 'sel': { const nw = window.innerWidth < 980; S.sel = d.id; S.lotOpen = true; S.confirm = null; syncHash(nw); render(); if (nw) window.scrollTo(0, 0); return; }
    case 'back': S.lotOpen = false; syncHash(false); render(); return;
    case 'stat': S.stat = d.s; render(); return;
    case 'addferm': addFerm(d.id); return;
    case 'delferm': { const id = d.id, i = +d.i, [gone] = S.lots[id].ferm.splice(i, 1); queue('lot', id); render(); toast('Mesure supprimée', () => { const a = S.lots[id]?.ferm; if (!a) return; a.push(gone); a.sort((x, y) => (x.d || '').localeCompare(y.d || '')); queue('lot', id); render(); }); return; }
    case 'dellot': S.confirm = { type: 'dellot', id: d.id }; render(); return;
    case 'wk': { const w = $('#gantt-xl-wrap'), th = w?.querySelector('th.dh'); if (w && th) w.scrollBy({ left: (+d.n) * th.offsetWidth, behavior: 'smooth' }); return; }
    case 'today': S.start = addD(TODAY, -planLead()); S.planCenter = TODAY; S.planDays = null; S.planPos = null; render(); return;   /* aujourd’hui au milieu de la partie visible du planning */
    case 'span': { const w = $('#gantt-xl-wrap'), cv = w?.querySelector('th.cv')?.offsetWidth || 0, x = (w?.scrollLeft || 0) + cv, th = w && [...w.querySelectorAll('th.dh')].find(t => t.offsetLeft + t.offsetWidth > x); S.span = +d.n; if (th) S.start = th.dataset.d; S.planDays = null; S.planPos = null; render(); return; }
    case 'hz': S.horizon = +d.n; render(); return;
    case 'ferm-open': S.fermMgr = !S.fermMgr; render(); return;
    case 'ferm-sheet': if (S.noClick && Date.now() - S.noClick < 400) return; S.fermSheet = d.id; render(); return;
    case 'sh-todo': { const d0 = S.edit?.d; if (d0) go('todo', { tStart: monday(d0) }); return; }
    case 'plan-edit': if (!canPlanEdit()) { toast('La modification du plan est disponible sur ordinateur'); return; } S.planEdit = !S.planEdit; render(); return;
    case 'plan-inactive': S.showInactive = !S.showInactive; render(); return;
    case 'ferm-add': {
      const id = ($('#ferm-new-id')?.value || '').trim(), cap = parseNum($('#ferm-new-cap')?.value);
      if (!id || !/^[A-Za-z0-9][A-Za-z0-9 _-]{0,30}$/.test(id)) { toast('Nom de fermenteur invalide (31 caractères maximum)'); return; }
      if (cap != null && (cap <= 0 || cap > 10000)) { toast('Capacité invalide'); return; }
      if (cuveConfigs().some(c => c.id.toLowerCase() === id.toLowerCase())) { toast('Ce fermenteur existe déjà'); return; }
      const c = ensureCat(), ordre = c.cuves.length; c.cuves.push({ id, cap, ordre, actif: true }); S.plan[id] = { jours: {}, recettes: {}, lots: {}, ordre, cap };
      queue('cat'); queue('plan', id); S.fermMgr = true; render(); toast(`${id} ajouté au planning`); return;
    }
    case 'ferm-toggle': {
      const c = ensureCuveConfig(d.id); c.actif = c.actif === false; queue('cat'); S.fermMgr = true; render(); toast(c.actif === false ? `${d.id} désactivé` : `${d.id} réactivé`); return;
    }
    case 'movemode': S.moveMode = !S.moveMode; render(); return;
    case 'dur-fmt': { const r = S.rec[d.id]; if (!r) return; r.duree = { ...(r.duree || {}), fmt: d.v }; queue('rec', d.id); render(); return; }
    case 'dil': { const l = S.lots[d.id], c = calc(l), v = c[`b${d.b}.dil`]; if (!l || v == null) { toast('Pas de dilution à calculer : il faut le volume et la densité pré-ébullition, et une DI visée dans la recette'); return; } const b = l.batches[+d.b], prev = b.ajout; b.ajout = Math.round(v); queue('lot', d.id); render(); toast(`${f(b.ajout, 0)} L reportés en eau d’ajout`, () => { b.ajout = prev; queue('lot', d.id); render(); }); return; }
    case 'cell': { if (S.noClick && Date.now() - S.noClick < 400) return; if (S.moveMode) return; const cur = S.plan[d.c]?.jours?.[d.d]; S.edit = { c: d.c, d: d.d, base: stable(cur || null), codes: [...(cur?.codes || [])], note: cur?.note || '', freeTask: '', freeH: 1, freeAgent: '' }; render(); setTimeout(() => $('#sh-note')?.focus(), 30); return; }
    case 'tg': { S.edit.note = $('#sh-note')?.value ?? S.edit.note; S.edit.freeTask = $('#sh-free-task')?.value ?? S.edit.freeTask; S.edit.freeH = parseNum($('#sh-free-h')?.value) ?? S.edit.freeH; S.edit.freeAgent = $('#sh-free-agent')?.value ?? S.edit.freeAgent; const i = S.edit.codes.indexOf(d.code); i >= 0 ? S.edit.codes.splice(i, 1) : S.edit.codes.push(d.code); render(); return; }
    case 'sheet-close': S.stk = null; S.edit = null; S.imp = null; S.inst = false; S.bkv = false; S.usv = false; S.audit = null; S.fermSheet = null; render(); return;
    case 'sh-clear': saveCell([], ''); return;
    case 'sh-ok': saveCell(S.edit.codes, ($('#sh-note')?.value || '').trim()); return;
    case 'addbrew': S.addBrew = { c: cuvesSorted()[0]?.[0] || '', d: TODAY, r: '', nb: 1, mode: 'rec' }; render(); return;
    case 'ab-open': S.edit = null; S.fermSheet = null; if (S.view !== 'planning') go('planning'); S.addBrew = { c: d.c, d: d.d || TODAY, r: '', nb: 1, mode: abLots().some(([lid]) => !cyclesOfLot(lid).length) ? 'lot' : 'rec' }; render(); return;
    case 'rtab': S.recTab = d.v; try { localStorage.setItem('ibc-rec-onglet', d.v); } catch (x) { /* */ } render(); { const r = document.querySelector('.rsum'); if (r && r.getBoundingClientRect().top < 0) r.scrollIntoView({ block: 'start' }); } return;
    case 'ab-mode': readAB(); S.addBrew.mode = d.m; render(); return;
    case 'ab-nb': readAB(); S.addBrew.nb = +d.n; render(); return;
    case 'ab-cancel': S.addBrew = null; render(); return;
    case 'ab-ok': addBrew(); return;
    case 'sort': S.sort = { k: d.k, d: S.sort.k === d.k ? -S.sort.d : (d.k === 'lot' || d.k === 'recette' ? 1 : -1) }; render(); return;
    case 'cattab': S.catTab = d.t; S.catQ = ''; render(); return;
    case 'catadd': { const arr = S.cat[S.catTab]; arr.unshift({ n: 'Nouvel article', p: null }); queue('cat', ''); indexCat(); S.catQ = ''; render(); return; }
    case 'csv-lots': csvLots(); return;
    case 'csv-couts': csvCouts(); return;
    case 'csv-besoins': csvBesoins(); return;
    case 'xlsx': S.menu = false; renderMenu(); archiveXlsx(); return;
    case 'xlsx-prod': S.menu = false; renderMenu(); exportClasseur('prod'); return;
    case 'xlsx-cal': S.menu = false; renderMenu(); exportClasseur('cal'); return;
  }
});
document.addEventListener('keydown', e => {
  const fermKey = e.target?.closest?.('.bp-svg-tank[data-act="ferm-sheet"]');
  if ((e.key === 'Enter' || e.key === ' ') && fermKey) { e.preventDefault(); if (!(S.noClick && Date.now() - S.noClick < 400)) { S.fermSheet = fermKey.dataset.id; render(); } return; }
  const editing = /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '') || e.target?.isContentEditable;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !editing) {
    const k = e.key.toLowerCase();
    if (k === 'z' && e.shiftKey && todoRedoFn) { e.preventDefault(); const fn = todoRedoFn; todoRedoFn = null; fn(); return; }
    if (k === 'z' && undoFn) { e.preventDefault(); const fn = undoFn; undoFn = null; $('#toast').hidden = true; fn(); return; }
    if (k === 'y' && todoRedoFn) { e.preventDefault(); const fn = todoRedoFn; todoRedoFn = null; fn(); return; }
    if (k === 'c' && S.view === 'todo' && copyTodoTask(false)) { e.preventDefault(); return; }
    if (k === 'x' && S.view === 'todo' && copyTodoTask(true)) { e.preventDefault(); return; }
    if (k === 'v' && S.view === 'todo' && pasteTodoTask()) { e.preventDefault(); return; }
  }
  if (e.key === 'Enter' && e.target.id === 'rn-nom') { recCreate(); return; }
  if (e.key === 'Escape' && S.addBrew) { S.addBrew = null; render(); return; }
  if (e.key === 'Escape') { if (S.menu) { S.menu = false; renderMenu(); } if (S.edit || S.imp || S.inst || S.bkv || S.usv || S.audit || S.fermSheet) { S.edit = null; S.imp = null; S.inst = false; S.bkv = false; S.usv = false; S.audit = null; S.fermSheet = null; render(); } return; }
  if (e.key !== 'Enter' || e.isComposing) return; const t = e.target;
  if (t.id === 'lg-email') { $('#lg-pw')?.focus(); return; }
  if (t.id === 'lg-pw') { supaLogin(($('#lg-email')?.value || '').trim(), t.value); return; }
  if (t.id === 'sh-note') { saveCell(S.edit.codes, t.value.trim()); return; }
  if (/^fm-/.test(t.id || '')) { const b = app.querySelector('[data-act="addferm"]'); if (b) addFerm(b.dataset.id); return; }
  if (t.tagName === 'INPUT' && t.dataset.k && app.contains(t)) { const all = [...app.querySelectorAll('input[data-k],select[data-k]')].filter(n => n.offsetParent !== null), nx = all[all.indexOf(t) + 1]; if (nx) { e.preventDefault(); nx.focus(); } else t.blur(); }
});
app.addEventListener('focusin', e => { const t = e.target; if (t.tagName === 'INPUT' && (t.dataset.t === 'n' || /^fm-(dens|t|ph)$/.test(t.id))) { try { t.select(); } catch (err) { /* type sans sélection */ } } });

function emptyBatch() { return { grains: [], boil: [], wp: [], autres: [], eau: { profil: {}, sels: {} }, proc: {}, ajout: null, pertes: null, vfv: null }; }
function batchFromRec(r) {
  const b = emptyBatch(); if (!r) return b;
  const line = (cat, x, extra = {}) => { const it = catItem(cat, x.n); return { n: x.n, q: x.q, pu: num(it?.p) ?? null, lf: lastLf(x.n) || '', ...extra }; };
  b.grains = (r.grains || []).map(x => line('grains', x)); b.boil = (r.boil || []).map(x => line('houblons', x, { t: x.t ?? null }));
  b.wp = (r.wp || []).map(x => line('houblons', x, { t: x.t ?? null })); b.autres = (r.autres || []).map(x => line('autres', x));
  if (r.eau) { for (const k of ['vol', 'osm']) if (num(r.eau[k]) !== null) b.eau[k] = num(r.eau[k]); for (const [s, g] of Object.entries(r.eau.sels || {})) if (num(g) !== null) b.eau.sels[s] = num(g); } /* eau de la recette reprise (26-liens-donnees.js) */
  return b;
}
function setNb(l, n) {
  const r = Object.values(S.rec).find(x => normN(x.nom) === normN(l.recette));
  while (l.batches.length < n) l.batches.push(batchFromRec(r));
  l.batches.length = n; l.nb = n; if (S.batch > n) S.batch = n;
}
function readNew() { const n = S.newLot; n.lot = $('#nl-lot').value.trim(); n.rec = $('#nl-rec').value; n.nom = $('#nl-nom').value.trim(); n.date = $('#nl-date').value; n.cuve = $('#nl-cuve').value; }
function createLot() { readNew(); return createLotFrom(S.newLot); }
/* crée le lot décrit par n (numéro, recette, date, cuve, batchs) ; utilisé par le formulaire du Bureau et par l'Atelier */
function createLotFrom(n) {
  const id = docId(n.lot);
  if (!n.lot) { n.err = 'Indique un numéro de lot.'; render(); return; }
  if (S.lots[id]) { n.err = `Le lot ${n.lot} existe déjà.`; render(); return; }
  const r = S.rec[n.rec];
  const lot = { lot: n.lot, recette: r ? r.nom : (n.nom || ''), style: '', date: n.date || TODAY, statut: 'En brassage', cuve: n.cuve, brasseur: '', alc: r?.alc ?? null, nb: n.nb,
    batches: Array.from({ length: n.nb }, () => batchFromRec(r)),
    dh: (r?.dh || []).map(x => ({ n: x.n, q: Math.round(x.q * n.nb * 1000) / 1000, pu: num(catItem('houblons', x.n)?.p) ?? null, j: x.j ?? null, lf: lastLf(x.n) || '' })),
    levures: (r?.levures || []).map(x => ({ n: x.n, q: Math.round(x.q * n.nb * 10) / 10, pu: num(catItem('levures', x.n)?.p) ?? null, gen: '', lf: lastLf(x.n) || '' })),
    ferm: [], cond: { date: null, q: {} }, pv: {}, qual: {}, coutHerite: null, notes: '', src: 'app' };
  S.lots[id] = lot; queue('lot', id); S.cur = id; S.batch = 0; S.step = 'eau'; S.newLot = null; syncHash(false);
  const p = n.cuve && S.plan[n.cuve], inPlan = p && Object.entries(p.jours || {}).some(([d, e]) => (e.codes || []).includes('B') && Math.abs(diffD(d, lot.date)) <= 1);
  if (p && !inPlan) { const before = planCycle(n.cuve, lot.date, n.rec, n.nb); linkLot(n.cuve, lot.date, id); render(); toast(`Lot ${lot.lot} créé et placé au planning de ${n.cuve}`, () => restorePlan(n.cuve, before)); return id; }
  if (p && inPlan) { const c = cycles(p).find(x => Math.abs(diffD(x.start, lot.date)) <= 1 || (x.start <= lot.date && lot.date <= x.lastB)); if (c && !c.lot) linkLot(n.cuve, c.start, id); }
  if (S.newLotLink) { const { c: lc, s: ls } = S.newLotLink; S.newLotLink = null; if (S.plan[lc]) linkLot(lc, ls, id); }
  render(); toast(`Lot ${lot.lot} créé${cyclesOfLot(id).length ? ' et rattaché au planning' : ''}`);
  return id;
}
function addFerm(id) {
  const l = S.lots[id]; const m = { d: $('#fm-d').value || TODAY, dens: parseNum($('#fm-dens').value), t: parseNum($('#fm-t').value), ph: parseNum($('#fm-ph').value), note: $('#fm-note').value.trim() };
  const cv = $('#fm-cuve')?.value || ''; if (cv) { m.cuve = cv; S.fmCuve = { ...(S.fmCuve || {}), [id]: cv }; if (!l.cuve) l.cuve = cv; }
  if (m.dens != null && m.dens > 2) m.dens = m.dens / 1000;
  if (m.dens != null && (m.dens < 0.990 || m.dens > 1.150)) { toast(`Densité ${sg(m.dens)} inhabituelle : vérifie la saisie (attendu entre 0,990 et 1,150)`); $('#fm-dens')?.focus(); return; }
  if (m.ph != null && (m.ph < 2.8 || m.ph > 7)) { toast(`pH ${f(m.ph, 2)} inhabituel : vérifie la saisie`); $('#fm-ph')?.focus(); return; }
  if (m.dens == null && m.t == null && m.ph == null && !m.note) return;
  l.ferm = l.ferm || []; l.ferm.push(m); l.ferm.sort((a, b) => (a.d || '').localeCompare(b.d || ''));
  queue('lot', id);
  if (S.view === 'accueil') { S.quick = null; render(); toast(`Mesure ajoutée au lot ${l.lot}`, () => { const a = S.lots[id]?.ferm, k = a ? a.indexOf(m) : -1; if (k >= 0) { a.splice(k, 1); queue('lot', id); render(); } }); return; }
  render(); $('#fm-dens')?.focus();
}
function saveCell(codes, note) {
  const e = S.edit, p = S.plan[e.c]; if (!p) return; p.jours = p.jours || {};
  const now = stable(p.jours[e.d] || null); if (e.base && now !== e.base && !window.confirm('Cette case a été modifiée par une autre personne. Remplacer sa version par la tienne ?')) return;
  const enteredTitle = ($('#sh-free-task')?.value || '').trim(), enteredH = parseNum($('#sh-free-h')?.value);
  if (enteredTitle.length > 120) { toast('La tâche libre ne peut pas dépasser 120 caractères'); return; }
  if (enteredTitle && (enteredH == null || enteredH < 0.1 || enteredH > 24)) { toast('La durée doit être comprise entre 0,1 et 24 heures'); return; }
  const oldCodes = [...(p.jours[e.d]?.codes || [])];
  if (!codes.length && !note) delete p.jours[e.d]; else p.jours[e.d] = { codes: [...codes], note };
  for (const k of codes) {
    const as = document.querySelector(`[data-sh-as="${CSS.escape(k)}"]`)?.value || '';
    const existing = S.taches[tid(e.c, e.d, k)];
    if (existing || as) { const id = tid(e.c, e.d, k), o = tacheObj({ id, cuve: e.c, d: e.d, code: k }); o.as = as ? [as] : []; delete o.a; queue('tache', id); }
  }
  for (const k of oldCodes.filter(k => !codes.includes(k))) { const id = tid(e.c, e.d, k); if (S.taches[id]) { delete S.taches[id]; delDoc('tache', id); } }
  const freeTitle = ($('#sh-free-task')?.value || '').trim(), freeH = parseNum($('#sh-free-h')?.value);
  if (freeTitle.length > 120) { toast('La tâche libre ne peut pas dépasser 120 caractères'); return; }
  if (freeTitle) { if (freeH == null || freeH < 0.1 || freeH > 24) { toast('La durée doit être comprise entre 0,1 et 24 heures'); return; } const ag = $('#sh-free-agent')?.value || ''; if (!ag) { toast('Attribue la tâche à une personne'); $('#sh-free-agent')?.focus(); return; } const id = 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); S.taches[id] = { t: 'm', titre: freeTitle, d: e.d, h: freeH, as: [ag], cuve: e.c, fait: false }; queue('tache', id); }
  auditEvent('planning_edit', 'plan/' + e.c, { date: e.d, codes, freeTask: !!freeTitle });
  queue('plan', e.c); S.edit = null; render();
}
document.addEventListener('change', e => {
  const el = e.target; if (el.id !== 'sh-lot') return;
  linkLot(el.dataset.c, el.dataset.s, el.value); render(); toast(el.value ? `Brassin rattaché au lot ${S.lots[el.value]?.lot || ''}` : 'Brassin détaché de son lot');
});
function readAB() { const a = S.addBrew; a.c = $('#ab-c')?.value ?? a.c; a.d = $('#ab-d')?.value ?? a.d; a.r = $('#ab-r')?.value ?? a.r; a.lot = $('#ab-lot')?.value ?? a.lot;
  if (a.mode === 'lot') { const l = S.lots[a.lot]; a.r = l ? (recIdByName(l.recette) || '') : ''; a.nb = l?.nb || 1; } }
document.addEventListener('change', e => { if (/^ab-(c|d|r|lot)$/.test(e.target.id || '') && S.addBrew) {
  const prevLot = S.addBrew.lot; readAB();
  /* lot choisi : sa date de brassage devient le premier jour proposé */
  if (e.target.id === 'ab-lot' && S.addBrew.lot !== prevLot) { const l = S.lots[S.addBrew.lot]; if (l?.date) S.addBrew.d = l.date; render(); return; }
  const w = $('#ab-warn'); if (w) w.innerHTML = abWarn(); } });
function addBrew() {
  readAB(); const a = { ...S.addBrew }; if (!S.plan[a.c] || !a.d) { toast('Choisis un fermenteur et une date'); return; }
  if (a.mode === 'lot' && !S.lots[a.lot]) { toast('Choisis le lot à placer'); $('#ab-lot')?.focus(); return; }
  const before = planCycle(a.c, a.d, a.r, a.nb), l = a.mode === 'lot' ? S.lots[a.lot] : null, lotBefore = l ? { cuve: l.cuve, date: l.date } : null;
  let others = [];
  if (l) { others = Object.keys(S.plan).filter(cid => Object.values(S.plan[cid].lots || {}).includes(a.lot)).map(cid => [cid, clone(S.plan[cid].lots || {})]);
    linkLot(a.c, a.d, a.lot); l.cuve = a.c; if (!l.date) l.date = a.d; queue('lot', a.lot); }
  S.addBrew = null; S.planCenter = a.d; S.start = addD(a.d, -planLead()); S.planDays = null; S.planPos = null; render();
  const cl = clashes(a.c).filter(x => x.a.start === a.d || x.b.start === a.d);
  toast(`${l ? 'Lot ' + (l.lot || a.lot) + ' placé' : 'Brassin ajouté'} dans ${a.c}${cl.length ? ' · ⚠ chevauche un autre brassin' : ''}`, () => {
    restorePlan(a.c, before); for (const [cid, lk] of others) if (cid !== a.c && S.plan[cid]) { S.plan[cid].lots = lk; queue('plan', cid); }
    if (l) { l.cuve = lotBefore.cuve; l.date = lotBefore.date; queue('lot', a.lot); render(); } });
}
