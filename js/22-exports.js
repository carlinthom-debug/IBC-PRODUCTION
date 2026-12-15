/* Production IBC · 22-exports.js — Exports CSV et archive Excel */
'use strict';
/* ====================================================================== exports CSV */
const csv = rows => '﻿' + rows.map(r => r.map(v => { const s = v == null ? '' : typeof v === 'number' ? String(Math.round(v * 1000) / 1000).replace('.', ',') : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\r\n');
const save = (name, rows) => saveFile(name, csv(rows), 'Export prêt');
function csvLots() {
  save(`lots_${TODAY}.csv`, [['Lot', 'Recette', 'Date', 'Statut', 'Cuve', 'Batchs', 'DI', 'DF', 'ALC (% vol)', 'Vol FV (L)', 'Vol conditionné (L)', 'Coût matière (€)', '€/L HTDI'],
    ...lotsSorted().map(([lid, l]) => { const c = calc(l); return [l.lot, l.recette, l.date, l.statut, lotCuve(lid), l.nb, c.di, c.df, c.alcReel, c.vfv, c.volCond, c.mat, c.htdi]; })]);
}
function csvCouts() {
  save(`couts_${TODAY}.csv`, [['Lot', 'Recette', 'Date', 'Vol conditionné (L)', 'Matière (€)', 'Droits (€)', 'Emballage (€)', '€/L brut', '€/L HTHD', '€/L HTDI'],
    ...Object.values(S.lots).map(l => ({ l, c: calc(l) })).filter(x => x.c.volCond).map(({ l, c }) => [l.lot, l.recette, l.date, c.volCond, c.mat, c.droits, c.emb, c.brut, c.hthd, c.htdi])]);
}
function csvBesoins() {
  const list = upcoming(), { agg } = besoins(list); const rows = [['Catégorie', 'Article', 'Quantité', 'Unité', 'Brassins', 'Coût estimé (€)']];
  for (const [cat, lab] of [['grains', 'Céréales'], ['houblons', 'Houblons'], ['levures', 'Levures'], ['autres', 'Autres']]) for (const e of agg[cat].values()) { const it = catItem(cat, e.n); rows.push([lab, e.n, e.q, cat === 'levures' ? 'paquets' : cat === 'autres' ? (it?.u || '') : 'kg', e.brews.size, num(it?.p) ? e.q * it.p : null]); }
  rows.push([]); rows.push(['Brassins pris en compte']); for (const b of list) rows.push([b.start, b.cuve, b.nb + ' batch(s)', S.rec[b.rec]?.nom || 'sans recette']);
  save(`commandes_${TODAY}.csv`, rows);
}

/* ====================================================================== archive Excel */
const PROC_LAB = [['mash_t_eau', 'T° bâche (°C)'], ['mash_vol', 'Volume eau empâtage (L)'], ['mash_t', 'T° maische (°C)'], ['mash_ph', 'pH maische'], ['mash_dur', 'Durée empâtage (min)'],
  ['enzymes', 'Enzymes (g)'], ['mash_t2', 'T° mash-out (°C)'], ['sp_t', 'T° sparge (°C)'], ['sp_vol', 'Volume sparge (L)'], ['sp_acide', 'Acide sparge (mL)'],
  ['fr_d', 'Densité first run'], ['fr_ph', 'pH first run'], ['lr_d', 'Densité last run'], ['lr_ph', 'pH last run'], ['eau_hors', 'Eau hors sparge (L)'],
  ['transfert', 'Transfert (min)'], ['boil_dur', 'Durée ébullition (min)'], ['resistance', 'Résistance (min)'], ['pb_ph', 'pH pré-ébullition'], ['pb_acide', 'Acide ébullition (mL)'],
  ['pb_vol', 'Volume de moût (L)'], ['pb_d', 'Densité moût 20 °C'], ['protafloc', 'Protafloc (g)'], ['sevomyces', 'Sevomyces (g)'], ['hs_min', 'Hop-stand (min)'],
  ['hs_t', 'T° hop-stand (°C)'], ['t_cool', 'T° entonnage (°C)']];
let xlsxLib = null;
const XLSX_SRC = './xlsx.full.min.js';
function loadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (xlsxLib) return xlsxLib;
  xlsxLib = new Promise((ok, ko) => { const sc = document.createElement('script'); sc.src = XLSX_SRC; sc.onload = () => ok(window.XLSX); sc.onerror = () => { xlsxLib = null; ko(new Error('lib')); }; document.head.appendChild(sc); });
  return xlsxLib;
}
const r2 = (v, d = 3) => num(v) === null ? null : Math.round(v * 10 ** d) / 10 ** d;
const dt = s => s ? parseD(s) : null;
function sheet(X, rows, fmts = {}) {
  const ws = X.utils.json_to_sheet(rows, { cellDates: true, dateNF: 'dd/mm/yyyy' });
  const keys = rows.length ? Object.keys(rows[0]) : [];
  ws['!cols'] = keys.map(k => ({ wch: Math.min(42, Math.max(k.length + 2, ...rows.slice(0, 300).map(r => String(r[k] ?? '').length + 1))) }));
  ws['!autofilter'] = { ref: ws['!ref'] || 'A1' };
  const rg = X.utils.decode_range(ws['!ref'] || 'A1');
  keys.forEach((k, c) => { const z = fmts[k]; if (!z) return; for (let r = 1; r <= rg.e.r; r++) { const cell = ws[X.utils.encode_cell({ r, c })]; if (cell && cell.t === 'n') cell.z = z; } });
  for (let r = 1; r <= rg.e.r; r++) for (let c = 0; c <= rg.e.c; c++) { const cell = ws[X.utils.encode_cell({ r, c })]; if (cell && cell.t === 'd') cell.z = 'dd/mm/yyyy'; }
  return ws;
}
/* Export Excel au format PROD_2026.xlsm / Calendrier_2026.xlsx (mêmes onglets, mêmes cellules, mêmes formules, mêmes noms définis).
   XEXP.prod(X, st, tpl) -> classeur ; XEXP.cal(X, st, tpl) -> classeur.   st = { cat, lots, rec, plan }.
   Les cellules de saisie sont remplies aux mêmes coordonnées que celles lues par l'import (XIMP), donc export -> import = identité. */
const XEXP = (() => {
  'use strict';
  const p2 = n => String(n).padStart(2, '0');
  const serial = iso => { const [y, m, d] = iso.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5); };
  const isoOf = n => { const d = new Date(Date.UTC(1899, 11, 30) + n * 864e5); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`; };
  const colL = c => { let s = ''; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; };   // c base 0
  const addr = (r, c) => colL(c - 1) + r;                                                                                                   // base 1
  const NUMF = 'dd/mm/yyyy';
  const isNum = v => typeof v === 'number' && isFinite(v);
  const ACIDE_INV = { phosphorique: 'phospho', lactique: 'lactique', sulfurique: 'sulfurique' };
  const PV = { can33: 'can33cl', can44: 'can44cl', btl375: 'btle37,5cl', btl75: 'btle75cl', pla30: 'fut30l', pla20: 'fut20l', inox30: 'fut30linox', inox25: 'fut25linox' };
  const PACK = [['inox30', 147, 5], ['pla30', 147, 6], ['inox20', 148, 5], ['pla20', 148, 6], ['inox15', 149, 5], ['pla12', 149, 6], ['can33', 150, 5], ['can44', 151, 5], ['btl375', 152, 5], ['btl75', 153, 5]];

  function putTpl(X, ws, t) {                              // recopie un onglet « modèle » : valeurs, formules, formules matricielles, fusions, largeurs
    for (const [a, o] of Object.entries(t.cells || {})) ws[a] = 'f' in o ? { t: 'n', f: o.f } : { t: typeof o.v === 'number' ? 'n' : typeof o.v === 'boolean' ? 'b' : 's', v: o.v };
    for (const [a, o] of Object.entries(t.arr || {})) ws[a] = { t: 'n', f: o.a, F: o.ref };
    ws['!merges'] = (t.merges || []).map(m => X.utils.decode_range(m));
    const cols = []; for (const [l, w] of Object.entries(t.cols || {})) cols[X.utils.decode_col(l)] = { wch: w };
    if (cols.length) ws['!cols'] = Array.from(cols, c => c || {});
    const rows = []; for (const [r, h] of Object.entries(t.rows || {})) rows[+r - 1] = { hpt: h };
    if (rows.length) ws['!rows'] = Array.from(rows, c => c || {});
  }
  function setRef(X, ws) { let r = 0, c = 0, any = false; for (const k of Object.keys(ws)) { if (k[0] === '!') continue; const a = X.utils.decode_cell(k); r = Math.max(r, a.r); c = Math.max(c, a.c); any = true; } ws['!ref'] = any ? X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r, c } }) : 'A1'; }

  function catSheet(X, rows, cols) {
    const ws = {}; rows.forEach((x, i) => { ws['A' + (i + 1 + (cols.offset || 0))] = { t: 's', v: x.n }; if (isNum(x.p)) ws['B' + (i + 1 + (cols.offset || 0))] = { t: 'n', v: x.p }; });
    ws['!cols'] = [{ wch: cols.w || 24 }, { wch: 10 }]; setRef(X, ws); return ws;
  }

  /* ------------------------------------------------------------------ fiche de brassage d'un lot */
  function fiche(X, tpl, id, l) {
    const ws = {}; putTpl(X, ws, tpl.ixx);
    const free = (r, c) => !(addr(r, c) in ws);                       // on n'écrase jamais une formule du modèle
    const S = (r, c, v) => { if (v === null || v === undefined || v === '') return; if (!free(r, c)) return; ws[addr(r, c)] = typeof v === 'number' ? { t: 'n', v } : { t: 's', v: String(v) }; };
    const D = (r, c, iso) => { if (!iso || !free(r, c)) return; ws[addr(r, c)] = { t: 'n', v: serial(iso), z: NUMF }; };
    const P = (r, c, v) => { const x = ws[addr(r, c)]; if (x && x.f && isNum(v)) { x.v = v; x.t = 'n'; } };       // valeur en cache d'un prix unitaire (formule XLOOKUP)
    S(3, 14, l.recette); S(3, 18, l.alc); D(4, 14, l.date); S(4, 18, id);
    const bs = (l.batches || []).slice(0, 4);
    bs.forEach((b, k) => {
      const o = 7 * k, put = (L, r0, max) => (L || []).slice(0, max).forEach((e, i) => { S(r0 + i, 3 + o, e.n); S(r0 + i, 7 + o, e.q); });
      put(b.grains, 25, 15); put(b.boil, 43, 6); put(b.wp, 50, 6); put(b.autres, 76, 15);
      for (const [L, r0, max] of [[b.grains, 25, 15], [b.boil, 43, 6], [b.wp, 50, 6], [b.autres, 76, 15]]) (L || []).slice(0, max).forEach((e, i) => P(r0 + i, 8 + o, e.pu));
      (b.boil || []).slice(0, 13).forEach((h, i) => { S(110 + i, 3, h.n); S(110 + i, 5 + 2 * k, h.t); S(110 + i, 6 + 2 * k, h.q); });
      (b.wp || []).slice(0, 13).forEach((h, i) => { S(110 + i, 14, h.n); S(110 + i, 16 + 2 * k, h.t); S(110 + i, 17 + 2 * k, h.q); });
      const e = b.eau || {}, pf = e.profil || {}, sl = e.sels || {};
      [['Cl', 3], ['SO4', 4], ['Ca', 5], ['Mg', 6], ['Na', 7], ['HCO3', 8]].forEach(([n, c]) => S(12, c + o, pf[n]));
      S(14, 4 + o, sl.MgSO4); S(15, 4 + o, sl.CaCl2); S(16, 4 + o, sl.NaCl); S(17, 4 + o, sl.CaSO4);
      S(14, 7 + o, e.th); S(15, 7 + o, e.osm); S(14, 8 + o, e.vol); S(17, 8 + o, e.acideMl);
      if (e.acide) S(17, 7 + o, ACIDE_INV[String(e.acide).toLowerCase()] || e.acide);
      const p = b.proc || {}, m = [[95, 5 + k, 'mash_t_eau'], [96, 5 + k, 'mash_vol'], [98, 5 + k, 'enzymes'], [99, 5 + k, 'mash_ph'], [100, 5 + k, 'mash_t'], [101, 5 + k, 'mash_dur'],
        [95, 12 + k, 'sp_t'], [96, 12 + k, 'sp_vol'], [97, 12 + k, 'fr_d'], [98, 12 + k, 'fr_ph'], [99, 12 + k, 'sp_acide'], [100, 12 + k, 'lr_d'], [101, 12 + k, 'lr_ph'], [102, 12 + k, 'eau_hors'], [103, 12 + k, 'transfert'],
        [95, 21 + k, 'pb_ph'], [96, 21 + k, 'pb_acide'], [97, 21 + k, 'pb_vol'], [98, 21 + k, 'pb_d'],
        [94, 29 + k, 'boil_dur'], [95, 29 + k, 'resistance'], [99, 29 + k, 'protafloc'], [100, 29 + k, 'sevomyces'], [101, 29 + k, 'hs_min'], [102, 29 + k, 'hs_t']];
      for (const [r, c, key] of m) S(r, c, p[key]);
      if (num(b.di) !== null) S(126 + k, 9, b.di); else if (k === 0 && p.pb_d) S(126, 9, p.pb_d);
      if (num(b.ajout)) S(136, 30 + k, b.ajout);
    });
    (l.dh || []).slice(0, 9).forEach((e, i) => { S(57 + i, 3, e.n); S(57 + i, 7, e.q); P(57 + i, 8, e.pu); });
    (l.levures || []).slice(0, 4).forEach((e, i) => { S(69 + i, 3, e.n); S(69 + i, 7, e.q); P(69 + i, 8, e.pu); });
    (l.ferm || []).slice(0, 15).forEach((f, i) => { D(126 + i, 3, f.d); S(126 + i, 5, f.note); S(126 + i, 10, f.ph); S(126 + i, 11, f.dens); S(126 + i, 20, f.t); });
    const q = (l.cond || {}).q || {}; for (const [k, r, c] of PACK) S(r, c, q[k]);
    for (const [k, v] of Object.entries(l.pv || {})) { const row = tpl.ixx.pvRows[PV[k]]; if (row) S(row, 30, v); }
    setRef(X, ws); ws['!ref'] = X.utils.encode_range({ s: { r: 1, c: 0 }, e: X.utils.decode_cell(ws['!ref'].split(':')[1]) }); return ws;
  }
  const sheetName = (id, l, used) => { let n = String(l.lot || id).replace(/[\\\/?*\[\]:]/g, '_').slice(0, 31) || id; while (used.has(n.toLowerCase())) n = n.slice(0, 28) + '_' + (used.size % 100); used.add(n.toLowerCase()); return n; };

  function prod(X, st, tpl) {
    const wb = X.utils.book_new(), cat = st.cat || {}, add = (n, ws) => X.utils.book_append_sheet(wb, ws, n);
    const hops = (cat.houblons || []).map(h => ({ n: h.n, p: h.p })), gr = (cat.grains || []).map(g => ({ n: g.n, p: g.p })), ye = (cat.levures || []).map(g => ({ n: g.n, p: g.p })), au = (cat.autres || []).map(g => ({ n: g.n, p: g.p }));
    const wH = catSheet(X, hops, { w: 22.9 }), wL = catSheet(X, ye, { w: 28.6 }), wA = catSheet(X, au, { w: 24 }), wG = catSheet(X, gr, { w: 28, offset: 1 });
    add('HOUBLON', wH); add('LEVURE', wL); add('AUTRES', wA); add('GRAINS', wG);
    const w1 = {}; putTpl(X, w1, tpl.t1); setRef(X, w1); add('Table 1 (2)', w1);
    const w2 = {}; putTpl(X, w2, tpl.eau); setRef(X, w2); add('EAU', w2);
    const ix = {}; putTpl(X, ix, tpl.ixx); setRef(X, ix); add('IXX', ix);
    const used = new Set(['houblon', 'levure', 'autres', 'grains', 'table 1 (2)', 'eau', 'ixx']);
    const ids = Object.keys(st.lots || {}).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    for (const id of ids) add(sheetName(id, st.lots[id], used), fiche(X, tpl, id, st.lots[id]));
    const nm = (k, n) => tpl.names[k].replace('{n}', Math.max(n, 1));
    wb.Workbook = { Names: [
      { Name: 'nom_houblon26', Ref: nm('nom_houblon26', hops.length) }, { Name: 'prix_houblon26', Ref: nm('prix_houblon26', hops.length) },
      { Name: 'nom_levure26', Ref: nm('nom_levure26', ye.length) }, { Name: 'prix_levure26', Ref: nm('prix_levure26', ye.length) },
      { Name: 'nom_autre26', Ref: nm('nom_autre26', au.length) }, { Name: 'prix_autre26', Ref: nm('prix_autre26', au.length) },
      { Name: 'Nom_Grain26', Ref: `GRAINS!$A$1:$A$${gr.length + 1}`, Sheet: 3 }, { Name: 'Prix_Grain26', Ref: `GRAINS!$B$1:$B$${gr.length + 1}`, Sheet: 3 }] };
    return wb;
  }

  /* ------------------------------------------------------------------ Calendrier_2026 */
  function cal(X, st, tpl) {
    const plan = st.plan || {}, cids = Object.keys(plan).sort((a, b) => (plan[a].ordre ?? 0) - (plan[b].ordre ?? 0));
    let first = '2026-01-01', last = '2027-01-27';
    for (const c of cids) for (const d of Object.keys(plan[c].jours || {})) { if (d > last) last = d; if (d < first) first = d; }
    const d0 = serial(first); let n = serial(last) - d0 + 1, cut = false; if (n > 418) { n = 418; cut = true; }
    const w2 = {}, T = tpl.cal;
    w2['A3'] = { t: 's', v: 'Today' };
    for (let j = 0; j < n; j++) {
      const c = j + 2, L = colL(c - 1);
      w2[L + '1'] = { t: 'n', v: d0 + j, z: 'd-mmm' };
      if (c >= 6) w2[L + '3'] = { t: 'n', f: T.today.replace(/F5:F28/g, `${L}5:${L}${4 + 3 * cids.length}`) };
    }
    const merges = [];
    cids.forEach((cid, i) => {
      const p = plan[cid], r = 5 + 3 * i;
      w2['A' + r] = { t: 's', v: `${cid} - ${p.cap} hL${p.sr ? ' (sr)' : ''}` }; merges.push({ s: { r: r - 1, c: 0 }, e: { r: r, c: 0 } });
      for (const [d, j] of Object.entries(p.jours || {})) {
        const k = serial(d) - d0; if (k < 0 || k >= n) continue; const L = colL(k + 1);
        if ((j.codes || []).length) w2[L + r] = { t: 's', v: j.codes.join(' / ') };
        if (j.note) w2[L + (r + 1)] = { t: 's', v: String(j.note) };
      }
    });
    w2['!merges'] = merges;
    const cols = [{ wch: T.cols.A || 15.7 }]; for (let j = 0; j < n; j++) cols.push({ wch: 3.71 }); w2['!cols'] = cols;
    w2['!ref'] = X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: 4 + 3 * cids.length, c: n } });

    /* Feuil1 : vue annuelle — une ligne par cuve, le nom de la bière à la demi-quinzaine du brassage (B) */
    const w1 = {}, year = +first.slice(0, 4), MOIS = ['Janvier', 'Fevrier', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Aout', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    MOIS.forEach((m, i) => { w1[colL(1 + 2 * i) + '1'] = { t: 's', v: i === 7 ? 'Août' : m }; });
    const f1m = MOIS.map((_, i) => ({ s: { r: 0, c: 1 + 2 * i }, e: { r: 0, c: 2 + 2 * i } }));
    cids.forEach((cid, i) => {
      const p = plan[cid], r = 2 + i; w1['A' + r] = { t: 's', v: cid };
      const days = Object.entries(p.jours || {}).filter(([, j]) => (j.codes || []).includes('B')).map(([d]) => d).sort(); let prev = null;
      for (const d of days) {
        const gap = prev ? (serial(d) - serial(prev)) : 99; prev = d; if (gap <= 3) continue;
        const lot = (p.lots || {})[d], rid = (p.recettes || {})[d], name = lot && st.lots?.[lot]?.recette || rid && st.rec?.[rid]?.nom || (p.jours[d].note || '');
        if (!name || +d.slice(0, 4) !== year) continue;
        const m = +d.slice(5, 7) - 1, c = 1 + 2 * m + (+d.slice(8, 10) > 15 ? 1 : 0), a = colL(c) + r;
        if (!w1[a]) w1[a] = { t: 's', v: String(name).toUpperCase() };
      }
    });
    w1['!merges'] = f1m; const c1 = [{ wch: 5 }]; for (let i = 0; i < 24; i++) c1.push({ wch: 11 }); w1['!cols'] = c1;
    w1['!ref'] = X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: 1 + cids.length, c: 24 } });
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, w1, 'Feuil1'); X.utils.book_append_sheet(wb, w2, 'Feuil2');
    wb._cut = cut; return wb;
  }
  return { prod, cal, _t: { serial, isoOf } };
})();
if (typeof module !== 'undefined') module.exports = XEXP;

let xlsxTpl = null;
async function exportClasseur(kind) {
  if (!S.got.lots) { status('Données pas encore chargées', 'err'); return; }
  if (xlsxBusy) return; xlsxBusy = true; status('Préparation de l’export Excel…', 'pending');
  try {
    const X = await loadXlsx(); xlsxTpl = xlsxTpl || await fetch('./modele_prod.json').then(r => { if (!r.ok) throw new Error('modèle'); return r.json(); });
    const st = { cat: S.cat, lots: S.lots, rec: S.rec, plan: S.plan }, wb = kind === 'prod' ? XEXP.prod(X, st, xlsxTpl) : XEXP.cal(X, st, xlsxTpl);
    const buf = X.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
    await saveFile(kind === 'prod' ? `PROD_2026_${TODAY}.xlsx` : `Calendrier_2026_${TODAY}.xlsx`, new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Export Excel prêt');
    if (wb._cut) toast('Planning limité à 418 jours à partir du premier jour');
  } catch (e) { status('Export Excel impossible', 'err'); toast('Export Excel : ' + (e && e.message || e)); }
  finally { xlsxBusy = false; }
}
let xlsxBusy = false;
async function archiveXlsx() {
  if (!S.got.lots) { status('Données pas encore chargées', 'err'); return; }
  if (xlsxBusy) return; xlsxBusy = true; try { await archiveXlsx2(); } finally { xlsxBusy = false; }
}
async function archiveXlsx2() {
  status('Préparation de l’archive…', 'pending');
  let X; try { X = await loadXlsx(); } catch (e) { status('Bibliothèque Excel injoignable, réessaie', 'err'); return; }
  const lots = Object.entries(S.lots).sort((a, b) => (a[1].date ? 0 : 1) - (b[1].date ? 0 : 1) || (a[1].date || '').localeCompare(b[1].date || '') || a[0].localeCompare(b[0])), lotsR = [], ingR = [], brR = [], feR = [], coR = [];
  const unitOf = (cat, n) => cat === 'levures' ? 'paquet' : cat === 'autres' ? (catItem('autres', n)?.u || '') : 'kg';
  for (const [lid, l] of lots) {
    const c = calc(l);
    lotsR.push({ 'Lot': l.lot, 'Recette': l.recette || '', 'Date brassage': dt(l.date), 'Statut': l.statut || '', 'Cuve': lotCuve(lid), 'Brasseur(s)': l.brasseur || '', 'Batchs': l.nb || 1,
      'ALC visé (% vol)': num(l.alc), 'ALC mesuré (% vol)': num(l.qual?.abv), 'DI': r2(c.di), 'DF': r2(c.df), 'ALC calculé (% vol)': r2(c.abv, 2), 'Atténuation app. (%)': r2(c.aa, 1),
      'Vol. FV (L)': r2(c.vfv, 0), 'Rendement': r2(c.rdt, 4), 'Dosage à chaud (g/L)': r2(c.chaud, 2), 'Dosage à froid (g/L)': r2(c.froid, 2), 'Dosage total (g/L)': r2(c.dose, 2),
      'Date conditionnement': dt(l.cond?.date), 'DDM': dt(l.cond?.ddm), 'Vol. conditionné (L)': r2(c.volCond, 1), 'Freintes': r2(c.freintes, 4),
      'Coût matière (€)': r2(c.mat, 2), 'dont coût repris d’un autre lot (€)': num(l.coutHerite), 'Droits (€)': r2(c.droits, 2), 'Emballage (€)': r2(c.emb, 2),
      '€/L brut': r2(c.brut, 3), '€/L HTHD': r2(c.hthd, 3), '€/L HTDI': r2(c.htdi, 3), 'Prix manquants': c.miss, 'Notes': l.notes || '' });
    const ing = (batch, cat, catLab, x, extraLab, extra) => ingR.push({ 'Lot': l.lot, 'Batch': batch, 'Catégorie': catLab, 'Ingrédient': x.n || '', 'Quantité': num(x.q), 'Unité': unitOf(cat, x.n),
      'Temps / T° / jour': extraLab ? (extra ?? null) : null, 'Repère': extraLab || '', 'PU (€)': num(x.pu), 'Coût (€)': num(x.q) && num(x.pu) ? r2(x.q * x.pu, 2) : null });
    (l.batches || []).forEach((b, i) => {
      for (const x of b.grains || []) ing(i + 1, 'grains', 'Céréale', x);
      for (const x of b.boil || []) ing(i + 1, 'houblons', 'Houblon ébullition', x, 'min', num(x.t));
      for (const x of b.wp || []) ing(i + 1, 'houblons', 'Houblon whirlpool', x, '°C', num(x.t));
      for (const x of b.autres || []) ing(i + 1, 'autres', 'Autre ingrédient', x);
      const e = b.eau || {}, row = { 'Lot': l.lot, 'Batch': i + 1, 'Volume eau (L)': num(e.vol), 'Eau osmosée (0-1)': num(e.osm), 'TH réseau (°f)': num(e.th),
        'CaSO₄ (g)': num(e.sels?.CaSO4), 'CaCl₂ (g)': num(e.sels?.CaCl2), 'MgSO₄ (g)': num(e.sels?.MgSO4), 'NaCl (g)': num(e.sels?.NaCl), 'Acide': e.acide || '', 'Acide (mL)': num(e.acideMl) };
      for (const io of ['Cl', 'SO4', 'Ca', 'Mg', 'Na', 'HCO3']) row[`Profil ${io} (ppm)`] = num(e.profil?.[io]);
      for (const [k, lab] of PROC_LAB) row[lab] = num(b.proc?.[k]);
      Object.assign(row, { 'Eau d’ajout (L)': num(b.ajout), 'Pertes (L)': num(b.pertes) ?? num(P().pertes), 'Vol. FV (L)': r2(c[`b${i}.vfv`], 0), '°Plato': r2(c[`b${i}.plato`], 2),
        'Extrait (kg)': r2(c[`b${i}.extrait`], 1), 'Rendement': r2(c[`b${i}.rdt`], 4), 'Céréales (kg)': r2(c[`b${i}.gkg`], 2), 'Coût matière batch (€)': r2(c[`b${i}.mat`], 2) });
      brR.push(row);
    });
    for (const x of l.dh || []) ing('Lot', 'houblons', 'Dry-hop', x, 'J+', num(x.j));
    for (const x of l.levures || []) ing('Lot', 'levures', 'Levure', x, x.gen ? 'génération' : '', x.gen || null);
    if (l.date && c.di) feR.push({ 'Lot': l.lot, 'Date': dt(l.date), 'J+': 0, 'Densité': r2(c.di), '°P': r2(c.pi, 2), 'Atténuation app. (%)': null, 'T° cuve (°C)': null, 'pH': null, 'Remarque': 'DI du lot (brassage)' });
    for (const m of l.ferm || []) feR.push({ 'Lot': l.lot, 'Cuve': m.cuve || l.cuve || '', 'Date': dt(m.d), 'J+': m.d && l.date ? diffD(m.d, l.date) : null, 'Densité': num(m.dens), '°P': m.dens ? r2(plato(m.dens), 2) : null,
      'Atténuation app. (%)': m.dens && c.pi ? r2((1 - plato(m.dens) / c.pi) * 100, 1) : null, 'T° cuve (°C)': num(m.t), 'pH': num(m.ph), 'Remarque': m.note || '' });
    for (const fm of fmts()) { const q = num(l.cond?.q?.[fm.k]); const pv = num(l.pv?.[fm.k]); if (!q && !pv) continue; const u = c.units[fm.k] || {};
      coR.push({ 'Lot': l.lot, 'Format': fm.label, 'Quantité': q, 'Volume (L)': q ? r2(q * fm.per * fm.vol, 1) : null, 'Coût unitaire HTDI (€)': r2(u.c, 3), 'PV HT (€)': pv, 'Marge (€)': r2(u.m, 2), 'Marge (%)': r2(u.mp, 4) }); }
  }
  const plR = [];
  for (const [id, p] of cuvesSorted()) for (const d of Object.keys(p.jours || {}).sort()) { const e = p.jours[d]; const rid = p.recettes?.[d]; plR.push({ 'Cuve': id, 'Capacité (hL)': num(p.cap), 'Date': dt(d), 'Codes': (e.codes || []).join(' + '), 'Note': e.note || '', 'Recette affectée': rid ? (S.rec[rid]?.nom || rid) : '' }); }
  const prR = [];
  for (const [k, lab] of [['grains', 'Céréale'], ['houblons', 'Houblon'], ['levures', 'Levure'], ['autres', 'Autre']]) for (const it of S.cat?.[k] || []) prR.push({ 'Catégorie': lab, 'Article': it.n, 'Prix (€)': num(it.p), 'Unité': k === 'levures' ? 'paquet' : k === 'autres' ? (it.u || '') : 'kg', 'Type': it.type || '', 'Facteur éq. T90': num(it.f) });
  for (const fm of fmts()) if (fm.k !== 'vrac') prR.push({ 'Catégorie': 'Emballage', 'Article': fm.label, 'Prix (€)': num(fm.pu), 'Unité': 'unité', 'Type': '', 'Facteur éq. T90': null });
  const pp = P(); prR.push({ 'Catégorie': 'Paramètre', 'Article': 'Accise (€/hl/% vol)', 'Prix (€)': num(pp.accise), 'Unité': '', 'Type': '', 'Facteur éq. T90': null }, { 'Catégorie': 'Paramètre', 'Article': 'Étiquette', 'Prix (€)': num(pp.etiq), 'Unité': 'unité', 'Type': '', 'Facteur éq. T90': null }, { 'Catégorie': 'Paramètre', 'Article': 'Pertes par défaut (L)', 'Prix (€)': num(pp.pertes), 'Unité': 'L', 'Type': '', 'Facteur éq. T90': null });
  const wb = X.utils.book_new();
  const info = X.utils.aoa_to_sheet([['Archive Production IBC'], ['Exportée le', new Date()], ['Lots', lotsR.length], [], ['Onglets'], ['Lots', 'Une ligne par lot : identité, densités, volumes, coûts'], ['Ingrédients', 'Une ligne par ingrédient saisi (par batch, ou « Lot » pour dry-hop et levure), avec le prix du jour de saisie'],
    ['Brassage', 'Une ligne par batch : eau, empâtage, filtration, ébullition, volumes'], ['Fermentation', 'Journal de suivi, DI du lot en J+0'], ['Conditionnement', 'Quantités, coûts unitaires et marges par format'], ['Planning', 'Calendrier des cuves (codes et notes)'], ['Prix', 'Catalogue de prix et paramètres au jour de l’export'],
    [], ['Valeurs figées : l’archive ne contient pas de formules. La saisie se fait dans l’application.']], { cellDates: true });
  info['!cols'] = [{ wch: 16 }, { wch: 90 }]; if (info.B2) info.B2.z = 'dd/mm/yyyy hh:mm';
  X.utils.book_append_sheet(wb, info, 'Lisez-moi');
  X.utils.book_append_sheet(wb, sheet(X, lotsR, { 'Rendement': '0.0%', 'Freintes': '0.0%', 'Coût matière (€)': '#,##0.00', 'Droits (€)': '#,##0.00', 'Emballage (€)': '#,##0.00', 'DI': '0.000', 'DF': '0.000' }), 'Lots');
  X.utils.book_append_sheet(wb, sheet(X, ingR, { 'PU (€)': '#,##0.00', 'Coût (€)': '#,##0.00' }), 'Ingrédients');
  X.utils.book_append_sheet(wb, sheet(X, brR, { 'Rendement': '0.0%', 'Densité first run': '0.000', 'Densité last run': '0.000', 'Densité moût 20 °C': '0.000', 'Eau osmosée (0-1)': '0%' }), 'Brassage');
  X.utils.book_append_sheet(wb, sheet(X, feR, { 'Densité': '0.000' }), 'Fermentation');
  X.utils.book_append_sheet(wb, sheet(X, coR, { 'Marge (%)': '0.0%', 'Coût unitaire HTDI (€)': '#,##0.00', 'Marge (€)': '#,##0.00' }), 'Conditionnement');
  X.utils.book_append_sheet(wb, sheet(X, plR), 'Planning');
  X.utils.book_append_sheet(wb, sheet(X, prR, { 'Prix (€)': '#,##0.00##' }), 'Prix');
  const buf = X.write(wb, { bookType: 'xlsx', type: 'array', cellDates: true, compression: true });
  if (!(await saveFile(`PROD_IBC_archive_${TODAY}.xlsx`, new Blob([buf]), 'Archive Excel prête')) && !/impossible|indisponible/.test($('#save').textContent)) status('Archive annulée', '');
}
