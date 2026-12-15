/* Production IBC · 16-consignes-mode-brasserie.js — Consignes, mode brasserie, fin de fermentation, minuteurs */
'use strict';
/* ====================================================================== consignes de recette, cibles et contrôles de cohérence */
const CIBLES = [
  ['mash_t', 'T° empâtage', '°C', 'f1'], ['mash_dur', 'Durée empâtage', 'min', 'f0'], ['mash_ph', 'pH maische', '', 'f2'], ['boil_dur', 'Durée ébullition', 'min', 'f0'],
  ['hs_min', 'Hop-stand', 'min', 'f0'], ['hs_t', 'T° hop-stand', '°C', 'f0'], ['t_ferm', 'T° entonnage / fermentation', '°C', 'f1'],
];
/* champ du batch -> [consigne, tolérance, absolue (sinon relative)] */
const TGT = { mash_t: ['mash_t', 1, 1], mash_dur: ['mash_dur', 10, 1], mash_ph: ['mash_ph', 0.15, 1], pb_vol: ['pb_vol', 0.03, 0], pb_d: ['og', 0.003, 1], boil_dur: ['boil_dur', 5, 1], hs_min: ['hs_min', 5, 1], hs_t: ['hs_t', 2, 1], t_cool: ['t_ferm', 1, 1] };
const RANGES = [
  [/\.(q|pu)$/, 0, 100000, 'une valeur positive'],
  [/(_d|\.dens|\.di)$/, 0.990, 1.150, 'une densité entre 0,990 et 1,150'],
  [/ph$/i, 2.8, 7, 'un pH entre 2,8 et 7'],
  [/proc\.(mash_t_eau|mash_t|mash_t2|sp_t|hs_t|t_cool)$/, 0, 100, 'une température entre 0 et 100 °C'],
  [/(proc\.(mash_vol|sp_vol|pb_vol|eau_hors)|eau\.vol|\.ajout|\.pertes|volBatch)$/, 0, 6000, 'un volume entre 0 et 6 000 L'],
  [/proc\.(mash_dur|boil_dur)$/, 0, 240, 'une durée entre 0 et 240 min'],
  [/proc\.hs_min$/, 0, 180, 'une durée entre 0 et 180 min'],
  [/(^|\|)alc$/, 0, 16, 'un ALC entre 0 et 16 % vol'],
  [/cible\.(og|fg)$/, 0.990, 1.150, 'une densité entre 0,990 et 1,150'],
  [/cible\.(rdt|att)$/, 30, 100, 'un pourcentage entre 30 et 100'],
  [/cible\.(ibu)$/, 0, 200, 'une amertume entre 0 et 200 IBU'],
  [/cible\.(ebc)$/, 0, 400, 'une couleur entre 0 et 400 EBC'],
  [/cible\.(dose_chaud|dose_froid)$/, 0, 40, 'un dosage entre 0 et 40 g/L'],
  [/cible\.(mash_t|hs_t|t_ferm)$/, 0, 100, 'une température entre 0 et 100 °C'],
];
const recOfLot = l => (l && recByName(l.recette)?.[1]) || null;
function vConsignes(id) {
  const k = ['rec', id];
  return `<section class="card z-brw"><h3>Consignes de brassage <small>affichées comme cibles le jour du brassage</small></h3>
    <div class="fields">${CIBLES.map(([c, label, unit]) => fld(k, 'cible.' + c, label, unit)).join('')}</div></section>`;
}
function uxPass() {
  const l = S.view === 'brassage' ? S.lots[S.cur] : null, rl = recOfLot(l), cib = { ...(rl?.cible || {}), pb_vol: num(rl?.cible?.pb_vol) ?? recPb(rl) };
  app.querySelectorAll('input[data-t="n"][data-k]').forEach(inp => {
    const fldEl = inp.closest('.fld'); const path = inp.dataset.k.split('|')[2] || '';
    const v = parseNum(inp.value); let msg = '', cls = '';
    const rg = RANGES.find(([re]) => re.test(path) || re.test(inp.dataset.k));
    if (rg && v !== null && (v < rg[1] || v > rg[2])) { msg = `Inhabituel : on attend ${rg[3]}`; cls = 'bad'; }
    const m = /^batches\.\d+\.proc\.(\w+)$/.exec(path), t = m && TGT[m[1]], cv = t ? num(cib[t[0]]) : null;
    let tip = '';
    if (cv !== null) {
      const fmt = t[0] === 'og' ? sg(cv) : f(cv, cv % 1 ? (t[0] === 'mash_ph' ? 2 : 1) : 0);
      tip = `cible ${fmt}`;
      if (v !== null && !cls) {
        const d = v - cv, lim = t[2] ? t[1] : Math.abs(cv) * t[1];
        tip += ` · écart ${d >= 0 ? '+' : ''}${t[0] === 'og' ? (d * 1000).toFixed(0) + ' pts' : f(d, Math.abs(d) < 10 && d % 1 ? (t[0] === 'mash_ph' ? 2 : 1) : 0)}`;
        cls = Math.abs(d) <= lim ? 'ok' : Math.abs(d) <= 2 * lim ? 'warn' : 'bad';
      }
    }
    if (fldEl) {
      let h = fldEl.querySelector(':scope>.hint');
      const txt = [msg, tip].filter(Boolean).join(' · ');
      if (!txt && h) h.remove();
      if (txt) { if (!h) { h = document.createElement('span'); h.className = 'hint'; fldEl.appendChild(h); } h.textContent = txt; }
      fldEl.classList.toggle('t-ok', cls === 'ok'); fldEl.classList.toggle('t-warn', cls === 'warn'); fldEl.classList.toggle('t-bad', cls === 'bad');
    }
    if (S.big) addStepper(inp);
  });
  if (S.big) ['fm-dens', 'fm-t', 'fm-ph'].forEach(i => { const n = document.getElementById(i); if (n) addStepper(n); });
}
/* densité saisie en points (1053 ou 53) -> 1,053 */
app.addEventListener('change', e => {
  const el = e.target; if (!el.matches?.('input[data-t="n"][data-k]')) return;
  const path = el.dataset.k.split('|')[2] || ''; if (!/(_d|\.dens|\.di|cible\.(og|fg))$/.test(path)) return;
  let v = parseNum(el.value); if (v === null) return;
  const was = v;
  if (v >= 990 && v <= 1200) v = v / 1000; else if (v >= 20 && v <= 200 && !/fg$/.test(path)) v = 1 + v / 1000; else return;
  el.value = String(v.toFixed(3)).replace('.', ',');
  el.dispatchEvent(new Event('input', { bubbles: true }));
  toast(`${f(was, 0)} compris comme ${sg(v)}`);
});

