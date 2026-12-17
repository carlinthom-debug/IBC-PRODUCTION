/* Production IBC · 15-recette-stats-eau.js — Fiche recette : stats attendues, cibles auto, eau (réseau + littérature) */
'use strict';
/* ====================================================================== stats attendues d'une recette : visé ↔ calculé d'après ce qui est saisi */
function recStats(r) {
  const pb = recPb(r), vfv = recVfv(r), cb = r.cible || {}, kg = sum(r.grains, x => x.q) || null;
  const ogT = num(cb.og), fgT = num(cb.fg);
  const rdtRef = refFor(r, 'rdt'), aaRef = refFor(r, 'aa');
  const rdtUse = num(cb.rdt) !== null ? num(cb.rdt) / 100 : rdtRef?.w.med ?? null, attUse = num(cb.att) !== null ? num(cb.att) / 100 : aaRef?.w.med ?? null;
  const rdtReq = pb && ogT && kg ? extraitDe(pb, ogT) / kg : null;
  const ogEst = pb && kg && rdtUse ? sgDeExtrait(pb, rdtUse * kg) : null, og = ogEst ?? ogT;
  const attReq = ogT && fgT && ogT > 1 ? 1 - plato(fgT) / plato(ogT) : null;
  const fgEst = og && attUse !== null ? sgDePlato(plato(og) * (1 - attUse)) : null;
  const b = balling(og, fgEst ?? fgT);
  const ie = ibuEbc(r.boil, r.grains, vfv, og, r.wp, cb.hs_min);
  return { pb, vfvR: vfv, rdtReq, rdtUse, attUse, ogEst, attReq, fgEst, abv: b?.abv ?? null, ibuSt: ie.ibu, ebcSt: ie.ebc, ogUsed: og,
    rdtFrom: num(cb.rdt) !== null ? 'visé' : rdtRef ? 'habituel' : null, attFrom: num(cb.att) !== null ? 'visée' : aaRef ? 'habituelle' : null };
}
/* champ « visé » placé dans la tuile : valeur saisie ou calculée (auto), repère dans la jauge */
function visInput(o, w) {
  const r = S.rec[S.rsel]; if (!r) return '';
  const v = getP(r, o.p), au = !!r.autoT?.[o.p] && v != null && v !== '', ph = w ? f(w.med * (o.mul || 1), o.dg ?? 1) : '';
  return `<label class="vin${au ? ' autov' : ''}" title="${au ? 'Calculé d’après la recette : tape une valeur pour la fixer, vide le champ pour revenir en auto' : 'Valeur fixée par toi : vide le champ pour revenir au calcul automatique'}"><i class="k vis"></i>Visé${au ? ' <em class="auto">auto</em>' : ''} <input type="text" inputmode="decimal" data-k="rec|${esc(S.rsel)}|${o.p}" data-t="n" value="${esc(v == null ? '' : String(v).replace('.', ','))}" placeholder="${esc(ph)}" autocomplete="off" enterkeyhint="next" aria-label="${esc(o.label)} visé"></label>`;
}
/* une tuile : valeur attendue, visé, bande habituelle (10e-90e centile) avec la médiane, curseur de l'attendu et repère du visé */
function statTile(o) {
  const { label, unit, vis = null, ref, fm, tol, hint, info } = o, w = ref?.w, att = info ? w?.med ?? null : o.att;
  let cls = '', msg = '';
  if (info) { /* indicateur d'habitude seulement */ }
  else if (att !== null && vis !== null) { const d = Math.abs(att - vis); cls = d <= tol[0] ? 'ok' : d <= tol[1] ? 'warn' : 'bad'; }
  else if (att !== null && w) cls = att >= w.p10 && att <= w.p90 ? 'ok' : att >= w.min && att <= w.max ? 'warn' : 'bad';
  if (vis !== null && w && (vis < w.min || vis > w.max)) msg = 'Visé hors de tout ce qui a été brassé';
  else if (!info && att !== null && w && (att < w.p10 || att > w.p90)) msg = att < w.p10 ? 'Sous l’habitude' : 'Au-dessus de l’habitude';
  const pts = [att, vis, w?.p10, w?.p90, w?.med].filter(x => num(x) !== null);
  let gauge = '';
  if (pts.length >= 2 || w) {
    let lo = Math.min(...pts), hi = Math.max(...pts); const pad = (hi - lo) * 0.18 || Math.abs(hi) * 0.05 || 1; lo -= pad; hi += pad;
    const x = v => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)).toFixed(1) + '%';
    gauge = `<div class="gg" aria-hidden="true">${w ? `<i class="band" style="left:${x(w.p10)};width:calc(${x(w.p90)} - ${x(w.p10)})"></i><i class="med" style="left:${x(w.med)}"></i>` : ''}${vis !== null ? `<i class="vis" style="left:${x(vis)}"></i>` : ''}${att !== null ? `<i class="att" style="left:${x(att)}"></i>` : ''}</div>`;
  }
  const u = unit ? ` <small>${esc(unit)}</small>` : '';
  return `<div class="st ${cls}"${hint ? ` title="${esc(hint)}"` : ''}>
    <div class="st-l">${esc(label)}</div>
    <div class="st-v">${att === null ? '<span class="na">—</span>' : fm(att) + u}</div>
    ${gauge}
    <div class="st-f">${info ? '' : o.p ? visInput(o, w) : `<span><i class="k vis"></i>Visé <b>${vis === null ? '—' : fm(vis)}</b></span>`}${w ? `<span><i class="k band"></i>Habituel <b>${fm(w.p10)}–${fm(w.p90)}</b></span>` : ''}</div>
    ${w || msg ? `<div class="st-s">${msg ? `<b>${esc(msg)}</b> · ` : ''}${w ? `médiane ${fm(w.med)} · ${esc(ref.src)}` : ''}</div>` : ''}
    ${o.fix ? `<div class="st-fix"><b>À modifier :</b> ${esc(o.fix)}</div>` : ''}
    ${o.dep ? `<div class="st-d">Dépend de : ${o.dep.map(([t, ok]) => `<span class="${ok ? '' : 'miss'}">${esc(t)}${ok ? '' : ' (manque)'}</span>`).join(' · ')}</div>` : ''}
  </div>`;
}
function vStatTiles(r, c) {
  const cb = r.cible || {}, pc1 = v => f(v * 100, 1), pc0 = v => f(v * 100, 0), f0 = v => f(v, 0), f1 = v => f(v, 1), f2 = v => f(v, 2), sgf = v => sg(v);
  const R = k => refFor(r, k), v100 = k => num(cb[k]) !== null ? num(cb[k]) / 100 : null;
  const abvRef = R('abv');
  const kg = sum(r.grains, x => x.q) || 0, qHot = sum(r.boil, x => x.q) + sum(r.wp, x => x.q), qDh = sum(r.dh, x => x.q), vfv = c.vfvR, pb = c.pb;
  const D = { cer: ['céréales (kg)', kg > 0], pb: ['volume pré‑ébullition', !!pb], vfv: ['volume par batch', !!vfv], hot: ['houblons ébullition / whirlpool', qHot > 0], dh: ['houblons dry‑hop', qDh > 0], lev: ['levure', !!recYeast(r)], rdt: ['rendement', c.rdtUse !== null], att: ['atténuation', c.attUse !== null] };
  const dep = (...k) => k.map(x => D[x]), far = (att, vis, tol) => att !== null && vis !== null && Math.abs(att - vis) > tol[0];
  const sgFix = (() => { if (!far(c.ogEst, num(cb.og), [0.003]) || !pb || !c.rdtUse || !kg) return ''; const need = extraitDe(pb, num(cb.og)) / c.rdtUse, dk = need - kg; return `pour ${sgf(num(cb.og))} : ${dk > 0 ? 'ajouter' : 'retirer'} environ ${f(Math.abs(dk), 0)} kg de céréales (ou viser un rendement de ${pc1(extraitDe(pb, num(cb.og)) / kg)} %)`; })();
  const attFix = (() => { if (c.attReq === null || c.attUse === null || Math.abs(c.attReq - c.attUse) < 0.02) return ''; return `il faut ${pc0(c.attReq)} % d’atténuation pour passer de la DI à la DF visées (retenu : ${pc0(c.attUse)} %) → ${c.attReq > c.attUse ? 'levure plus atténuante ou empâtage plus bas' : 'levure moins atténuante ou empâtage plus haut'}`; })();
  const ratioFix = (att, vis, q, what) => { if (att === null || vis === null || !att || !q) return ''; const r2 = vis / att; if (Math.abs(r2 - 1) < 0.12) return ''; return `${r2 > 1 ? 'augmenter' : 'baisser'} ${what} d’environ ${f(Math.abs(r2 - 1) * q * 1000, 0)} g (× ${f(r2, 2)})`; };
  const gFix = (att, vis, tol, what) => far(att, vis, tol) && vfv ? `${att < vis ? 'ajouter' : 'retirer'} environ ${f(Math.abs(vis - att) * vfv, 0)} g de houblon (éq. T90) ${what}` : '';
  const T = [
    { label: 'ALC', unit: '% vol', att: c.abv, vis: num(r.alc), ref: abvRef, fm: f1, tol: [0.3, 0.6], dep: dep('cer', 'pb', 'rdt', 'att'), fix: far(c.abv, num(r.alc), [0.3]) ? 'l’ALC suit la DI et la DF : voir ces deux tuiles (la DI se règle avec les céréales, la DF avec la levure)' : '', hint: 'Balling, comme le tableau de fermentation : DI au rendement retenu, DF à l’atténuation retenue' },
    { label: 'Densité initiale', unit: '', att: c.ogEst, vis: num(cb.og), ref: R('di'), fm: sgf, tol: [0.003, 0.006], dep: dep('cer', 'pb', 'rdt'), fix: sgFix, hint: `DI obtenue avec ${c.rdtFrom === 'visé' ? 'le rendement visé' : 'le rendement habituel'} (${c.rdtUse === null ? '—' : pc1(c.rdtUse) + ' %'}) sur le volume pré-ébullition` },
    { label: 'Densité finale', unit: '', att: c.fgEst, vis: num(cb.fg), ref: R('df'), fm: sgf, tol: [0.002, 0.004], dep: dep('cer', 'pb', 'att', 'lev'), fix: far(c.fgEst, num(cb.fg), [0.002]) ? attFix : '', hint: `DF obtenue avec ${c.attFrom === 'visée' ? 'l’atténuation visée' : 'l’atténuation habituelle'} (${c.attUse === null ? '—' : pc0(c.attUse) + ' %'})` },
    { label: 'Atténuation app.', unit: '%', att: c.attReq ?? c.attUse, vis: v100('att'), ref: R('aa'), fm: pc0, tol: [0.02, 0.04], dep: dep('lev', 'att'), fix: attFix, hint: c.attReq !== null ? 'Atténuation apparente (°P) nécessaire pour passer de la DI à la DF visées' : 'Atténuation retenue pour le calcul' },
    { label: 'Rendement requis', unit: '%', att: c.rdtReq, vis: v100('rdt'), ref: R('rdt'), fm: pc1, tol: [0.02, 0.05], dep: dep('cer', 'pb'), fix: c.rdtReq !== null && R('rdt') && c.rdtReq > R('rdt').w.p90 ? 'rendement requis au‑dessus de ce que tu obtiens d’habitude : ajouter des céréales ou baisser la DI visée' : '', hint: 'Rendement nécessaire pour atteindre la DI visée avec les céréales saisies (masse d’extrait ÷ kg de malt, comme la feuille)' },
    { label: 'Amertume', unit: 'IBU', att: c.ibuSt, vis: num(cb.ibu), ref: R('ibu'), fm: f0, tol: [Math.max(2, 0.1 * (num(cb.ibu) || 0)), Math.max(4, 0.2 * (num(cb.ibu) || 0))], dep: dep('hot', 'vfv', 'cer'), fix: ratioFix(c.ibuSt, num(cb.ibu), qHot, 'les houblons d’ébullition / whirlpool'), hint: 'Tinseth, ébullition + whirlpool, sur le volume par batch' },
    { label: 'Couleur', unit: 'EBC', att: c.ebcSt, vis: num(cb.ebc), ref: R('ebc'), fm: f0, tol: [Math.max(1.5, 0.1 * (num(cb.ebc) || 0)), Math.max(3, 0.2 * (num(cb.ebc) || 0))], dep: dep('cer', 'vfv'), fix: far(c.ebcSt, num(cb.ebc), [Math.max(1.5, 0.1 * (num(cb.ebc) || 0))]) ? (c.ebcSt < num(cb.ebc) ? 'ajouter des malts colorés (caramel, torréfiés)' : 'retirer ou réduire les malts colorés') : '', hint: 'Morey, d’après les céréales, sur le volume par batch' },
    { label: 'Houblon à chaud', unit: 'g/L', att: c.chaud, vis: num(cb.dose_chaud), ref: R('chaud'), fm: f2, tol: [0.15, 0.4], dep: dep('hot', 'vfv'), fix: gFix(c.chaud, num(cb.dose_chaud), [0.15], 'à l’ébullition ou au whirlpool'), hint: 'Équivalent T90 (cryo × 1,7, Hyperboost × 60, Dynaboost × 10) ÷ volume par batch, comme la feuille' },
    { label: 'Houblon à froid', unit: 'g/L', att: c.froid, vis: num(cb.dose_froid), ref: R('froid'), fm: f2, tol: [0.3, 0.8], dep: dep('dh', 'vfv'), fix: gFix(c.froid, num(cb.dose_froid), [0.3], 'au dry‑hop'), hint: 'Dry-hop en équivalent T90 ÷ volume par batch' },
    { label: 'Fermentation', unit: 'jours', info: true, dep: dep('lev'), ref: R('jours_df'), fm: f0, tol: [0, 0], hint: 'Jours entre le brassage et la densité finale, sur les lots déjà brassés' },
  ];
  ['alc', 'cible.og', 'cible.fg', 'cible.att', 'cible.rdt', 'cible.ibu', 'cible.ebc', 'cible.dose_chaud', 'cible.dose_froid'].forEach((p, i) => { const m = TGT_REC.find(t => t[0] === p); T[i].p = p; T[i].dg = m[4]; T[i].mul = m[5]; });
  return `<div class="sts">${T.map(statTile).join('')}</div>`;
}
const TGT_REC = [['alc', 'ALC visé', '% vol', 'abv', 1, 1], ['cible.og', 'DI visée', 'SG', 'di', 3, 1], ['cible.fg', 'DF visée', 'SG', 'df', 3, 1], ['cible.att', 'Atténuation', '%', 'aa', 0, 100],
  ['cible.rdt', 'Rendement', '%', 'rdt', 0, 100], ['cible.ibu', 'IBU visé', 'IBU', 'ibu', 0, 1], ['cible.ebc', 'Couleur visée', 'EBC', 'ebc', 0, 1], ['cible.dose_chaud', 'Houblon à chaud', 'g/L', 'chaud', 2, 1], ['cible.dose_froid', 'Houblon à froid', 'g/L', 'froid', 2, 1]];
