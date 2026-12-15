/* Production IBC · 25-atelier-brassage.js — tunnel de brassage du mode Atelier : le brassin pas à pas,
   saisie des données à chaque étape (contrôlée contre les consignes de la recette) et chronos intégrés.
   Écrit dans les mêmes champs que l'écran Brassage du Bureau (lot.batches[i].proc, .eau, .di…) et réutilise ses minuteurs
   (startTimer / timerAct / tick : alarme, vibration, notification, écran gardé allumé, ajouts de houblon chronométrés). */
'use strict';

const ATB = [
  { k: 'prep', t: 'Préparation' },
  { k: 'eau', t: 'Eau', f: [['eau.vol', 'Volume d’eau', 'L'], ['eau.osm', 'Part d’eau osmosée', '0 à 1'], ['eau.sels.CaSO4', 'Gypse CaSO₄', 'g'], ['eau.sels.CaCl2', 'CaCl₂', 'g'], ['eau.acideMl', 'Acide', 'mL']] },
  { k: 'empatage', t: 'Empâtage', tm: 'mash', f: [['proc.mash_t_eau', 'T° bâche', '°C'], ['proc.mash_vol', 'Volume d’eau', 'L'], ['proc.mash_t', 'T° maische', '°C'], ['proc.mash_ph', 'pH maische', ''], ['proc.mash_dur', 'Durée', 'min']] },
  { k: 'filtration', t: 'Filtration', f: [['proc.sp_t', 'T° sparge', '°C'], ['proc.sp_vol', 'Volume sparge', 'L'], ['proc.fr_d', 'Densité first run', 'SG'], ['proc.lr_d', 'Densité last run', 'SG'], ['proc.lr_ph', 'pH last run', '']] },
  { k: 'ebullition', t: 'Ébullition', tm: 'boil', f: [['proc.pb_vol', 'Volume pré-ébullition', 'L'], ['proc.pb_d', 'Densité à 20 °C', 'SG'], ['proc.pb_ph', 'pH pré-ébullition', ''], ['proc.boil_dur', 'Durée', 'min']] },
  { k: 'hopstand', t: 'Hop-stand', tm: 'hs', f: [['proc.hs_t', 'T° hop-stand', '°C'], ['proc.hs_min', 'Durée', 'min']] },
  { k: 'entonnage', t: 'Entonnage', f: [['proc.t_cool', 'T° entonnage', '°C'], ['di', 'DI entonnée', 'SG'], ['ajout', 'Eau d’ajout', 'L'], ['pertes', 'Pertes', 'L']] },
  { k: 'bilan', t: 'Bilan' }
];
try { S.atBrew = JSON.parse(localStorage.getItem('ibc-at-brew') || 'null'); } catch (e) { S.atBrew = null; }
S.atChk = {};
const atbSave = () => { try { localStorage.setItem('ibc-at-brew', JSON.stringify(S.atBrew)); } catch (e) { /* */ } };

/* consigne d'un champ d'après la recette du lot : [valeur, tolérance, tolérance absolue ?] */
function atbCons(l, path) {
  const r = recOfLot(l), key = path.split('.').pop(); if (!r) return null;
  if (key === 'pb_vol') return num(r.volBatch) !== null ? [num(r.volBatch), 0.03, 0] : null;
  if (key === 'di') return num(r.cible?.og) !== null ? [num(r.cible.og), 0.003, 1] : null;
  const t = TGT[key]; if (!t) return null; const v = num(r.cible?.[t[0]]); return v === null ? null : [v, t[1], t[2]];
}
const atbFmt = (v, u) => v == null ? '' : u === 'SG' ? sg(v) : String(v).replace('.', ',');
function atbCheck(l, path, v) {
  const c = atbCons(l, path); if (!c) return { cls: '', txt: '' };
  const [t, tol, abs] = c, u = ATB.flatMap(s => s.f || []).find(x => x[0] === path)?.[2] || '';
  const txt = `consigne ${atbFmt(t, u)}${u && u !== 'SG' && u !== '0 à 1' ? ' ' + u : ''}`;
  if (v == null) return { cls: '', txt };
  const ok = abs ? Math.abs(v - t) <= tol : Math.abs(v - t) <= tol * t;
  return { cls: ok ? 'ok' : 'warn', txt: (ok ? '✓ ' : '⚠ ') + txt };
}
/* première étape encore vide : là où l'on reprend un brassin */
function atbResume(l, i) {
  const b = l.batches?.[i] || {};
  for (let s = 1; s < ATB.length - 1; s++) { const fs = ATB[s].f || []; if (!fs.some(([p]) => num(getP(b, p)) !== null)) return s; }
  return ATB.length - 1;
}

