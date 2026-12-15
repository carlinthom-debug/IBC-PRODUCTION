/* Production IBC · 18-cinetique-ph.js — Cinétique par fermenteur et suivi du pH */
'use strict';
/* ====================================================================== cinétique par fermenteur et suivi du pH */
const PAL_APP = { ev: { DH: 'var(--c-dh)', Purge: 'var(--c-x)', Ajout: 'var(--c-fr)', CC: 'var(--c-cc)' }, dens: 'var(--c-cc)', di: 'var(--bad)', ph: 'var(--hop)', phb: 'var(--copper)', t: 'var(--c-pk)', fg: 'var(--muted)', grid: 'var(--line)', text: 'var(--muted)', mono: 'var(--f-mono)' };
const PAL_PRINT = { ev: { DH: '#3F7A2A', Purge: '#6B716C', Ajout: '#B23C79', CC: '#2E64A8' }, dens: '#2E64A8', di: '#A8241C', ph: '#3F7A2A', phb: '#A4561A', t: '#74479E', fg: '#777', grid: '#d6d6d6', text: '#555', mono: 'ui-monospace,monospace' };
const lotCuves = l => { const s = []; const add = c => { if (c && !s.includes(c)) s.push(c); }; add(l.cuve); for (const m of l.ferm || []) add(m.cuve); return s.length ? s : ['']; };
const cuveOf = (l, m) => m.cuve || l.cuve || '';
/* événements de fermentation : dry-hop, purge, ajout, cold crash
   sources : remarques des mesures, dry-hop du lot (J+), planning de la cuve (DH, purge, Fruit, CC) */