/* ====================================================================== mode brasserie : grands boutons et pas + / − */
try { S.big = localStorage.getItem('ibc-big') === '1'; } catch (e) { S.big = false; }
document.documentElement.classList.toggle('big', !!S.big);
function setBig(on) { S.big = on; try { localStorage.setItem('ibc-big', on ? '1' : '0'); } catch (e) { /* préférence non gardée */ } document.documentElement.classList.toggle('big', on); render(); renderMenu(); }
function stepOf(inp) {
  const u = inp.parentElement?.querySelector('i')?.textContent || '', l = inp.closest('.fld')?.querySelector('.l')?.textContent || '', id = inp.id;
  if (id === 'fm-dens' || u === 'SG') return 0.001;
  if (id === 'fm-ph' || /pH/.test(l)) return 0.05;
  if (u === '°C' || id === 'fm-t') return 0.5;
  if (u === 'L') return 10; if (u === 'min') return 5; if (u === 'g' || u === 'mL') return 10; if (u === 'kg') return 1;
  return 0;
}
function addStepper(inp) {
  if (inp.dataset.stp || inp.closest('.ing-r')) return; const st = stepOf(inp); if (!st) return;
  inp.dataset.stp = st; const box = inp.parentElement; box.classList.add('has-stp');
  const mk = (d, t) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'stp'; b.textContent = t; b.dataset.act = 'stp'; b.dataset.d = d; b.setAttribute('aria-label', d > 0 ? 'Augmenter' : 'Diminuer'); return b; };
  box.insertBefore(mk(-1, '−'), inp); box.appendChild(mk(1, '+'));
}
function doStep(btn) {
  const inp = btn.parentElement.querySelector('input'); if (!inp) return; const st = +inp.dataset.stp, d = +btn.dataset.d;
  const hint = inp.closest('.fld')?.querySelector('.hint')?.textContent || '', cm = /cible ([\d,]+)/.exec(hint);
  let v = parseNum(inp.value); if (v === null) v = cm ? parseNum(cm[1]) : (st === 0.001 ? 1.050 : 0); else v += d * st;
  const dec = st < 0.01 ? 3 : st < 0.1 ? 2 : st < 1 ? 1 : 0;
  inp.value = v.toFixed(dec).replace('.', ',');
  inp.dispatchEvent(new Event('input', { bubbles: true }));
}