/* ---- accueil du tunnel : brassins en cours et brassins planifiés */
function atbPlanned() {
  const seen = new Set(), out = [];
  for (const t of agenda(addD(TODAY, -1), addD(TODAY, 7))) {
    if (!t.codes.includes('B') || t.lot || !t.c) continue; const key = t.cuve + '|' + t.c.start; if (seen.has(key)) continue; seen.add(key);
    out.push({ cuve: t.cuve, d: t.c.start, nb: t.c.nb || 1, rec: S.rec[t.c.rec] ? t.c.rec : '', nom: t.nom || 'Brassin', canStart: Math.abs(diffD(t.c.start, TODAY)) <= 1 });
  }
  return out;
}
function vAtBrewHome() {
  const cur = lotsSorted().filter(([, l]) => l.statut === 'En brassage'), pl = atbPlanned();
  return atHead('Brassage', 'Lancer un brassin') + `<main class="at-main">
    ${cur.length ? `<section class="at-card" aria-label="En cours"><h2 class="at-k at-pad">En cours</h2>${cur.map(([id, l]) => `<button class="at-row" data-at="atb-open" data-id="${esc(id)}"><span class="at-ck m">▶</span><span class="at-rt"><b>${esc(l.lot)} · ${esc(l.recette || '')}</b><small>reprendre à l’étape « ${esc(ATB[atbResume(l, 0)].t)} »${(l.nb || 1) > 1 ? ' · ' + l.nb + ' batchs' : ''}</small></span><span class="at-tag">${esc(atCuve(id))}</span></button>`).join('')}</section>` : ''}
    <section class="at-card" aria-label="Planifiés"><h2 class="at-k at-pad">Planifiés</h2>${pl.length ? pl.map((p, n) => `<div class="at-row static"><span class="at-ck m">B</span><span class="at-rt"><b>${esc(p.nom)}</b><small>${esc(atWhen(p.d))} · ${p.nb} batch${p.nb > 1 ? 's' : ''}${p.rec ? '' : ' · recette non reliée'}</small></span><span class="at-tag">${esc(p.cuve)}</span></div>${p.canStart ? `<div class="at-pad" style="padding-top:0"><button class="at-big" data-at="atb-start" data-n="${n}">Lancer ce brassin</button></div>` : ''}`).join('') : '<div class="at-pad at-sub">Aucun brassage planifié dans les 7 jours.</div>'}</section>
    <button class="at-big ghost" data-at="atb-other">Brassin non planifié (formulaire du Bureau)</button>
  </main>`;
}