const EV_LABEL = { DH: 'Dry-hop', Purge: 'Purge', Ajout: 'Ajout', CC: 'Cold crash' };
function evOfNote(n) {
  const t = String(n || '').toLowerCase(), out = [];
  if (/dry|\bdh\d?\b|houblonnage/.test(t)) out.push('DH');
  if (/purge/.test(t)) out.push('Purge');
  if (/ajout|fruit|addition|lactose|vanille|caf[ée]|cacao|sucre/.test(t) && !out.includes('DH')) out.push('Ajout');
  if (/cold|crash|\bcc\b/.test(t)) out.push('CC');
  return out;
}
function kinEvents(l, cuve) {
  const ev = new Map(), add = (type, d, info, src) => {
    if (!d) return; const k = type + d, e = ev.get(k);
    if (e) { if (info && !e.info.includes(info)) e.info.push(info); if (src !== 'plan') e.plan = false; return; }
    ev.set(k, { type, d, info: info ? [info] : [], plan: src === 'plan' });
  };
  for (const m of l.ferm || []) if (m.d && cuveOf(l, m) === cuve) for (const t of evOfNote(m.note)) add(t, m.d, m.note, 'note');
  if (l.date && cuve === lotCuves(l)[0]) for (const x of l.dh || []) { const j = num(x.j); if (j === null || !x.n) continue; add('DH', addD(l.date, j), `${x.n}${num(x.q) !== null ? ' ' + f(x.q, x.q < 10 ? 2 : 1) + ' kg' : ''} (J+${j})`, 'lot'); }
  const p = cuve && S.plan[cuve];
  if (p && l.date) {
    const cy = cycles(p).find(c => c.start >= addD(l.date, -3) && c.start <= addD(l.date, 3));
    if (cy) for (const [d, e] of Object.entries(p.jours || {})) {
      if (d < cy.start || d > cy.end) continue;
      for (const c of e.codes || []) { const t = c === 'DH' ? 'DH' : c === 'purge' ? 'Purge' : c === 'Fruit' ? 'Ajout' : c === 'CC' ? 'CC' : null; if (t) add(t, d, e.note && !/^(B|DH|CC|F|C|p|ca|K)$/.test(e.note) ? e.note : 'planning', 'plan'); }
    }
  }
  return [...ev.values()].map(e => ({ ...e, plan: e.plan && e.d > TODAY })).sort((a, b) => a.d.localeCompare(b.d) || a.type.localeCompare(b.type));
}
function mean(a) { const v = a.filter(x => num(x) !== null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; }
function kinSVG(l, c, cuve, P, W = 680) {
  const ms = (l.ferm || []).filter(m => m.d && cuveOf(l, m) === cuve).sort((a, b) => a.d.localeCompare(b.d));
  const dens = ms.filter(m => num(m.dens) !== null), phs = ms.filter(m => num(m.ph) !== null), ts = ms.filter(m => num(m.t) !== null);
  const nb = (l.batches || []).slice(0, l.nb || 1);
  const phBrew = l.date ? [['Maische', mean(nb.map(b => b.proc?.mash_ph))], ['Pré-ébullition', mean(nb.map(b => b.proc?.pb_ph))]].filter(x => x[1] !== null) : [];
  if (!dens.length && !phs.length && !ts.length) return `<p class="kin-empty">Pas encore de mesure${cuve ? ' dans ' + esc(cuve) : ''} : la courbe démarre à la première densité (DI du lot en J+0).</p>`;
  const evs = kinEvents(l, cuve);
  const tx = d => parseD(d).getTime(), allD = ms.map(m => tx(m.d)).concat(l.date ? [tx(l.date)] : []).concat(evs.map(e => tx(e.d)));
  let x0 = Math.min(...allD), x1 = Math.max(...allD); if (x1 - x0 < 7 * 864e5) x1 = x0 + 7 * 864e5;
  const L = 50, R = 42, H1 = 170, H2 = 120, G = 34, T = 20 + (evs.length ? 30 : 0), B = 26, H = T + H1 + G + H2 + B;
  const X = t => L + (t - x0) / (x1 - x0) * (W - L - R);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Cinétique de fermentation${cuve ? ' ' + esc(cuve) : ''} : densité, pH et température" style="font-family:${P.mono};font-size:11px">`;
  const txt = (x, y, t, a = 'end', col = P.text) => `<text x="${x}" y="${y}" text-anchor="${a}" style="fill:${col}">${t}</text>`;
  const hl = (y) => `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="${P.grid}" stroke-width="1"/>`;
  /* --- panneau 1 : densité */
  const fg = num(recOfLot(l)?.cible?.fg), di = c.di;
  const dv = dens.map(m => m.dens).concat(di ? [di] : []).concat(fg !== null ? [fg] : []);
  if (dv.length) {
    const y0 = Math.floor((Math.min(...dv) - .003) * 200) / 200, y1 = Math.ceil((Math.max(...dv) + .003) * 200) / 200;
    const Y = v => T + (y1 - v) / (y1 - y0) * H1;
    for (let i = 0; i <= 4; i++) { const v = y0 + (y1 - y0) * i / 4; s += hl(Y(v)) + txt(L - 6, Y(v) + 4, v.toFixed(3).replace('.', ',')); }
    s += txt(W - R - 4, T + 12, 'Densité (SG)', 'end');
    if (fg !== null) s += `<line x1="${L}" x2="${W - R}" y1="${Y(fg)}" y2="${Y(fg)}" stroke="${P.fg}" stroke-dasharray="3 4"/>` + txt(W - R - 2, Y(fg) - 4, 'DF visée ' + sg(fg), 'end', P.fg);
    const pts = (di && l.date ? [{ d: l.date, dens: di, di: 1 }] : []).concat(dens);
    if (pts.length > 1) s += `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${X(tx(p.d)).toFixed(1)},${Y(p.dens).toFixed(1)}`).join('')}" fill="none" stroke="${P.dens}" stroke-width="2.2"/>`;
    for (const p of pts) s += p.di ? `<path d="M${X(tx(p.d))},${Y(p.dens) - 6}l6,6l-6,6l-6,-6z" fill="${P.di}"><title>DI ${sg(p.dens)}</title></path>` : `<circle cx="${X(tx(p.d))}" cy="${Y(p.dens)}" r="3.5" fill="${P.dens}"><title>${fmtD(p.d)} : ${sg(p.dens)}${c.pi ? ' · AA ' + f((1 - plato(p.dens) / c.pi) * 100, 0) + ' %' : ''}</title></circle>`;
    const last = dens[dens.length - 1]; if (last && c.pi) { const xl = X(tx(last.d)), right = xl > W - R - 150; s += txt(right ? xl - 6 : xl + 6, Y(last.dens) - 8, `${sg(last.dens)} · AA ${f((1 - plato(last.dens) / c.pi) * 100, 0)} %`, right ? 'end' : 'start', P.dens); }
  } else s += txt(W / 2, T + H1 / 2, 'Pas encore de densité', 'middle');
  /* --- panneau 2 : pH (axe gauche) et T° (axe droite) */
  const top = T + H1 + G;
  const pv = phs.map(m => m.ph).concat(phBrew.map(x => x[1])); const p0 = pv.length ? Math.floor((Math.min(...pv) - .1) * 10) / 10 : 3.8, p1 = pv.length ? Math.ceil((Math.max(...pv) + .1) * 10) / 10 : 5.6;
  const YP = v => top + (p1 - v) / (p1 - p0 || 1) * H2;
  for (let i = 0; i <= 3; i++) { const v = p0 + (p1 - p0) * i / 3; s += hl(YP(v)) + txt(L - 6, YP(v) + 4, f(v, 1)); }
  s += txt(4, top - 10, 'pH', 'start', P.ph) + (ts.length ? txt(W - 4, top - 10, 'T° (°C)', 'end', P.t) : '');
  if (ts.length) {
    const tv = ts.map(m => m.t), t0 = Math.floor(Math.min(...tv) - 1), t1 = Math.ceil(Math.max(...tv) + 1), YT = v => top + (t1 - v) / (t1 - t0 || 1) * H2;
    for (let i = 0; i <= 3; i++) { const v = t0 + (t1 - t0) * i / 3; s += txt(W - R + 6, YT(v) + 4, f(v, 0) + '°', 'start', P.t); }
    s += `<path d="${ts.map((m, i) => `${i ? 'L' : 'M'}${X(tx(m.d)).toFixed(1)},${YT(m.t).toFixed(1)}`).join('')}" fill="none" stroke="${P.t}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  }
  for (const [lab, v] of phBrew) s += `<rect x="${X(tx(l.date)) - 4}" y="${YP(v) - 4}" width="8" height="8" fill="${P.phb}"><title>${lab} : pH ${f(v, 2)}</title></rect>`;
  if (phs.length > 1) s += `<path d="${phs.map((m, i) => `${i ? 'L' : 'M'}${X(tx(m.d)).toFixed(1)},${YP(m.ph).toFixed(1)}`).join('')}" fill="none" stroke="${P.ph}" stroke-width="2"/>`;
  for (const m of phs) s += `<circle cx="${X(tx(m.d))}" cy="${YP(m.ph)}" r="3.2" fill="${P.ph}"><title>${fmtD(m.d)} : pH ${f(m.ph, 2)}</title></circle>`;
  /* --- axe du temps */
  const days = Math.round((x1 - x0) / 864e5), step = Math.max(1, Math.ceil(days / 9));
  for (let k = 0; k <= days; k += step) { const t = x0 + k * 864e5, d = new Date(t); s += txt(X(t), H - 8, `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`, 'middle'); }
  /* --- événements : trait vertical + étiquette en haut (prévu = contour) */
  const rows = [];
  for (const e of evs) {
    const x = X(tx(e.d)), col = P.ev[e.type], lab = e.type === 'CC' ? 'CC' : e.type === 'Purge' ? 'Purge' : e.type === 'Ajout' ? 'Ajout' : 'DH', w = lab.length * 6.6 + 10;
    let r = 0; while ((rows[r] || []).some(([a, b]) => x - w / 2 < b + 3 && x + w / 2 > a - 3)) r++;
    (rows[r] = rows[r] || []).push([x - w / 2, x + w / 2]);
    const y = 4 + (r % 2) * 15, bx = Math.min(Math.max(x - w / 2, 2), W - w - 2);
    const tip = `${EV_LABEL[e.type]}${e.plan ? ' (prévu)' : ''} · ${fmtD(e.d)}${l.date ? ' · J+' + diffD(e.d, l.date) : ''}${e.info.length ? ' · ' + e.info.join(' ; ') : ''}`;
    s += `<g><title>${esc(tip)}</title><line x1="${x}" x2="${x}" y1="${y + 12}" y2="${top + H2}" stroke="${col}" stroke-width="1.4" stroke-dasharray="${e.plan ? '2 4' : '4 3'}" opacity=".85"/>`
      + `<rect x="${bx}" y="${y}" width="${w}" height="13" rx="6.5" fill="${e.plan ? 'none' : col}" stroke="${col}" stroke-width="1.2"/>`
      + `<text x="${bx + w / 2}" y="${y + 10}" text-anchor="middle" style="fill:${e.plan ? col : '#fff'};font-weight:600;font-size:10px">${lab}</text></g>`;
  }
  return s + '</svg>';
}
const kinLegend = P => `<div class="legend" style="color:${P.text}"><span><b style="color:${P.di}">◆</b> DI du lot</span><span><b style="color:${P.dens}">●</b> Densité</span><span><b style="color:${P.ph}">●</b> pH fermentation</span><span><b style="color:${P.phb}">■</b> pH maische et pré-ébullition</span><span><b style="color:${P.t}">- -</b> T° cuve (axe droit)</span><span><b style="color:${P.ev.DH}">▮</b> DH</span><span><b style="color:${P.ev.Purge}">▮</b> Purge</span><span><b style="color:${P.ev.Ajout}">▮</b> Ajout</span><span><b style="color:${P.ev.CC}">▮</b> Cold crash</span><span>contour = prévu au planning</span></div>`;
function chartFerm(l, c, P = PAL_APP) {
  const cuves = lotCuves(l);
  return `<div class="kin-grid${cuves.length > 1 ? ' multi' : ''}">${cuves.map(cv => {
    const n = (l.ferm || []).filter(m => cuveOf(l, m) === cv).length;
    const evs = kinEvents(l, cv);
    return `<figure class="kin"><figcaption><b>${cv ? 'Fermenteur ' + esc(cv) : 'Fermenteur'}</b> · ${n} mesure${n > 1 ? 's' : ''}</figcaption>${kinSVG(l, c, cv, P, cuves.length > 1 ? 560 : 680)}${evs.length ? `<ul class="kin-ev">${evs.map(e => `<li><b style="color:${P.ev[e.type]}">${EV_LABEL[e.type]}</b> ${fmtD(e.d)}${l.date ? ' (J+' + diffD(e.d, l.date) + ')' : ''}${e.plan ? ' · prévu' : ''}${e.info.filter(x => x !== 'planning').length ? ' · ' + esc(e.info.filter(x => x !== 'planning').join(' ; ')) : ''}</li>`).join('')}</ul>` : ''}</figure>`;
  }).join('')}</div>${kinLegend(P)}`;
}
/* --- suivi du pH : du brassage à la fin de fermentation */
function phRows(l) {
  const nb = (l.batches || []).slice(0, l.nb || 1), cib = recOfLot(l)?.cible || {};
  const rows = [['Maische', 'mash_ph', num(cib.mash_ph)], ['First run', 'fr_ph', null], ['Last run', 'lr_ph', null], ['Pré-ébullition', 'pb_ph', null]]
    .map(([lab, k, cv]) => ({ lab, cv, vals: nb.map(b => num(b.proc?.[k])) })).filter(r => r.vals.some(v => v !== null) || r.cv !== null);
  const ferm = [];
  for (const cv of lotCuves(l)) {
    const ph = (l.ferm || []).filter(m => m.d && cuveOf(l, m) === cv && num(m.ph) !== null).sort((a, b) => a.d.localeCompare(b.d));
    if (!ph.length) continue;
    const first = ph[0], last = ph[ph.length - 1], min = ph.reduce((a, m) => m.ph < a.ph ? m : a, ph[0]);
    ferm.push({ cuve: cv, first, last, min, n: ph.length, drop: first !== last ? last.ph - first.ph : null });
  }
  return { nb: nb.length, rows, ferm };
}
function vPhTable(l, cls = 'tbl-wrap') {
  const { nb, rows, ferm } = phRows(l);
  if (!rows.length && !ferm.length) return '<p class="kin-empty">Aucun pH saisi pour ce lot (empâtage, filtration, ébullition ou fermentation).</p>';
  const td = v => `<td class="num">${v !== null ? f(v, 2) : '—'}</td>`;
  const cell = (r, v) => { if (v === null || r.cv === null) return td(v); const d = Math.abs(v - r.cv); return `<td class="num ${d <= 0.15 ? 'm-good' : d <= 0.3 ? 'm-warn' : 'm-bad'}">${f(v, 2)}</td>`; };
  let h = '';
  if (rows.length) h += `<div class="${cls}"><table><thead><tr><th>Brassage</th><th class="r">Cible</th>${Array.from({ length: nb }, (_, i) => `<th class="r">Batch ${i + 1}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td>${r.lab}</td>${td(r.cv)}${r.vals.map(v => cell(r, v)).join('')}</tr>`).join('')}</tbody></table></div>`;
  if (ferm.length) h += `<div class="${cls}"><table><thead><tr><th>Fermentation</th><th class="r">Premier pH</th><th class="r">Plus bas</th><th class="r">Dernier pH</th><th class="r">Évolution</th><th class="r">Mesures</th></tr></thead><tbody>${ferm.map(x => `<tr><td>${x.cuve ? esc(x.cuve) : 'Fermenteur'}</td><td class="num">${f(x.first.ph, 2)} <small>${fmtD(x.first.d).slice(0, 5)}</small></td><td class="num">${f(x.min.ph, 2)} <small>${fmtD(x.min.d).slice(0, 5)}</small></td><td class="num">${f(x.last.ph, 2)} <small>${fmtD(x.last.d).slice(0, 5)}</small></td><td class="num">${x.drop !== null ? (x.drop > 0 ? '+' : '') + f(x.drop, 2) : '—'}</td><td class="num">${x.n}</td></tr>`).join('')}</tbody></table></div>`;
  return h;
}
const cuveSelect = (id, l, cur) => `<label class="fld"><span class="l">Fermenteur</span><span class="in"><select id="fm-cuve">${[''].concat(activeCuveConfigs().map(c => c.id)).map(c => `<option value="${esc(c)}"${c === cur ? ' selected' : ''}>${c ? esc(c) : '—'}</option>`).join('')}</select></span></label>`;
function fmCuveDefault(id) { const l = S.lots[id]; if (!l) return ''; if (S.fmCuve?.[id]) return S.fmCuve[id]; const last = (l.ferm || []).filter(m => m.cuve).pop(); return last?.cuve || l.cuve || ''; }
