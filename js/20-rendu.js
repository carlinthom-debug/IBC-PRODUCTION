/* Production IBC · 20-rendu.js — Rendu général de l’écran */
'use strict';
/* ====================================================================== rendu */
function render() {
  durMemo = null; LCM = null; fillRecList();
  document.body.classList.toggle('atelier', !!S.atelier); /* thème Atelier (sombre) toujours aligné sur le mode affiché */
  document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-current', b.dataset.v === S.view ? 'page' : 'false'));
  if (S.noDb) { app.innerHTML = `<div class="empty">Cette vue ne peut pas lire les données partagées de l’atelier. Ouvre l’application depuis claude.ai, connecté à ton compte.</div>`; return; }
  if (S.login) { app.innerHTML = vLogin(); $('#sheet').innerHTML = ''; setTimeout(() => { const n = S.login?.email ? $('#lg-pw') : $('#lg-email'); if (n && !S.login?.busy) n.focus(); }, 0); return; }
  if (!S.got.lots || !S.got.cat) { app.innerHTML = `<div class="empty">Chargement des lots, recettes et du planning…</div>`; return; }
  if (!Object.keys(S.lots).length && !S.cat) { app.innerHTML = `<div class="empty">La base est vide : charge les données de départ (GUIDE, étape 3) ou Menu ⋯ › Importer une sauvegarde.</div>`; $('#sheet').innerHTML = vSheet(); return; }
  if (S.pendingCuve) resolveCuve();
  applyRole();
  autoLinkLots();
  CYM = new WeakMap();
  const y = window.scrollY, ae = document.activeElement, fk = ae && app.contains(ae) ? (ae.dataset.k || (ae.id ? '#' + ae.id : '')) : '';
  try {
  app.innerHTML = vCfgAlert() + (S.atelier ? vAtelier() : S.view === 'accueil' ? vAccueil() : S.view === 'recettes' ? vRecettes() : S.view === 'brassage' ? vBrassage() : S.view === 'lots' ? vLots() : S.view === 'planning' ? vPlanning() : S.view === 'commande-stock' ? vCommandeStock() : S.view === 'stock' ? vStock() : S.view === 'todo' ? vTodo() : vCouts());
  $('#sheet').innerHTML = vSheet();
  document.body.classList.toggle('sheet-open', !!$('#sheet .sheet'));   /* téléphone : la page derrière une fenêtre ne défile plus */
  { const a = document.querySelector('nav.bottom .tab[aria-current="page"], nav.bottom .tab.on, nav.bottom .tab[aria-selected="true"]'); const n = a?.parentElement; if (n && n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }
  refreshCalcs();
  } finally { CYM = null; }
  focusScrollables();
  window.scrollTo(0, y);
  if (S.rsecGo && S.view === 'recettes') { const k = S.rsecGo; S.rsecGo = null; setTimeout(() => recSecGo(k), 60); }
  if (S.focusMeasure) { S.focusMeasure = false; const n = $('#fm-dens'); if (n) { n.scrollIntoView({ block: 'center' }); n.focus({ preventScroll: true }); } }
  tick();
  if (S.view === 'planning') {
    const topS = document.getElementById('gantt-top-scroll');
    const topInner = document.getElementById('gantt-top-scroll-inner');
    const botS = document.getElementById('gantt-xl-wrap');
    const tbl = botS?.querySelector('table');
    if (topS && topInner && botS && tbl) {
      topInner.style.width = tbl.scrollWidth + 'px';
      topS.style.display = tbl.scrollWidth > botS.clientWidth ? '' : 'none';
      let lock = false;
      const cvW = () => tbl.querySelector('th.cv')?.offsetWidth || 0;
      const thOf = d => tbl.querySelector(`th.dh[data-d="${d}"]`);
      const firstVisible = () => { const x = botS.scrollLeft + cvW(); for (const th of tbl.querySelectorAll('th.dh')) if (th.offsetLeft + th.offsetWidth > x) return { d: th.dataset.d, off: x - th.offsetLeft }; return null; };
      { const a = S.ganttAnchor || S.planPos;
        if (a && a.center) { const th = thOf(a.center); if (th) botS.scrollLeft = th.offsetLeft - cvW() - (botS.clientWidth - cvW() - th.offsetWidth) / 2; }   /* jour centré dans la partie visible (hors colonne des cuves) */
        else { const th = a && thOf(typeof a === 'string' ? a : a.d); if (th) botS.scrollLeft = th.offsetLeft - cvW() + (typeof a === 'string' ? 0 : a.off); }
        S.ganttAnchor = null; } /* au retour sur le planning : on retrouve la position quittée */
      topS.scrollLeft = botS.scrollLeft;
      let busy = false;
      const edge = () => {
        if (busy || S.view !== 'planning') return; const max = botS.scrollWidth - botS.clientWidth, x = botS.scrollLeft, m = Math.max(120, botS.clientWidth * .25);
        if (x > m && x < max - m) return;
        const fv = firstVisible(); if (!fv) return; busy = true;
        if (x <= m) { S.start = addD(S.start, -PLAN_STEP); S.planDays += PLAN_STEP; }
        else { S.planDays += PLAN_STEP; }
        if (S.planDays > PLAN_MAX) { const cut = S.planDays - PLAN_MAX; if (x <= m) S.planDays = PLAN_MAX; else { S.start = addD(S.start, cut); S.planDays = PLAN_MAX; } }
        S.ganttAnchor = fv; render();
      };
      let tmr = null;
      topS.onscroll = () => { if (lock) return; lock = true; botS.scrollLeft = topS.scrollLeft; lock = false; };
      botS.onscroll = () => { if (!lock) { lock = true; topS.scrollLeft = botS.scrollLeft; lock = false; } clearTimeout(tmr); tmr = setTimeout(() => { S.planPos = firstVisible(); edge(); }, 60); };
    }
  }
  if (fk) { const n = fk[0] === '#' ? document.getElementById(fk.slice(1)) : app.querySelector(`[data-k="${CSS.escape(fk)}"]`); if (n) n.focus({ preventScroll: true }); }
}
app.addEventListener('change', e => { if (e.target.dataset.rr) setTimeout(render, 0); });
app.addEventListener('toggle', e => { if (e.target.id === 'lothead') S.headOpen = e.target.open; }, true);
function refreshCalcs() {
  uxPass();
  if (S.view === 'recettes') { refreshRec(); return; }
  const id = S.view === 'brassage' ? S.cur : S.view === 'lots' ? S.sel : null; const l = id && S.lots[id]; if (!l) return;
  const c = calc(l);
  app.querySelectorAll('[data-calc]').forEach(el => {
    const k = el.dataset.calc;
    if (k.startsWith('pu:') || k.startsWith('co:')) {
      const r = getP(l, k.slice(3)); if (!r) return;
      if (k[0] === 'p') { el.textContent = r.n ? (num(r.pu) ? f(r.pu, 2) : 'prix ?') : ''; el.classList.toggle('miss', !!r.n && !num(r.pu)); }
      else el.textContent = r.n && num(r.q) && num(r.pu) ? eur(r.q * r.pu) : '';
      return;
    }
    if (k.startsWith('tot:')) { const a = getP(l, k.slice(4)) || []; const q = sum(a, x => x.q), co = sum(a, x => (num(x.q) || 0) * (num(x.pu) || 0)); el.innerHTML = a.length ? `Total <b>${f(q, q < 10 ? 3 : 1)}</b> · <b>${eur(co)}</b>` : ''; return; }
    const v = c[k]; const fk = el.dataset.f || 'f1'; el.textContent = (FMTS[fk] || FMTS.f1)(v ?? null);
  });
  const ch = $('#chart'); if (ch && (S.view === 'lots' || S.view === 'brassage')) ch.innerHTML = chartFerm(l, c);
  if (S.view === 'brassage') { const b = l.batches?.[S.batch]; if (b) app.querySelectorAll('[data-sd]').forEach(n => { n.hidden = !stepDone(b, n.dataset.sd); }); }
}

/* accessibilité : une zone qui défile (tableau large, plan) doit pouvoir recevoir le focus pour défiler au clavier */
function focusScrollables() {
  requestAnimationFrame(() => { const vus = {};
    document.querySelectorAll('#app .tbl-wrap, #sheet .tbl-wrap, #app .scroll-x, #app .rs-v, #gantt-xl-wrap').forEach(e => {
      if (!(e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2) || e.hasAttribute('tabindex')) return;
      /* nom unique : titre de la carte qui contient la zone (« Tableau : Fermentation »), numéroté si besoin */
      let nom = e.getAttribute('aria-label') || ('Tableau : ' + ((e.closest('section, .card, .sheet')?.querySelector('h2, h3, h4')?.textContent || '').trim().slice(0, 40) || 'défilable'));
      vus[nom] = (vus[nom] || 0) + 1; if (vus[nom] > 1) nom += ' (' + vus[nom] + ')';
      e.tabIndex = 0; e.setAttribute('aria-label', nom); e.setAttribute('role', 'region');
    }); });
}