/* ---- une étape du tunnel */
function atbTimer(id, i, k) {
  const l = S.lots[id], d = timerDefs(l, i).find(x => x.k === k); if (!d) return '';
  const tid = `${id}|${i}|${k}`, t = TIMERS.find(x => x.id === tid);
  if (!t) return `<button class="at-big atb-go" data-at="atb-tmr" data-k="${k}">▶ Lancer le chrono · ${f(d.dur, 0)} min${d.alerts.length ? ` · ${d.alerts.filter(a => !/^Dans/.test(a.msg)).length} ajout(s)` : ''}</button>`;
  const left = t.dur * 60 - elapsed(t);
  return `<section class="at-card at-pad atb-clock"><div class="at-sub">${esc(d.label)} · ${f(t.dur, 0)} min${t.paused ? ' · en pause' : ''}</div>
    <div class="atb-left" data-tleft="${esc(tid)}">${left <= 0 ? 'Terminé' : mmss(left)}</div><div class="atb-next" data-tnext="${esc(tid)}"></div>
    <div class="atb-bar"><i data-tbar="${esc(tid)}" style="width:${Math.min(100, Math.max(0, elapsed(t) / (t.dur * 60) * 100)).toFixed(1)}%"></i></div>
    <div class="atb-row3"><button data-at="atb-tact" data-a="pause" data-id="${esc(tid)}">${t.paused ? 'Reprendre' : 'Pause'}</button><button data-at="atb-tact" data-a="plus" data-id="${esc(tid)}">+ 5 min</button><button data-at="atb-tact" data-a="stop" data-id="${esc(tid)}">Arrêter</button></div></section>`;
}
function atbField(l, i, [p, lab, u]) {
  const v = num(getP(l.batches[i], p)), ck = atbCheck(l, p, v);
  return `<label class="atb-f"><span class="atb-l">${esc(lab)}</span><span class="atb-in"><input data-atf="${esc(p)}" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${esc(atbFmt(v, u))}" placeholder="${esc(ck.txt.replace(/^[✓⚠] /, '') || '—')}"><i>${esc(u === '0 à 1' ? '' : u)}</i></span><span class="atb-c ${ck.cls}" data-atc="${esc(p)}">${esc(ck.txt)}</span></label>`;
}
const atbIng = (rows, unit = 'kg', extra) => rows.filter(x => x.n).map(x => `<div class="atb-ing"><span>${esc(x.n)}</span><b>${num(x.q) !== null ? f(x.q, x.q < 10 ? 2 : 0) + ' ' + unit : '—'}</b>${extra ? `<small>${esc(extra(x))}</small>` : ''}</div>`).join('');
function atbStepBody(id, i, s) {
  const l = S.lots[id], b = l.batches[i], st = ATB[s], r = recOfLot(l), c = r?.cible || {};
  if (st.k === 'prep') {
    const cons = [['T° empâtage', c.mash_t, '°C'], ['Durée empâtage', c.mash_dur, 'min'], ['pH maische', c.mash_ph, ''], ['Ébullition', c.boil_dur, 'min'], ['Hop-stand', c.hs_min, 'min'], ['DI visée', c.og, 'SG'], ['T° entonnage', c.t_ferm, '°C']].filter(x => num(x[1]) !== null);
    const items = [...(b.grains || []).map(x => ['g', x]), ...(b.boil || []).map(x => ['h', x]), ...(b.wp || []).map(x => ['w', x]), ...(b.autres || []).map(x => ['a', x])].filter(([, x]) => x.n);
    const ck = S.atChk[id + '|' + i] || {};
    return `<section class="at-card at-pad"><h2 class="at-k">Consignes de la recette</h2>${cons.length ? `<div class="atb-cons">${cons.map(([n, v, u]) => `<div><small>${esc(n)}</small><b>${u === 'SG' ? sg(num(v)) : f(num(v), u === '' ? 2 : 1).replace(/,0$/, '')}${u && u !== 'SG' ? ' ' + u : ''}</b></div>`).join('')}</div>` : `<div class="at-sub">${r ? 'Pas de consignes saisies dans la recette.' : 'Lot sans recette reliée : pas de consignes.'}</div>`}</section>
      <section class="at-card" aria-label="À peser"><h2 class="at-k at-pad">À peser pour le batch ${i + 1} <small>${Object.values(ck).filter(Boolean).length}/${items.length}</small></h2>${items.map(([g, x], n) => `<button class="at-row${ck[n] ? ' done' : ''}" data-at="atb-chk" data-n="${n}" aria-pressed="${!!ck[n]}"><span class="at-ck">${ck[n] ? '✓' : ''}</span><span class="at-rt"><b>${esc(x.n)}</b><small>${g === 'g' ? 'céréale' : g === 'h' ? `houblon d’ébullition${num(x.t) !== null ? ' · ' + x.t + ' min' : ''}` : g === 'w' ? 'whirlpool / hop-stand' : 'autre ingrédient'}</small></span><span class="at-tag">${num(x.q) !== null ? f(x.q, x.q < 10 ? 2 : 0) + ' kg' : '—'}</span></button>`).join('') || '<div class="at-pad at-sub">Aucun ingrédient sur ce batch.</div>'}</section>
      ${i === 0 && (l.levures || []).some(x => x.n) ? `<section class="at-card at-pad"><h2 class="at-k">Levure du lot</h2>${atbIng(l.levures)}</section>` : ''}`;
  }
  if (st.k === 'bilan') {
    const k = calc(l), g = x => k['b' + i + '.' + x];
    const tiles = [['Volume en FV', f(g('vfv'), 0), 'L'], ['Densité pré-ébu', sg(num(b.proc?.pb_d)), ''], ['°Plato', f(g('plato'), 1), '°P'], ['Rendement', g('rdt') != null ? f(g('rdt') * 100, 1) : '—', '%'], ['IBU estimés', f(g('ibu'), 0), ''], ['Couleur', f(g('ebc'), 0), 'EBC']];
    const last = i >= (l.nb || l.batches.length) - 1;
    return `<section class="at-card at-pad"><div class="atb-cons">${tiles.map(([n, v, u]) => `<div><small>${esc(n)}</small><b>${esc(v)}${u ? ' ' + u : ''}</b></div>`).join('')}</div></section>
      ${ATB.slice(1, -1).filter(x => x.f && !x.f.some(([p]) => num(getP(b, p)) !== null)).length ? `<section class="at-card at-pad"><div class="at-sub">Étapes sans aucune donnée : ${ATB.slice(1, -1).filter(x => x.f && !x.f.some(([p]) => num(getP(b, p)) !== null)).map(x => esc(x.t)).join(', ')}. Tu peux y revenir en touchant l’étape en haut.</div></section>` : ''}
      ${last ? `<button class="at-big" data-at="atb-finish">Terminer : passer le lot en fermentation</button>` : `<button class="at-big" data-at="atb-nextbatch">Batch ${i + 2} : commencer</button>`}`;
  }
  let extra = '';
  if (st.k === 'ebullition' && (b.boil || []).some(x => x.n)) extra = `<section class="at-card at-pad"><h2 class="at-k">Ajouts de houblon</h2>${atbIng([...(b.boil || [])].sort((x, y) => (num(y.t) ?? 999) - (num(x.t) ?? 999)), 'kg', x => num(x.t) !== null ? `à ${x.t} min de la fin` : 'début d’ébullition')}<div class="at-sub" style="margin-top:6px">Le chrono sonne 1 min avant chaque ajout, puis au moment de l’ajout.</div></section>`;
  if (st.k === 'hopstand') extra = (b.wp || []).some(x => x.n) ? `<section class="at-card at-pad"><h2 class="at-k">Houblons du whirlpool</h2>${atbIng(b.wp, 'kg', x => num(x.t) !== null ? x.t + ' °C' : '')}</section>` : `<section class="at-card at-pad"><div class="at-sub">Pas de houblon de whirlpool dans ce batch : tu peux passer cette étape.</div></section>`;
  if (st.k === 'entonnage') { const k = calc(l), dil = k['b' + i + '.dil']; extra = `<section class="at-card at-pad"><div class="atb-cons"><div><small>Volume en FV</small><b data-atv="vfv">${f(k['b' + i + '.vfv'], 0)} L</b></div><div><small>Dilution conseillée</small><b>${num(dil) ? f(dil, 0) + ' L' : '—'}</b></div></div></section>`; }
  return (st.tm ? atbTimer(id, i, st.tm) : '') + `<section class="at-card at-pad atb-fields">${st.f.map(x => atbField(l, i, x)).join('')}</section>` + extra;
}
function vAtBrew() {
  const a = S.atBrew, l = S.lots[a.id]; const nb = l.nb || l.batches.length || 1;
  if (!l.batches?.length) l.batches = [emptyBatch()];
  a.b = Math.min(Math.max(0, a.b | 0), l.batches.length - 1); a.s = Math.min(Math.max(0, a.s | 0), ATB.length - 1);
  const st = ATB[a.s];
  return `<header class="at-h"><div><div class="at-sub">${esc(l.lot)} · ${esc(l.recette || '')}${nb > 1 ? ` · batch ${a.b + 1}/${nb}` : ''}${atCuve(a.id) ? ' · ' + esc(atCuve(a.id)) : ''}</div><h1>${esc(st.t)}</h1></div><button class="at-ico" data-at="atb-quit" aria-label="Quitter le tunnel (les données restent enregistrées)" title="Quitter le tunnel">✕</button></header>
    <nav class="atb-steps" aria-label="Étapes">${ATB.map((x, n) => { const done = x.f ? x.f.some(([p]) => num(getP(l.batches[a.b], p)) !== null) : false; return `<button data-at="atb-go" data-s="${n}"${n === a.s ? ' aria-current="step"' : ''} class="${done ? 'done' : ''}">${done && n !== a.s ? '✓ ' : ''}${esc(x.t)}</button>`; }).join('')}</nav>
    <main class="at-main">${atbStepBody(a.id, a.b, a.s)}
      ${st.k !== 'bilan' ? `<div class="atb-nav">${a.s > 0 ? '<button class="at-big ghost" data-at="atb-prev" aria-label="Étape précédente">←</button>' : ''}<button class="at-big" data-at="atb-next">${a.s === 0 ? 'Tout est prêt : commencer' : `${esc(ATB[a.s + 1].t)} →`}</button></div>` : `<div class="atb-nav"><button class="at-big ghost wide" data-at="atb-prev">← Revenir à l’entonnage</button></div>`}
    </main>`;
}