/* ====================================================================== fermentation terminée */
function fermReady(l) {
  if (l.statut !== 'En fermentation') return null;
  const fm = (l.ferm || []).filter(x => x.d), dens = fm.filter(x => num(x.dens));
  if (dens.length < 3) return null;
  const last = dens.slice(-3), span = diffD(last[2].d, last[0].d), vals = last.map(x => x.dens);
  const after = fm.filter(x => x.d >= last[0].d && /cold|crash|\bcc\b/i.test(x.note || ''));
  if (after.length) return null;
  const fg = num(recOfLot(l)?.cible?.fg);
  if (span >= 2 && Math.max(...vals) - Math.min(...vals) <= 0.001) return { why: `densité stable à ${sg(vals[2])} depuis ${span} jours`, dens: vals[2] };
  if (fg !== null && vals[2] <= fg + 0.001) return { why: `DF visée atteinte (${sg(vals[2])} pour ${sg(fg)})`, dens: vals[2] };
  return null;
}
function vReady() {
  const lim = addD(TODAY, -120), r = lotsSorted().filter(([, l]) => l.date && l.date >= lim).map(([id, l]) => [id, l, fermReady(l)]).filter(x => x[2]);
  if (!r.length) return '';
  return `<section class="card z-fer"><h3>Fermentations terminées <small>prêtes pour le cold crash ?</small></h3><div class="tasks">${r.map(([id, l, w]) =>
    `<div class="task"><span class="pill s-fermentation">Prêt</span><span class="tk">${bdot(beerCol(l.recette))}<b>${esc(l.lot)}</b> · ${esc(l.recette || '')}${l.cuve ? ' · ' + esc(l.cuve) : ''}<small>${esc(w.why)}${qualState(l) === 'ok' ? ' · qualité libérée' : ' · fiche qualité à faire'}</small></span>
      <span class="acts"><button class="btn sm" data-act="golot" data-id="${esc(id)}">Voir la courbe</button><button class="btn sm pri" data-act="cc-note" data-id="${esc(id)}">Noter le cold crash</button></span></div>`).join('')}</div></section>`;
}
function noteCC(id) {
  const l = S.lots[id]; if (!l) return; const m = { d: TODAY, dens: null, t: null, ph: null, note: 'Cold crash' };
  l.ferm = l.ferm || []; l.ferm.push(m); l.ferm.sort((a, b) => (a.d || '').localeCompare(b.d || '')); queue('lot', id); render();
  toast(`Cold crash noté pour ${l.lot}`, () => { const a = S.lots[id]?.ferm, k = a ? a.indexOf(m) : -1; if (k >= 0) { a.splice(k, 1); queue('lot', id); render(); } });
}