/* cibles « auto » : tant qu'un visé n'a pas été saisi à la main, il se complète d'après la recette (céréales, houblons, volume, levure) et l'habitude.
   r.autoT = { chemin: 1 } marque les valeurs remplies par l'appli ; taper une valeur la rend manuelle, la vider la remet en auto. */
const TGT_PATHS = TGT_REC.map(t => t[0]);
function recAutoVals(r) {
  const au = r.autoT || {}, man = p => { const v = getP(r, p); return au[p] || v == null || v === '' ? null : num(v); };
  const pb = recPb(r), vfv = recVfv(r), kg = sum(r.grains, x => x.q) || null, out = {};
  const rr = refFor(r, 'rdt'), ra = refFor(r, 'aa');
  const rdt = man('cible.rdt') ?? (rr ? Math.round(rr.w.med * 100) : null);
  out['cible.rdt'] = rdt;
  const og = man('cible.og') ?? (pb && kg && rdt ? (v => v === null ? null : +v.toFixed(3))(sgDeExtrait(pb, rdt / 100 * kg)) : null);
  out['cible.og'] = og;
  const att = man('cible.att') ?? (ra ? Math.round(ra.w.med * 100) : null);
  out['cible.att'] = att;
  const fg = man('cible.fg') ?? (og && att !== null ? +sgDePlato(plato(og) * (1 - att / 100)).toFixed(3) : null);
  out['cible.fg'] = fg;
  const b = og && fg ? balling(og, fg) : null;
  out['alc'] = man('alc') ?? (b ? +b.abv.toFixed(1) : null);
  const ie = vfv && og ? ibuEbc(r.boil, r.grains, vfv, og, r.wp, r.cible?.hs_min) : { ibu: null, ebc: null };
  out['cible.ibu'] = man('cible.ibu') ?? (num(ie.ibu) !== null && [...(r.boil || []), ...(r.wp || [])].some(x => num(x.q)) ? Math.round(ie.ibu) : null);
  out['cible.ebc'] = man('cible.ebc') ?? (num(ie.ebc) !== null && (r.grains || []).some(x => num(x.q)) ? Math.round(ie.ebc) : null);
  const hop = a => sum(a, x => (num(x.q) || 0) * hopF(x.n));
  const ch = vfv ? (hop(r.boil) + hop(r.wp)) * 1000 / vfv : 0, fr = vfv ? hop(r.dh) * 1000 / vfv : 0;
  out['cible.dose_chaud'] = man('cible.dose_chaud') ?? (ch > 0 ? +ch.toFixed(2) : null);
  out['cible.dose_froid'] = man('cible.dose_froid') ?? (fr > 0 ? +fr.toFixed(2) : null);
  return out;
}
/* applique les valeurs auto aux visés non saisis ; renvoie vrai si la recette a changé */
let recEditing = null, recRender = false; /* visé en cours de saisie : l'auto n'y touche pas tant que le champ a le focus */
function recAutoSync(r) {
  if (!r) return false; r.autoT = r.autoT || {}; let ch = false; const vals = recAutoVals(r);
  for (const p of TGT_PATHS) {
    const cur = getP(r, p), manual = cur != null && cur !== '' && !r.autoT[p], v = vals[p] ?? null;
    if (manual || p === recEditing) continue;
    if (v === null) { if (cur != null && cur !== '') { setP(r, p, null); ch = true; } if (r.autoT[p]) { delete r.autoT[p]; ch = true; } continue; }
    if (cur !== v || !r.autoT[p]) { setP(r, p, v); r.autoT[p] = 1; ch = true; }
  }
  return ch;
}
function vTargets(id) {
  const r = S.rec[id], k = ['rec', id];
  return `<div class="fields tg">${TGT_REC.map(([p, label, unit, ind, dg, mul]) => {
    const v = getP(r, p), ref = refFor(r, ind), ph = ref ? 'hab. ' + f(ref.w.med * mul, dg) : '';
    const au = !!r.autoT?.[p] && v != null && v !== '';
    return `<label class="fld${au ? ' autov' : ''}" title="${au ? 'Calculé d’après la recette : tape une valeur pour la fixer, vide le champ pour revenir en auto' : ''}"><span class="l">${esc(label)}${au ? ' <em class="auto">auto</em>' : ''}</span><span class="in"><input type="text" inputmode="decimal" data-k="rec|${esc(id)}|${p}" data-t="n" value="${esc(v == null ? '' : String(v).replace('.', ','))}" placeholder="${esc(ph)}" autocomplete="off" enterkeyhint="next">${unit ? `<i>${esc(unit)}</i>` : ''}</span></label>`;
  }).join('')}</div>`;
}
function vStatsHead(r, c) {
  const need = [];
  if (!recPb(r)) need.push('le volume pré-ébullition'); if (!(r.grains || []).some(x => num(x.q))) need.push('des céréales'); if (num(r.cible?.og) === null && !c.rdtUse) need.push('la DI visée ou un rendement');
  return need.length ? `<div class="note warnbox">Pour compléter les stats : ${need.join(', ')}.</div>` : '';
}
const ION_L = [['Ca', 'Ca'], ['Mg', 'Mg'], ['Na', 'Na'], ['Cl', 'Cl'], ['SO4', 'SO₄'], ['HCO3', 'HCO₃']];
const EAU_RES_DEF = { Ca: 118.3, Mg: 2.6, Na: 7.3, Cl: 20.6, SO4: 8.8, HCO3: 414.8 }; /* analyse du réseau ; HCO₃ = TAC 34 °f × 12,2 */
const SELS_ION = { CaSO4: { Ca: 40.078 / 172.17, SO4: 96.06 / 172.17 }, CaCl2: { Ca: 40.078 / 147.01, Cl: 70.906 / 147.01 }, MgSO4: { Mg: 24.305 / 246.47, SO4: 96.06 / 246.47 }, NaCl: { Na: 22.99 / 58.44, Cl: 35.453 / 58.44 } };
/* eau du réseau : lue chaque nuit sur moneaudebrassage.fr (table eau_reseau, Supabase) ; le mode manuel garde tes propres valeurs */
let EAU_NET = null; try { EAU_NET = JSON.parse(localStorage.getItem('ibc-eau-net') || 'null'); } catch (e) { /* */ }
const EAU_COL = { Ca: 'ca', Mg: 'mg', Na: 'na', Cl: 'cl', SO4: 'so4', HCO3: 'hco3' };
const eauManuel = () => !!S.cat?.params?.eau_res_manuel;
const eauAutoOk = () => !!EAU_NET && !eauManuel() && Object.values(EAU_COL).every(c => num(EAU_NET[c]) !== null);
const eauRes = () => { const p = S.cat?.params?.eau_res || {}, o = {}, au = eauAutoOk(); for (const k in EAU_RES_DEF) o[k] = au ? num(EAU_NET[EAU_COL[k]]) : (num(p[k]) ?? EAU_RES_DEF[k]); return o; };
const fDate = d => { const x = d ? new Date(d) : null; return x && !isNaN(x) ? x.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'; };
function eauAttendue(r) {
  const e = r.eau || {}, vol = num(e.vol), osm = Math.min(1, Math.max(0, num(e.osm) ?? 0)), res = eauRes(), o = {};
  for (const k in res) o[k] = res[k] * (1 - osm); /* eau osmosée supposée à 0 mg/L */
  if (vol) for (const [s, ions] of Object.entries(SELS_ION)) { const g = num(e.sels?.[s]); if (g) for (const ion in ions) o[ion] += g * ions[ion] * 1000 / vol; }
  return o;
}
function vEauTable(r) {
  const att = eauAttendue(r), vis = r.cible?.eau || {};
  const tiles = ION_L.map(([k, l]) => {
    const a = att[k], t = num(vis[k]); let cls = '', d = '';
    if (t !== null) { const e = a - t, lim = Math.max(5, 0.15 * t); cls = Math.abs(e) <= lim ? 'ok' : Math.abs(e) <= 2 * lim ? 'warn' : 'bad'; d = `${e >= 0 ? '+' : '−'}${f(Math.abs(e), 0)}`; }
    return `<div class="ion ${cls}"><div class="st-l">${l}</div><div class="st-v">${f(a, 0)}</div><div class="st-f">${t === null ? 'pas de cible' : `visé <b>${f(t, 0)}</b> · ${d}`}</div></div>`;
  }).join('');
  const ratio = att.SO4 > 0 && att.Cl > 0 ? att.Cl / att.SO4 : null, rv = num(vis.Cl) && num(vis.SO4) ? vis.Cl / vis.SO4 : null;
  return `<div class="ions">${tiles}<div class="ion"><div class="st-l">Cl : SO₄</div><div class="st-v">${ratio === null ? '—' : f(ratio, 2)}</div><div class="st-f">${rv ? `visé <b>${f(rv, 2)}</b>` : 'pas de cible'}</div></div></div>
    <div class="note">Attendu en mg/L = eau du réseau × part non osmosée + sels, pour le volume d’eau saisi. Eau osmosée comptée à 0 mg/L ; gypse CaSO₄·2H₂O, CaCl₂·2H₂O, Epsom MgSO₄·7H₂O.</div>`;
}
/* profils d'eau cités dans la littérature, par style BJCP (2021) — mg/L ; une valeur, une plage [min, max] ou null si la source ne la donne pas.
   Les styles BJCP rattachés sont une mise en correspondance : la source parle d'un style, d'une famille ou d'une ville historique. */
const EAU_SRC = {
  gf: ['Grundfos, Crafting the ideal water profile for your beer', 'https://www.grundfos.com/content/dam/local/sv-se/activity-assets/local-campaign/document/Crafting-the-ideal-water-profile-for-your-beer_WU.pdf', 'Cibles modernes par style (Grundfos, indicatif)'],
  cbb: ['Craft Beer & Brewing, Water Chemistry Calculator', 'https://www.beerandbrewing.com/tools/water-chemistry', 'Cibles par style (Craft Beer & Brewing)'],
  ms: ['Murphy & Son, Little Book of Liquor', 'https://www.murphyandson.co.uk/wp-content/uploads/2023/11/Little-book-of-Liquor_135x155mm_WEB.pdf', 'Cibles par style (Murphy & Son, UK ; alcalinité d’unité non précisée)'],
  bf: ['Brewer’s Friend, Summary of Target Water Profiles (Bru’n Water)', 'https://brewersfriend.com/brewing-water-target-profiles', 'Profils génériques et historiques (Bru’n Water, via Brewer’s Friend)'],
  bjcp: ['BJCP, Beer Exam Study Guide : Water (d’après Palmer, How to Brew)', 'https://www.bjcp.org/exam-certification/program/studying/beer-exam-study-guide/water/', 'Eaux historiques des villes (Palmer, via le guide BJCP)']
};
const EAU_STYLES = (() => {
  const o = [], R = (g, n, b, Ca, Mg, Na, Cl, SO4, HCO3, note = '') => o.push({ g, n, b, ion: { Ca, Mg, Na, Cl, SO4, HCO3 }, note });
  /* Grundfos */
  R('gf', 'Pilsner / Helles', '4A, 5D, 3A, 3B, 2A', 40, 8, 10, 50, 50, 30);
  R('gf', 'Pale Ale américaine', '18A, 18B, 12A', 80, 10, 30, 60, 180, 50);
  R('gf', 'West Coast IPA', '21A, 22A', 120, 10, 30, 60, 250, 50);
  R('gf', 'NEIPA (Hazy IPA)', '21C', 120, 10, 30, 195, 75, 50);
  R('gf', 'Bière de blé', '10A, 1D, 24A', 50, 8, 20, 75, 75, 30);
  R('gf', 'Brown ale', '13B, 19C', 80, 10, 30, 100, 90, 90);
  R('gf', 'Porter', '13C, 20A', 90, 10, 50, 100, 60, 180);
  R('gf', 'Stout sèche', '15B, 15C, 20B', 60, 8, 20, 60, 120, 25);
  R('gf', 'Stout douce / au lait', '16A, 16B', 90, 10, 60, 140, 60, 180);
  R('gf', 'Ambrée / Märzen', '6A, 7A, 19A', 90, 10, 30, 100, 100, 100);
  R('gf', 'Faible / sans alcool : lager ou pale ale', '—', 75, 10, 25, 100, 80, [0, 50], 'HCO₃ donné « < 50 »');
  R('gf', 'Faible / sans alcool : blé', '—', 60, 8, 30, 120, 60, 30);
  R('gf', 'Faible / sans alcool : IPA', '—', 120, 10, 30, 100, 200, 50);
  R('gf', 'Faible / sans alcool : NEIPA', '—', 125, 10, 30, 200, 75, 50);
  /* Craft Beer & Brewing */
  R('cbb', 'West Coast IPA', '21A, 22A', [75, 150], null, null, [50, 100], [200, 350], null, 'SO₄ : Cl de 2 à 3 : 1');
  R('cbb', 'New England IPA', '21C', [100, 200], null, null, [100, 200], [75, 150], null, 'SO₄ : Cl de 0,5 à 1 : 1');
  R('cbb', 'Pilsner de Bohême', '3A, 3B', [7, 15], null, null, [5, 10], [5, 10], null, 'eau très douce');
  R('cbb', 'Munich Helles', '4A', [50, 75], null, null, [10, 20], [10, 20], null);
  R('cbb', 'Irish Stout', '15B, 15C', [100, 150], null, null, [50, 100], [50, 100], null, 'bicarbonate modéré pour le pH');
  /* Murphy & Son */
  R('ms', 'Best Bitters & Pale Ales', '11A, 11B, 12A, 18B', [160, 220], null, null, [150, 250], [250, 400], null, 'alcalinité 20–60 ; SO₄ : Cl ≈ 2 : 1');
  R('ms', 'Strong Bitters & IPA classiques', '11C, 12C', [200, 220], null, null, [200, 300], [300, 400], null, 'alcalinité 20–60');
  R('ms', 'Soft Pale Ales', '18A, 18B', [100, 170], null, null, [80, 200], [80, 200], null, 'alcalinité 20–60 ; SO₄ : Cl ≈ 1 : 1');
  R('ms', 'New England IPA', '21C', [75, 140], null, null, [150, 200], [75, 150], null, 'alcalinité 25–40 ; Mg < 30');
  R('ms', 'Belgian-style Blonde', '25A', [75, 140], null, null, [150, 200], [75, 150], null, 'alcalinité 25–40 ; mêmes valeurs que la NEIPA dans la source');
  R('ms', 'Pale lagers & Pilsners', '1A, 1B, 2A, 3A, 3B, 4A, 5D', [50, 150], null, null, [50, 100], [0, 100], null, 'alcalinité 0–50');
  R('ms', 'Bières foncées continentales', '3D, 6C, 8A, 8B, 9A', [50, 100], null, null, [80, 130], [40, 75], null, 'alcalinité 50–80 ; SO₄ : Cl ≈ 1 : 2');
  R('ms', 'Weißbier & Kölsch', '5B, 10A', [50, 100], null, null, [50, 100], [0, 50], null, 'alcalinité 10–40');
  R('ms', 'Witbier', '24A', [50, 100], null, null, [60, 80], [60, 80], null, 'alcalinité 10–30');
  R('ms', 'Kettle sour', '23A', [120, 140], null, null, [30, 60], [30, 60], null, 'alcalinité 10–30');
  R('ms', 'Lambic', '23D, 23E, 23F', [120, 140], null, null, [35, 55], [60, 80], null, 'alcalinité 100–150');
  R('ms', 'Flanders Red / Oud Bruin', '23B, 23C', [100, 130], null, null, [60, 80], [30, 40], null, 'alcalinité 90–120');
  R('ms', 'Gose', '23G', [100, 130], null, [200, 250], [90, 150], [90, 150], null, 'alcalinité 20–50');
  R('ms', 'Mild', '13A', [120, 140], null, null, [150, 200], [100, 150], null, 'alcalinité 50–100');
  R('ms', 'Porter, Brown, Scotch, Baltic', '13B, 13C, 14A, 14B, 14C, 9C, 20A', [130, 160], null, null, [200, 300], [200, 300], null, 'alcalinité 80–150 ; Na < 150');
  R('ms', 'Stout', '15B, 15C, 16A–16D, 20B', [120, 140], null, null, [270, 310], [80, 120], null, 'alcalinité 80–150 ; Na < 150');
  R('ms', 'Black IPA', '21B', [80, 120], null, null, [100, 150], [100, 150], null, 'alcalinité 50–100');
  /* Bru'n Water via Brewer's Friend */
  R('bf', 'Équilibré (blonde à ambrée foncée)', '18A, 18B, 19A, 7A', 80, 5, 25, 75, 80, 100);
  R('bf', 'Équilibré, double minéralité (bières fortes)', '17A, 17B, 6C', 150, 10, 80, 150, 160, 220);
  R('bf', 'Claire, maltée, faible alcalinité (2–5 SRM)', '4A, 5A, 24A, 25A', 60, 5, 10, 95, 55, 0);
  R('bf', 'Claire, houblonnée, faible alcalinité (2–5 SRM)', '12A, 18A, 21A', 75, 5, 10, 50, 150, 0);
  R('bf', 'Bohême (Pilsen)', '3A, 3B, 4A, 5D', 7, 3, 2, 5, 5, 25);
  R('bf', 'Dortmund historique (Kolbach 1953)', '5C', 250, 20, 10, 100, 300, 340);
  R('bf', 'Dortmund décarbonatée à la chaux', '5C, 5D', 155, 23, 10, 100, 300, 53);
  R('bf', 'Munich non traitée (rapport 2013)', '8A, 8B, 9A', 82, 20, 4, 2, 16, 320, 'pas pour Helles ni Maibock');
  R('bf', 'Munich traitée', '6A, 4C', 40, 20, 4, 75, 52, 29);
  R('bf', 'Düsseldorf (rapport 2013)', '7B', 90, 12, 45, 82, 65, 223);
  R('bf', 'Burton-on-Trent (puits, 1869)', '11A, 11B, 11C, 12C', 270, 41, 113, 85, 720, 270, 'sans traitement');
  R('bf', 'Burton décarbonatée', '11A, 11B, 11C, 12C', 187, 41, 113, 85, 720, 20);
  R('bf', 'Dublin', '15B, 15C', 110, 4, 12, 19, 53, 280);
  R('bf', 'Édimbourg', '14A, 14B, 14C', 100, 18, 20, 45, 105, 235);
  R('bf', 'Londres', '13A, 13C', 100, 5, 35, 60, 50, 265);
  /* Palmer via BJCP */
  R('bjcp', 'Plzeň', '3A, 3B', 10, 3, 3, 4, 4, 3);
  R('bjcp', 'Dortmund', '5C, 5D', 225, 40, 60, 60, 120, 220);
  R('bjcp', 'Munich', '6A, 6C, 8A, 8B', 109, 21, 2, 36, 79, 171);
  R('bjcp', 'Vienne', '7A', 163, 68, 8, 39, 216, 243);
  R('bjcp', 'Burton', '11A, 11B, 11C, 12C', 352, 24, 44, 16, 820, 320);
  R('bjcp', 'Dublin', '15B, 15C', 118, 4, 12, 19, 54, 319);
  R('bjcp', 'Édimbourg', '14A, 14B, 14C', 100, 18, 20, 45, 105, 160);
  R('bjcp', 'Londres', '13A, 13C', 52, 32, 86, 34, 32, 104);
  return o;
})();
const eauMid = v => Array.isArray(v) ? (v[0] + v[1]) / 2 : v;
const eauFm = v => v == null ? '—' : Array.isArray(v) ? `${v[0]}–${v[1]}` : String(v);
function eauRows(q) {
  const t = normN(q || '').split(' ').filter(Boolean); let g = '', out = '';
  EAU_STYLES.forEach((x, i) => {
    const hay = normN(`${x.n} ${x.b} ${x.note} ${EAU_SRC[x.g][2]}`);
    if (!t.every(w => hay.includes(w))) return;
    if (x.g !== g) { g = x.g; out += `<tr class="eg"><th colspan="11">${esc(EAU_SRC[g][2])} <a href="${esc(EAU_SRC[g][1])}" target="_blank" rel="noopener">source</a></th></tr>`; }
    const so4 = eauMid(x.ion.SO4), cl = eauMid(x.ion.Cl), ra = so4 != null && cl ? f(so4 / cl, 1) : '—';
    out += `<tr><td class="en">${esc(x.n)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</td><td class="eb">${esc(x.b)}</td>${['Ca', 'Mg', 'Na', 'Cl', 'SO4', 'HCO3'].map(k => `<td>${eauFm(x.ion[k])}</td>`).join('')}<td>${ra}</td><td><button class="btn sm" data-act="eau-viser" data-i="${i}" title="Remplit le profil visé avec ce profil (milieu des plages)">Viser</button></td></tr>`;
  });
  return out || '<tr><td colspan="11" class="sub">Aucun profil ne correspond.</td></tr>';
}
function vEauStyles() {
  return `<details class="more" id="eaud"${S.eauOpen ? ' open' : ''}><summary>Profils d’eau de la littérature par style BJCP (${EAU_STYLES.length})</summary>
    <div class="row"><span class="in" style="flex:1;min-width:180px"><input id="eauq" placeholder="Filtrer : style, code BJCP (21C, 15B…), ville, source" value="${esc(S.eauQ || '')}" autocomplete="off"></span></div>
    <div class="eautw"><table class="eaut"><thead><tr><th>Profil</th><th>Styles BJCP</th><th>Ca</th><th>Mg</th><th>Na</th><th>Cl</th><th>SO₄</th><th>HCO₃</th><th title="Sulfate : chlorure">SO₄:Cl</th><th></th></tr></thead><tbody id="eautb">${eauRows(S.eauQ)}</tbody></table></div>
    <div class="note">mg/L. Les profils sont des repères, pas des spécifications : les eaux historiques ne tiennent pas compte des traitements des brasseurs, et les styles BJCP rattachés sont une mise en correspondance (la source parle d’un style, d’une famille ou d’une ville). « Viser » remplit le profil visé avec le milieu des plages ; une ion que la source ne donne pas n’est pas modifiée. Sources : ${Object.values(EAU_SRC).map(x => `<a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a>`).join(' · ')}.</div></details>`;
}
function vEauNetNote() {
  const n = EAU_NET;
  if (!n) return '<div class="note">Valeurs par défaut : analyse du réseau (TAC 34 °f, HCO₃ = TAC × 12,2). La lecture automatique n’a pas encore répondu.</div>';
  const man = eauManuel(), ds = Object.values(n.dates || {}).filter(Boolean).sort(), last = ds.length ? ds[ds.length - 1] : null;
  return `<div class="note">${man ? '<b>Mode manuel</b> : tes valeurs sont utilisées. ' : ''}Source : <a href="https://www.moneaudebrassage.fr/?departement=21&commune=GEVREY-CHAMBERTIN" target="_blank" rel="noopener">moneaudebrassage.fr</a> (données data.gouv.fr), ${esc(n.commune || '')}, quartier « ${esc(n.quartier || '')} »${n.reseau ? `, réseau ${esc(n.reseau)}` : ''}. Dernière analyse : ${fDate(last)} ; vérifié le ${fDate(n.verifie_le)}${n.change_le ? ` ; valeurs modifiées le ${fDate(n.change_le)}` : ''}. Mise à jour automatique chaque nuit.${n.erreur ? ` <b>Dernière lecture en erreur : ${esc(n.erreur)}</b> (valeurs précédentes conservées).` : ''}</div>
    <div class="row"><button class="btn sm" data-act="eau-mode" data-v="${man ? 'auto' : 'manuel'}">${man ? '↺ Revenir à l’automatique' : 'Saisir à la main'}</button></div>`;
}
function vEauRec(id) {
  const k = ['rec', id], rs = eauRes();
  return `<section class="card z-wat c2"><h3>Eau <small>profil attendu d’après le réseau, l’osmose et les sels</small></h3>
    <div class="fields">${fld(k, 'eau.vol', 'Volume d’eau', 'L')}${fld(k, 'eau.osm', 'Eau osmosée', '0-1')}${fld(k, 'eau.sels.CaSO4', 'Gypse CaSO₄', 'g')}${fld(k, 'eau.sels.CaCl2', 'CaCl₂', 'g')}${fld(k, 'eau.sels.MgSO4', 'Epsom MgSO₄', 'g')}${fld(k, 'eau.sels.NaCl', 'Sel NaCl', 'g')}</div>
    <div data-rwater>${vEauTable(S.rec[id])}</div>
    ${vEauStyles()}
    <details class="more"><summary>Profil visé (mg/L)</summary><div class="fields">${ION_L.map(([i, l]) => fld(k, 'cible.eau.' + i, l, 'mg/L')).join('')}</div></details>
    <details class="more" id="eaur"${S.eauResOpen ? ' open' : ''}><summary>Eau du réseau (analyse commune à toutes les recettes)${eauAutoOk() ? ' <em class="auto">auto</em>' : ''}</summary>
      <div class="fields">${ION_L.map(([i, l]) => `<label class="fld${eauAutoOk() ? ' autov' : ''}"><span class="l">${l}</span><span class="in"><input data-k="cat||params.eau_res.${i}" data-t="n" data-rr="1" inputmode="decimal" value="${esc(String(rs[i]).replace('.', ','))}"${eauAutoOk() ? ' readonly' : ''}><i>mg/L</i></span></label>`).join('')}</div>
      ${vEauNetNote()}</details>
  </section>`;
}
function vStatsCard(id) {
  const r = S.rec[id]; if (recAutoSync(r)) queue('rec', id);
  const c = recCalc(r);
  return `<section class="card z-brw c2 recst"><div class="row"><h3>Stats attendues <small>une tuile par indicateur : ce que donne la recette (gros chiffre), ta cible (à saisir), ce que tu obtiens d’habitude (bande)</small></h3><span class="spacer"></span><button class="btn sm" data-act="rauto" data-id="${esc(id)}" title="Remet toutes les cibles en automatique : calculées d’après la recette et l’habitude">↺ Tout en auto</button></div>
    <div data-rstats>${vStatsHead(r, c)}${vStatTiles(r, c)}</div>
    <div class="legend"><span><i class="k att"></i>attendu</span><span><i class="k vis"></i>visé</span><span><i class="k band"></i>habituel (8 lots sur 10)</span><span><i class="k med"></i>médiane</span>${REFS ? '' : '<span class="sub">Chargement de l’historique…</span>'}</div>
    <details class="more"><summary>Comment c’est calculé</summary><div class="note">Mêmes formules que les feuilles PROD : °P = polynôme de la feuille ; masse d’extrait = volume pré-ébullition × DI × 0,998203 × °P ÷ 100 ; rendement = extrait ÷ kg de malt ; atténuation apparente = 1 − °P final ÷ °P initial ; ALC = Balling (extrait réel = 0,1808 °Pi + 0,8192 °Pf, alcool masse ÷ (2,0665 − 0,010665 °Pi), × DF ÷ 0,791) ; dosage houblon en équivalent T90 ÷ volume par batch (pré-ébullition − ${f(recPertes())} L). IBU : Tinseth ; couleur : Morey (pas de calcul dans les feuilles). Habituel : 10e–90e centile des brassins 2025-2026 (fermentation : lots terminés seulement).</div></details>
  </section>`;
}
function recTable(rid, path, cat, withT, tLabel, qUnit) {
  const rows = S.rec[rid]?.[path] || [], cls = withT ? ' t' : '';
  return `<div class="ing" data-rpart="${esc(rid)}|${path}">
    <div class="ing-h${cls}"><span>Nom</span>${withT ? `<span>${esc(tLabel)}</span>` : ''}<span>Qté (${qUnit})</span><span class="hpu">PU</span><span>Coût</span><span></span></div>
    ${rows.map((r, i) => `<div class="ing-r${cls}">
      <span class="in"><input data-k="rec|${rid}|${path}.${i}.n" data-t="s" data-cat="${cat}" list="dl-${cat}" value="${esc(r.n || '')}" aria-label="Nom" autocomplete="off" enterkeyhint="next"></span>
      ${withT ? `<span class="in"><input inputmode="decimal" data-k="rec|${rid}|${path}.${i}.${withT}" data-t="n" value="${esc(r[withT] == null ? '' : String(r[withT]).replace('.', ','))}" aria-label="${esc(tLabel)}" placeholder="${esc(tLabel)}" enterkeyhint="next"></span>` : ''}
      <span class="in"><input inputmode="decimal" data-k="rec|${rid}|${path}.${i}.q" data-t="n" value="${esc(r.q == null ? '' : String(r.q).replace('.', ','))}" aria-label="Quantité" placeholder="${qUnit}" enterkeyhint="next"></span>
      <span class="pu" data-rcalc="pu|${path}|${i}">—</span><span class="co" data-rcalc="co|${path}|${i}">—</span>
      <button class="x" data-act="rdelrow" data-id="${esc(rid)}" data-p="${path}" data-i="${i}" aria-label="Retirer la ligne">×</button>
    </div>`).join('')}
    <div class="ing-f"><button class="btn sm" data-act="raddrow" data-id="${esc(rid)}" data-p="${path}">+ Ajouter</button><span data-rcalc="tot|${path}">—</span></div>
  </div>`;
}
const rTab = (rid, k) => { const p = REC_PARTS.find(x => x[0] === k); return recTable(rid, k, p[1], p[2], p[3], p[4]); };
function reRecPart(rid, path) {
  const el = [...app.querySelectorAll('[data-rpart]')].find(n => n.dataset.rpart === rid + '|' + path);
  if (!el) { render(); return; } el.outerHTML = rTab(rid, path); refreshCalcs();
}
/* met à jour les tuiles sans détruire le champ « visé » en cours de saisie (sinon le curseur saute) */
function patchStats(st, html) {
  const ae = document.activeElement, inside = ae && st.contains(ae) && ae.matches('.st input');
  if (!inside) { st.innerHTML = html; return; }
  const tmp = document.createElement('div'); tmp.innerHTML = html;
  const olds = [...st.querySelectorAll('.st')], news = [...tmp.querySelectorAll('.st')];
  if (olds.length !== news.length) { const key = ae.dataset.k, pos = ae.selectionStart; st.innerHTML = html; const n = key && st.querySelector(`input[data-k="${CSS.escape(key)}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* */ } } return; }
  const head = st.querySelector('.note.warnbox'), nh = tmp.querySelector('.note.warnbox'); if (head && nh) head.replaceWith(nh); else if (head) head.remove(); else if (nh) st.prepend(nh);
  olds.forEach((o, k) => {
    const n = news[k]; o.className = n.className; o.title = n.title;
    for (const sel of ['.st-v', '.gg', '.st-s', '.st-fix', '.st-d']) { const a = o.querySelector(sel), b = n.querySelector(sel); if (a && b) a.replaceWith(b); else if (a) a.remove(); else if (b) o.append(b); }
    const of = o.querySelector('.st-f'), nf = n.querySelector('.st-f'), ov = of?.querySelector('.vin'), nv = nf?.querySelector('.vin');
    if (of && nf && ov && nv) {
      ov.className = nv.className; const oe = ov.querySelector('em.auto'), ne = nv.querySelector('em.auto'); if (oe && !ne) oe.remove(); else if (!oe && ne) ov.querySelector('input').before(ne.cloneNode(true));
      ov.querySelector('input').placeholder = nv.querySelector('input').placeholder; [...of.children].forEach(x => { if (x !== ov) x.remove(); }); [...nf.children].forEach(x => { if (x !== nv) of.append(x); });
    } else if (of && nf) of.replaceWith(nf);
  });
}
function refreshRec() {
  const r = S.rec[S.rsel]; if (!r) return;
  if (recAutoSync(r)) queue('rec', S.rsel);
  for (const p of TGT_PATHS) app.querySelectorAll(`input[data-k="rec|${CSS.escape(S.rsel)}|${p}"]`).forEach(inp => {
    const lab = inp.closest('label.fld'), au = !!r.autoT?.[p] && getP(r, p) != null && getP(r, p) !== '';
    if (lab) { lab.classList.toggle('autov', au); const l = lab.querySelector('.l'); if (l) { l.querySelector('em.auto')?.remove(); if (au) l.insertAdjacentHTML('beforeend', ' <em class="auto">auto</em>'); } }
    if (inp !== document.activeElement) { const v = getP(r, p); inp.value = v == null ? '' : String(v).replace('.', ','); }
  });
  const c = recCalc(r);
  { const sm = app.querySelector('[data-rsum]'); if (sm) sm.innerHTML = recSumVals(r); }
  const sw = app.querySelector('[data-ebcsw]'); if (sw) sw.style.background = ebcHex(c.ebc);
  if (!REFS) loadRefs();
  { const st = app.querySelector('[data-rstats]'); if (st) patchStats(st, vStatsHead(r, c) + vStatTiles(r, c)); const wt = app.querySelector('[data-rwater]'); if (wt) wt.innerHTML = vEauTable(r); }
  app.querySelectorAll('[data-rcalc]').forEach(el => {
    const [t, k, i] = el.dataset.rcalc.split('|');
    if (t === 'pu' || t === 'co') {
      const x = r[k]?.[+i]; if (!x) return; const it = catItem(REC_PARTS.find(p => p[0] === k)[1], x.n);
      if (t === 'pu') { el.textContent = x.n ? (num(it?.p) ? f(it.p, 2) : 'prix ?') : ''; el.classList.toggle('miss', !!x.n && !num(it?.p)); }
      else el.textContent = x.n && num(x.q) && num(it?.p) ? eur(x.q * it.p) : '';
      return;
    }
    if (t === 'tot') { const a = r[k] || []; el.innerHTML = a.length ? `Total <b>${f(c[k + '.q'], c[k + '.q'] < 10 ? 3 : 1)}</b>${['boil', 'wp', 'dh'].includes(k) && recVfv(r) ? ` · <b>${f(sum(a, x => (num(x.q) || 0) * hopF(x.n)) * 1000 / recVfv(r), 2)}</b> g/L éq. T90` : ''} · <b>${eur(c[k + '.c'])}</b>` : ''; return; }
    if (t === 'v') el.textContent = (FMTS[el.dataset.f] || FMTS.f1)(c[k] ?? null);
  });
}
const rkp = (label, ck, fk, unit = '') => `<div class="kpi"><div class="k">${esc(label)}</div><div class="v"><span data-rcalc="v|${ck}" data-f="${fk}">—</span>${unit ? ` <small>${esc(unit)}</small>` : ''}</div></div>`;

function vRecettes() {
  const ls = recsFiltered();
  if (S.got.rec && (!S.rsel || !S.rec[S.rsel])) S.rsel = ls[0]?.[0] || null;
  if (!S.got.rec) return '<div class="empty">Chargement des recettes…</div>';
  const nw = window.innerWidth < 980;
  const list = `<div style="display:flex;flex-direction:column;gap:10px;min-width:0">
    <div class="row"><span class="in" style="flex:1;min-width:160px"><input id="recq" placeholder="Chercher une recette, un style" value="${esc(S.rq)}" autocomplete="off"></span><button class="btn pri" data-act="rnew">Nouvelle recette</button></div>
    ${S.rnew ? vRecNew() : ''}
    <div class="list" id="reclist">${recRows(ls)}</div></div>`;
  if (nw && S.recOpen && S.rsel) return `<button class="btn ghost" data-act="rback">‹ Toutes les recettes</button>` + vRecDetail(S.rsel);
  if (nw) return `<h2>Recettes <span class="sub">${Object.keys(S.rec).length} au catalogue</span></h2>` + list;
  return `<h2>Recettes <span class="sub">${Object.keys(S.rec).length} au catalogue</span></h2><div class="grid2" style="grid-template-columns:minmax(0,340px) minmax(0,1fr);align-items:start">${list}<div style="display:flex;flex-direction:column;gap:16px;min-width:0">${S.rsel ? vRecDetail(S.rsel) : '<div class="empty">Crée ta première recette avec « Nouvelle recette ».</div>'}</div></div>`;
}
function vRecNew() {
  const n = S.rnew;
  return `<section class="card z-brw"><h3>Nouvelle recette</h3><div class="fields">
      <label class="fld"><span class="l">Nom</span><span class="in"><input id="rn-nom" value="${esc(n.nom)}" autocomplete="off" enterkeyhint="done"></span></label>
      <label class="fld"><span class="l">Partir de</span><span class="in"><select id="rn-from"><option value="">Recette vide</option>${recsSorted().map(([id, r]) => `<option value="${esc(id)}"${id === n.from ? ' selected' : ''}>Copie de ${esc(r.nom)}</option>`).join('')}</select></span></label>
    </div>${n.err ? `<div class="warnbox">${esc(n.err)}</div>` : ''}
    <div class="row"><span class="spacer"></span><button class="btn ghost" data-act="rn-cancel">Annuler</button><button class="btn pri" data-act="rn-ok">Créer</button></div></section>`;
}
function vRecDetail(id) {
  const r = S.rec[id], k = ['rec', id], lots = recLots(r), last = lots[0]?.[1];
  const parts = [['consignes', vConsignes(id)], ['stats', vStatsCard(id)], ['eau', vEauRec(id)], ['calendrier', vCalendrierType(id)]].map(([s, h]) => [s, recAnc(h, s)]);
  const recTop = parts.map(x => x[1]).join('\n  ');
  const present = [...parts.filter(x => x[1]).map(x => x[0]), 'cereales', 'houblons', 'levure', 'autres', 'estimation', 'notes'];
  return recTabHide(`${vRecSum(id, present)}<section class="card"><div class="row"><h2 style="font-size:26px">${bdot(beerCol('', id), 1)}${esc(r.nom || 'Sans nom')}${r.style ? ` <span class="sub" style="font-family:var(--f-body);font-size:16px">${esc(r.style)}</span>` : ''}</h2><span class="spacer"></span>
      <button class="btn" data-act="rplan" data-id="${esc(id)}">Planifier</button><button class="btn pri" data-act="rbrew" data-id="${esc(id)}">Brasser cette recette</button></div>
    <div class="fields">
      ${fld(k, 'nom', 'Nom', '', 's', '', true)}${fld(k, 'style', 'Style', '', 's')}${fld(k, 'alc', 'ALC visé', '% vol')}${fld(k, 'volBatch', 'Volume pré-ébullition', 'L')}<div class="fld calc"><span class="l">Volume par batch <small>pré-ébu − ${f(recPertes())} L</small></span><span class="in"><output data-rcalc="v|vfvR" data-f="f0">—</output><i>L</i></span></div>
      <label class="fld"><span class="l">Couleur de la bière</span><span class="in colin"><input type="color" data-k="rec|${id}|couleur" data-t="s" data-rr="1" value="${recCol(id) || kwCol(r.nom)}" aria-label="Couleur de la bière"><i>${isHex(r.couleur) ? 'choisie' : BEER_DEF[id] ? 'calendrier' : 'auto'}</i></span></label>
    </div>
    <div class="note">Quantités pour <b>un batch</b> (volume entonné = pré-ébullition − pertes, comme la feuille PROD). ${lots.length ? `Brassée ${lots.length} fois, dernier lot ${esc(last.lot)} le ${fmtD(last.date)}.` : 'Pas encore brassée.'}${r.source && r.source !== 'app' ? ` Reprise du lot ${esc(r.source)}.` : ''}</div>
  </section>
  ${recTop}
  <div class="rgrid">
  <div class="rcol">
    <section id="rs-cereales" class="card z-cer"><h3>Céréales</h3>${rTab(id, 'grains')}</section>
    <section id="rs-houblons" class="card z-hop"><h3>Houblons</h3>
      <div class="sub">Ébullition</div>${rTab(id, 'boil')}
      <div class="sub">Whirlpool / hop-stand</div>${rTab(id, 'wp')}
      <div class="sub">Dry-hop <small>(J+ = jour après brassage)</small></div>${rTab(id, 'dh')}
      <div class="fields">${`<div class="fld calc"><span class="l">Dosage à chaud</span><span class="in"><output data-rcalc="v|chaud" data-f="f2">—</output><i>g/L</i></span></div><div class="fld calc"><span class="l">Dosage à froid</span><span class="in"><output data-rcalc="v|froid" data-f="f2">—</output><i>g/L</i></span></div>`}</div>
    </section>
    <section id="rs-levure" class="card z-yst"><h3>Levure</h3>${rTab(id, 'levures')}</section>
    <section id="rs-autres" class="card z-yst"><h3>Autres ingrédients</h3>${rTab(id, 'autres')}</section>
  </div>
  <div class="rcol">
    <section id="rs-estimation" class="card z-brw"><h3>Estimation par batch</h3><div class="kpis" style="grid-template-columns:repeat(2,minmax(0,1fr))">
      ${rkp('Coût matière', 'mat', 'eur0')}${rkp('Matière / L', 'matL', 'f2', '€')}${rkp('Droits / L', 'droitsL', 'f2', '€')}${rkp('Dosage houblon', 'dose', 'f1', 'g/L')}${rkp('Céréales', 'grains.q', 'f0', 'kg')}${rkp('Prix manquants', 'miss', 'f0')}${rkp('ALC attendu', 'abv', 'f1', '% vol')}${rkp('Rendement requis', 'rdtReq', 'pct')}${rkp('Amertume', 'ibu', 'f0', 'IBU')}${rkp('Couleur', 'ebc', 'f0', 'EBC')}<div class="ebcsw" data-ebcsw style="background:${ebcHex(recCalc(r).ebc)}" title="Teinte estimée"></div>${''}
    </div><div class="note">Prix du catalogue actuel (volet Coûts), droits au taux d’accise en vigueur.</div></section>
    <section id="rs-notes" class="card"><h3>Notes</h3><textarea data-k="rec|${id}|notes" data-t="s" aria-label="Notes de recette" placeholder="Profil d’eau, empâtage, température de fermentation…">${esc(r.notes || '')}</textarea>
      <div class="row"><span class="spacer"></span>
      ${S.confirm?.type === 'delrec' && S.confirm.id === id ? `<span class="warnbox">Supprimer ${esc(r.nom)} ? Les lots déjà brassés ne changent pas.</span><button class="btn sm" data-act="cancelc">Annuler</button><button class="btn sm pri" data-act="okc">Supprimer</button>` : `<button class="btn ghost sm" data-act="rdup" data-id="${esc(id)}">Dupliquer</button><button class="btn ghost sm" data-act="rdel" data-id="${esc(id)}">Supprimer</button>`}</div></section>
  </div>
  </div>`);
}
function recCreate() {
  const n = S.rnew; n.nom = ($('#rn-nom')?.value || '').trim(); n.from = $('#rn-from')?.value || '';
  if (!n.nom) { n.err = 'Donne un nom à la recette.'; render(); $('#rn-nom')?.focus(); return; }
  if (Object.values(S.rec).some(r => normN(r.nom) === normN(n.nom))) { n.err = `La recette « ${n.nom} » existe déjà.`; render(); return; }
  const src = S.rec[n.from], id = recSlug(n.nom);
  const r = src ? { ...clone(src), nom: n.nom, source: 'app' } : { nom: n.nom, style: '', alc: null, volBatch: 2400, source: 'app', grains: [], boil: [], wp: [], dh: [], levures: [], autres: [], notes: '' };
  r.couleur = freeCol(); S.rec[id] = r; queue('rec', id); S.rnew = null; S.rsel = id; S.recOpen = true; syncHash(false); render(); window.scrollTo(0, 0);
  toast(`Recette ${n.nom} créée`);
}