/* ---- saisie : enregistrée à chaque champ quitté, avec les mêmes bornes que le Bureau */
function atbInput(inp) {
  const a = S.atBrew, l = S.lots[a?.id]; if (!l) return;
  const p = inp.dataset.atf, full = `batches.${a.b}.${p}`; let v = parseNum(inp.value);
  const u = ATB.flatMap(s => s.f || []).find(x => x[0] === p)?.[2];
  if (v !== null && u === 'SG' && v > 2) v = v / 1000;
  if (v !== null) { const rg = RANGES.find(([re]) => re.test(full)); if (rg && (v < rg[1] || v > rg[2])) { toast(`Valeur inhabituelle : attendu ${rg[3]}`); inp.classList.add('bad'); return; } }
  inp.classList.remove('bad');
  if (num(getP(l, full)) === v) return;
  setP(l, full, v); queue('lot', a.id);
  if (v !== null) inp.value = atbFmt(v, u);
  const ck = atbCheck(l, p, v), el = app.querySelector(`[data-atc="${CSS.escape(p)}"]`); if (el) { el.className = 'atb-c ' + ck.cls; el.textContent = ck.txt; }
  const vf = app.querySelector('[data-atv="vfv"]'); if (vf) vf.textContent = f(calc(l)['b' + a.b + '.vfv'], 0) + ' L';
}
app.addEventListener('change', e => { if (e.target.dataset?.atf) atbInput(e.target); });
app.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.dataset?.atf) return; e.preventDefault(); atbInput(e.target);
  const ins = [...app.querySelectorAll('[data-atf]')], n = ins.indexOf(e.target); if (ins[n + 1]) ins[n + 1].focus(); else e.target.blur();
});
function atbGo(s) { const f0 = document.activeElement; if (f0?.dataset?.atf) atbInput(f0); S.atBrew.s = s; atbSave(); window.scrollTo(0, 0); render(); }