/* ====================================================================== minuteurs de brassage */
let TIMERS = []; try { TIMERS = JSON.parse(localStorage.getItem('ibc-timers') || '[]'); } catch (e) { TIMERS = []; }
const saveTimers = () => { try { localStorage.setItem('ibc-timers', JSON.stringify(TIMERS)); } catch (e) { /* minuteurs non gardés au rechargement */ } };
let actx = null, wake = null;
function beep(n = 3) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    for (let i = 0; i < n; i++) { const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + i * 0.45; o.frequency.value = 1046; o.type = 'square'; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3); o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 0.32); }
  } catch (e) { /* son indisponible */ }
}
async function alarm(msg) {
  beep(4); try { navigator.vibrate?.([400, 150, 400, 150, 700]); } catch (e) { /* pas de vibreur */ }
  toast('⏰ ' + msg);
  try { if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') { const r = await navigator.serviceWorker?.getRegistration?.(); if (r) r.showNotification('Production IBC', { body: msg, tag: 'ibc-timer', renotify: true }); else new Notification('Production IBC', { body: msg }); } } catch (e) { /* notification refusée */ }
}
async function keepAwake() { try { if (TIMERS.some(t => !t.paused) && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } if (!TIMERS.some(t => !t.paused) && wake) { await wake.release(); wake = null; } } catch (e) { wake = null; } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
const elapsed = t => ((t.paused || Date.now()) - t.start) / 1000;
const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
function timerDefs(l, i) {
  const b = l.batches?.[i] || {}, p = b.proc || {}, c = recOfLot(l)?.cible || {}, nm = `${l.lot} · batch ${i + 1}`;
  const boil = num(p.boil_dur) ?? num(c.boil_dur) ?? 60, alerts = [];
  for (const x of b.boil || []) { if (!x.n) continue; const t = num(x.t); const at = t === null || t >= boil ? 0 : (boil - t) * 60; const q = num(x.q) !== null ? ` ${f(x.q, x.q < 10 ? 2 : 0)} kg` : ''; if (at > 60) alerts.push({ at: at - 60, msg: `Dans 1 min : ${x.n}${q}` }); alerts.push({ at, msg: `Ajout : ${x.n}${q}${t !== null ? ' (' + t + ' min)' : ''}` }); }
  return [
    { k: 'mash', label: 'Empâtage', dur: num(p.mash_dur) ?? num(c.mash_dur) ?? 60, alerts: [], nm },
    { k: 'boil', label: 'Ébullition', dur: boil, alerts: alerts.sort((a, z) => a.at - z.at), nm },
    { k: 'hs', label: 'Hop-stand', dur: num(p.hs_min) ?? num(c.hs_min) ?? 20, alerts: [], nm },
  ];
}
function startTimer(lid, i, k) {
  const l = S.lots[lid]; if (!l) return; const d = timerDefs(l, i).find(x => x.k === k); if (!d) return;
  beep(1);
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* facultatif */ }
  const id = `${lid}|${i}|${k}`; TIMERS = TIMERS.filter(t => t.id !== id);
  TIMERS.push({ id, label: `${d.label} · ${d.nm}`, short: d.label, start: Date.now(), dur: d.dur, paused: 0, alerts: d.alerts.map(a => ({ ...a, done: false })), ended: false });
  saveTimers(); keepAwake(); tick(); render();
}
function timerAct(id, a) {
  const t = TIMERS.find(x => x.id === id); if (!t) return;
  if (a === 'pause') { if (t.paused) { t.start += Date.now() - t.paused; t.paused = 0; } else t.paused = Date.now(); }
  if (a === 'stop') TIMERS = TIMERS.filter(x => x !== t);
  if (a === 'plus') t.dur += 5;
  saveTimers(); keepAwake(); tick(); render();
}
function vTimers(lid, i) {
  const l = S.lots[lid]; if (!l) return '';
  return `<section class="card c3 timers"><h3>Minuteurs <small>alarme sonore, vibration et notification ; écran gardé allumé</small></h3><div class="tmr-row">${timerDefs(l, i).map(d => {
    const id = `${lid}|${i}|${d.k}`, t = TIMERS.find(x => x.id === id);
    if (!t) return `<button class="btn tmr-go" data-act="tmr-start" data-id="${esc(lid)}" data-b="${i}" data-k="${d.k}">▶ ${esc(d.label)} <small>${f(d.dur, 0)} min${d.alerts.length ? ' · ' + d.alerts.filter(a => !/^Dans/.test(a.msg)).length + ' ajout(s)' : ''}</small></button>`;
    return `<div class="tmr on" data-tid="${esc(id)}"><b>${esc(d.label)}</b><span class="tmr-left" data-tleft="${esc(id)}">${mmss(t.dur * 60 - elapsed(t))}</span><span class="tmr-next" data-tnext="${esc(id)}"></span>
      <span class="row" style="gap:6px"><button class="btn sm" data-act="tmr" data-a="pause" data-id="${esc(id)}">${t.paused ? 'Reprendre' : 'Pause'}</button><button class="btn sm" data-act="tmr" data-a="plus" data-id="${esc(id)}">+5 min</button><button class="btn sm ghost" data-act="tmr" data-a="stop" data-id="${esc(id)}">Arrêter</button></span></div>`;
  }).join('')}</div></section>`;
}
function tick() {
  for (const t of TIMERS) {
    const e = elapsed(t);
    for (const a of t.alerts) if (!a.done && e >= a.at) { a.done = true; if (e - a.at < 300) alarm(`${a.msg} · ${t.label.split(' · ').slice(1).join(' · ')}`); saveTimers(); }
    if (!t.ended && e >= t.dur * 60) { t.ended = true; saveTimers(); if (e - t.dur * 60 < 600) alarm(`${t.short} terminé · ${t.label.split(' · ').slice(1).join(' · ')}`); }
  }
  const bar = $('#timerbar'), run = TIMERS.filter(t => !t.ended || elapsed(t) - t.dur * 60 < 3600);
  if (bar) {
    bar.hidden = !run.length || S.view === 'brassage';
    bar.innerHTML = run.map(t => { const left = t.dur * 60 - elapsed(t); return `<button class="tb${left <= 0 ? ' done' : ''}" data-act="tmr-open" data-id="${esc(t.id)}">${esc(t.short)} <b>${left <= 0 ? 'terminé' : mmss(left)}</b>${t.paused ? ' ⏸' : ''}</button>`; }).join('');
  }
  app.querySelectorAll('[data-tleft]').forEach(n => { const t = TIMERS.find(x => x.id === n.dataset.tleft); if (!t) return; const left = t.dur * 60 - elapsed(t); n.textContent = left <= 0 ? 'Terminé' : mmss(left); n.classList.toggle('done', left <= 0); });
  app.querySelectorAll('[data-tnext]').forEach(n => { const t = TIMERS.find(x => x.id === n.dataset.tnext); const a = t?.alerts.find(x => !x.done && !/^Dans/.test(x.msg)); n.textContent = a ? `${a.msg.replace(/^Ajout : /, '')} dans ${mmss(a.at - elapsed(t))}` : ''; });
}
setInterval(tick, 1000);
document.addEventListener('pointerdown', () => { try { if (actx?.state === 'suspended') actx.resume(); } catch (e) { /* rien */ } }, { passive: true });