document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-at^="atb-"]'); if (!b) return;
  const act = b.dataset.at, A = S.atBrew;
  if (act === 'atb-open') { const l = S.lots[b.dataset.id]; S.atBrew = { id: b.dataset.id, b: 0, s: 0 }; if (l) { const s = atbResume(l, 0); S.atBrew.s = s > 1 ? s : 0; } atbSave(); window.scrollTo(0, 0); render(); return; }
  if (act === 'atb-start') {
    const p = atbPlanned()[+b.dataset.n]; if (!p) return;
    const n = { lot: nextLotNo(), rec: p.rec, nom: p.rec ? '' : p.nom, date: Math.abs(diffD(p.d, TODAY)) <= 1 ? TODAY : p.d, cuve: p.cuve, nb: p.nb };
    if (!window.confirm(`Créer le lot ${n.lot} (${p.nom}, ${p.nb} batch${p.nb > 1 ? 's' : ''}, ${p.cuve}) et lancer le brassage ?`)) return;
    S.newLotLink = { c: p.cuve, s: p.d }; const id = createLotFrom(n);
    if (!id) { toast(n.err || 'Lot non créé'); return; }
    S.atBrew = { id, b: 0, s: 0 }; atbSave(); window.scrollTo(0, 0); render(); return;
  }
  if (act === 'atb-other') { S.newLot = { lot: nextLotNo(), rec: '', nom: '', date: TODAY, cuve: '', nb: 1 }; atelierSet(false); go('brassage', { newLot: S.newLot }); return; }
  if (!A || !S.lots[A.id]) return;
  if (act === 'atb-quit') { const f0 = document.activeElement; if (f0?.dataset?.atf) atbInput(f0); S.atBrew = null; atbSave(); window.scrollTo(0, 0); render(); return; }
  if (act === 'atb-go') { atbGo(+b.dataset.s); return; }
  if (act === 'atb-next') { atbGo(Math.min(ATB.length - 1, A.s + 1)); return; }
  if (act === 'atb-prev') { atbGo(Math.max(0, A.s - 1)); return; }
  if (act === 'atb-chk') { const k = A.id + '|' + A.b, o = S.atChk[k] = S.atChk[k] || {}; o[b.dataset.n] = !o[b.dataset.n]; render(); return; }
  if (act === 'atb-tmr') { const st = ATB[A.s]; const f0 = document.activeElement; if (f0?.dataset?.atf) atbInput(f0); startTimer(A.id, A.b, b.dataset.k || st.tm); return; }
  if (act === 'atb-tact') { if (b.dataset.a === 'stop' && !window.confirm('Arrêter ce chrono ?')) return; timerAct(b.dataset.id, b.dataset.a); return; }
  if (act === 'atb-nextbatch') { A.b++; A.s = 0; atbSave(); window.scrollTo(0, 0); render(); return; }
  if (act === 'atb-finish') {
    const l = S.lots[A.id]; if (!window.confirm(`Passer le lot ${l.lot} en fermentation ?`)) return;
    const prev = l.statut; l.statut = 'En fermentation'; queue('lot', A.id); const id = A.id;
    S.atBrew = null; atbSave(); S.atTab = 'jour'; window.scrollTo(0, 0); render();
    toast(`Lot ${l.lot} en fermentation`, () => { const x = S.lots[id]; if (x) { x.statut = prev; queue('lot', id); render(); } });
  }
});

/* ---- chronos en cours visibles sur tous les écrans de l'Atelier (un toucher ramène à l'étape) */
function atbTimerStrip() {
  const run = TIMERS.filter(t => !t.ended || elapsed(t) - t.dur * 60 < 1800); if (!run.length) return '';
  return `<div class="atb-strip">${run.map(t => { const [lid, i, k] = t.id.split('|'); const left = t.dur * 60 - elapsed(t); return `<button data-at="atb-totimer" data-id="${esc(lid)}" data-b="${esc(i)}" data-k="${esc(k)}"><span>⏱ ${esc(t.short)} · ${esc(S.lots[lid]?.lot || '')}</span><b data-tleft="${esc(t.id)}">${left <= 0 ? 'Terminé' : mmss(left)}</b></button>`; }).join('')}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-at="atb-totimer"]'); if (!b || !S.lots[b.dataset.id]) return;
  S.atTab = 'brass'; S.atBrew = { id: b.dataset.id, b: +b.dataset.b || 0, s: Math.max(0, ATB.findIndex(x => x.tm === b.dataset.k)) }; atbSave(); window.scrollTo(0, 0); render();
});

/* la barre de progression du chrono avance chaque seconde, comme le décompte */
setInterval(() => { app.querySelectorAll('[data-tbar]').forEach(n => { const t = TIMERS.find(x => x.id === n.dataset.tbar); if (t) n.style.width = Math.min(100, Math.max(0, elapsed(t) / (t.dur * 60) * 100)).toFixed(1) + '%'; }); }, 1000);
