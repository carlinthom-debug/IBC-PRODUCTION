/* Production IBC · 14-vue-recettes.js — Vue Recettes : couleur, formules PROD, fenêtres habituelles */
'use strict';
/* ====================================================================== couleur de chaque bière
   Reprises du Calendrier_2026 (légende de Feuil1 et blocs colorés de Feuil2) ; les autres sont attribuées pour rester distinctes.
   Une couleur choisie dans le volet Recettes (champ couleur) remplace toujours celle-ci. */
const BEER_DEF = {
  'white-paradise': '#00B0F0', 'mountain-trip': '#AF4D11', 'glory-of-pompei': '#C00000', 'american-f-cking-dream': '#FFC000',
  'american-dream': '#E39B00', 'double-neipa': '#7030A0', 'monster-of-hops': '#42E600', 'summertime-love': '#FF0066',
  'happy-guinguette': '#FFFF00', 'last-train-to-amarillo': '#FFD966', 'tripel-trapettiste': '#C55A11', 'single-trapettiste': '#FBE5D6',
  'destination-2027': '#262626', 'cafe-racer': '#AFABAB', 'golden-coast-power': '#E6B800', 'blonde-hagalaz': '#EADB8A',
  'back-from-the-dead': '#5B3A29', 'blanche-abricot-romarin': '#F4B183', 'citra-my-love': '#CDDC39', 'mosaic-my-love': '#43A047',
  'simcoe-my-love': '#827717', 'dark-lager': '#3B2F2F', 'dubble-trapettiste': '#8B4513', 'hagalaz': '#4F6D7A',
  'hagalaz-english-ipa': '#B5651D', 'ipa-hagalaz': '#1F3864', 'hop-wheels': '#00838F', 'la-truckeuse': '#D46A6A',
  'propa': '#BFBFBF', 'public-ennemy': '#7F6000', 'roller-coaster': '#00B050', 'rumble-in-the-haze': '#A64CA6',
  'salty-kisses': '#4BC5C5', 'sans-alcool': '#9DC3E6', 'session': '#C5E0B4', 'sunset-colada': '#FF7F50',
  'welcome-to-area-51': '#1ABC9C', 'wild-witch': '#4A235A', 'xv-2-pinte': '#2E75B6',
};
const BEER_KW = [[/strata/, '#0070C0'], [/saison 27|saison/, '#FF9933'], [/gose/, '#FF66FF'], [/midlife/, '#FF66FF'], [/knock/, '#FF0000'], [/1989/, '#92D050'], [/wee heavy/, '#BF9000'], [/amber/, '#FFD966'], [/foodies/, '#A9D18E'], [/winter/, '#7B2C2C'], [/grisette/, '#D9D9A0'], [/barley/, '#6E3B1E']];
const BEER_PAL = ['#E15759', '#4E79A7', '#F28E2B', '#76B7B2', '#59A14F', '#EDC948', '#B07AA1', '#FF9DA7', '#9C755F', '#86BCB6', '#D37295', '#499894', '#FABFD2', '#8CD17D', '#B6992D', '#79706E'];
const hashS = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');
function recByName(name) { const k = normN(name); if (!k) return null; for (const [id, r] of Object.entries(S.rec)) if (normN(r.nom) === k) return [id, r]; return null; }
function recCol(id) { const r = S.rec[id]; if (!r) return null; return isHex(r.couleur) ? r.couleur : BEER_DEF[id] || null; }
function beerCol(name, recId) {
  if (recId && S.rec[recId]) return recCol(recId) || kwCol(S.rec[recId].nom);
  const hit = recByName(name); if (hit) return recCol(hit[0]) || kwCol(hit[1].nom);
  return kwCol(name);
}
function kwCol(name) { const k = normN(name); if (!k) return '#9AA39B'; const h = BEER_KW.find(([re]) => re.test(k)); return h ? h[1] : BEER_PAL[hashS(k) % BEER_PAL.length]; }
function freeCol() { const used = new Set(Object.keys(S.rec).map(id => (recCol(id) || '').toUpperCase())); return BEER_PAL.find(c => !used.has(c)) || BEER_PAL[Object.keys(S.rec).length % BEER_PAL.length]; }
const bdot = (c, lg) => `<i class="bdot${lg ? ' lg' : ''}" style="--bc:${c}" aria-hidden="true"></i>`;
/* ====================================================================== vue RECETTES */
const REC_PARTS = [['grains', 'grains', '', '', 'kg'], ['boil', 'houblons', 't', 'min', 'kg'], ['wp', 'houblons', 't', '°C', 'kg'], ['dh', 'houblons', 'j', 'J+', 'kg'], ['levures', 'levures', '', '', 'paquets'], ['autres', 'autres', '', '', 'unité']];
const recSlug = nom => { const b = normN(nom).replace(/ /g, '-').slice(0, 80) || 'recette'; let s = b, i = 2; while (S.rec[s]) s = `${b}-${i++}`; return s; };
const recsSorted = () => Object.entries(S.rec).sort((a, b) => (a[1].nom || '').localeCompare(b[1].nom || '', 'fr'));
const recsFiltered = () => recsSorted().filter(([, r]) => !S.rq || normN(r.nom + ' ' + (r.style || '')).includes(normN(S.rq)));
function recLots(r) { const k = normN(r.nom); return lotsSorted().filter(([, l]) => k && normN(l.recette) === k); }
const recRows = ls => ls.map(([id, r]) => { const n = recLots(r).length; return `<button class="li rli" data-act="rsel" data-id="${esc(id)}" aria-current="${id === S.rsel}"><span class="nm">${bdot(beerCol('', id))}<b>${esc(r.nom || 'Sans nom')}</b><br><span class="dt">${[num(r.alc) !== null ? f(r.alc, 1) + ' % vol' : '', r.style ? esc(r.style) : ''].filter(Boolean).join(' · ') || '—'}</span></span><span class="pill">${n ? n + ' lot' + (n > 1 ? 's' : '') : 'jamais brassée'}</span></button>`; }).join('') || '<div class="empty">Aucune recette ne correspond.</div>';

function recCalc(r) {
  const o = {}, cost = k => sum(r[k], x => { const it = catItem(REC_PARTS.find(p => p[0] === k)[1], x.n); return (num(x.q) || 0) * (num(it?.p) || 0); });
  for (const [k] of REC_PARTS) { o[k + '.q'] = sum(r[k], x => x.q); o[k + '.c'] = cost(k); }
  o.mat = REC_PARTS.reduce((a, [k]) => a + o[k + '.c'], 0);
  const v = recVfv(r);
  o.chaud = v ? (sum(r.boil, x => (num(x.q) || 0) * hopF(x.n)) + sum(r.wp, x => (num(x.q) || 0) * hopF(x.n))) * 1000 / v : null;
  o.froid = v ? sum(r.dh, x => (num(x.q) || 0) * hopF(x.n)) * 1000 / v : null;
  o.dose = (o.chaud ?? 0) + (o.froid ?? 0) || null;
  o.matL = v ? o.mat / v : null;

  o.droitsL = num(r.alc) ? (num(P().accise) || 0) * r.alc / 100 : null;
  Object.assign(o, recStats(r)); o.ibu = o.ibuSt; o.ebc = o.ebcSt;
  o.miss = 0; for (const [k, cat] of REC_PARTS) for (const x of r[k] || []) if (x.n && !num(catItem(cat, x.n)?.p)) o.miss++;
  return o;
}

/* ====================================================================== mêmes formules que les feuilles PROD */
/* °P ↔ SG (polynôme ASBC de la feuille, inversé par dichotomie), alcool Balling (tableau de fermentation), correction de densité selon la T° */
function sgDePlato(p) { if (num(p) === null) return null; let lo = 0.99, hi = 1.2; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (plato(m) < p) lo = m; else hi = m; } return (lo + hi) / 2; }
function balling(di, df) {
  if (!num(di) || !num(df)) return null; const pi = plato(di), pf = plato(df), er = 0.1808 * pi + 0.8192 * pf, abw = (pi - er) / (2.0665 - 0.010665 * pi);
  return { pi, pf, er, aa: 1 - pf / pi, ra: 1 - er / pi, abw, abv: abw * df / 0.791 };
}
const dens20 = (d, t) => num(d) && num(t) !== null ? d / (-0.0000001 * t ** 4 + 0.00004 * t ** 3 - 0.0075 * t ** 2 + 0.0512 * t + 999.83) * 1000 * 0.99816 : null;
const extraitDe = (v, d) => v * d * 0.998203 * plato(d) / 100;   /* masse de moût × °P (feuille : masse d'extrait) */
function sgDeExtrait(v, ex) { if (!v || !ex || ex <= 0) return null; let lo = 1.0, hi = 1.2; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (extraitDe(v, m) < ex) lo = m; else hi = m; } return (lo + hi) / 2; }
/* volume d'une recette : on saisit le volume pré-ébullition ; le volume par batch (entonné) = pré-ébullition − pertes (100 L, comme la feuille) */
const recPertes = () => num(P().pertes) ?? 100;
const recPb = r => num(r?.volBatch);
const recVfv = r => recPb(r) ? Math.max(0, recPb(r) - recPertes()) : null;
const recYeast = r => { const a = (r.levures || []).filter(x => x.n); return a.length ? a.reduce((p, x) => (num(x.q) || 0) > (num(p.q) || 0) ? x : p).n : null; };

/* ====================================================================== fenêtres habituelles (mémoire des brassins 2025-2026, table Supabase brassins_historique) */
let REFS = null, refsBusy = false;
function refsFromRows(rows) {
  const F = {};
  for (const x of rows) { const e = ((F[x.portee] ||= {})[x.cle] ||= { libelle: x.libelle }); e[x.ind] = { n: +x.n, med: +x.med, p10: +x.p10, p90: +x.p90, min: +x.min, max: +x.max }; }
  return F;
}
let eauLoaded = false;
async function loadEau() {
  if (eauLoaded || !S.sb || S.mode !== 'supa') return; eauLoaded = true;
  let chg = false;
  try {
    const n = await S.sb.from('eau_reseau').select('*').eq('cle', 'principal').maybeSingle();
    if (!n.error && n.data && n.data.ca != null) { if (JSON.stringify(n.data) !== JSON.stringify(EAU_NET)) chg = true; EAU_NET = n.data; try { localStorage.setItem('ibc-eau-net', JSON.stringify(EAU_NET)); } catch (e) { /* */ } }
    const l = await S.sb.from('profils_eau_litterature').select('ordre,groupe,groupe_libelle,source_nom,source_url,nom,bjcp,ions,note').order('ordre').limit(500);
    if (!l.error && l.data?.length >= 10) {
      const src = {}; l.data.forEach(x => { src[x.groupe] = src[x.groupe] || [x.source_nom, x.source_url, x.groupe_libelle]; });
      if (l.data.every(x => src[x.groupe])) {
        const rows = l.data.map(x => ({ g: x.groupe, n: x.nom, b: x.bjcp, ion: x.ions, note: x.note }));
        if (JSON.stringify(rows) !== JSON.stringify(EAU_STYLES)) { EAU_STYLES.length = 0; EAU_STYLES.push(...rows); for (const k of Object.keys(EAU_SRC)) delete EAU_SRC[k]; Object.assign(EAU_SRC, src); chg = true; }
      }
    }
  } catch (e) { /* hors ligne : valeurs en cache ou constantes de l'application */ }
  if (chg && S.view === 'recettes' && !document.activeElement?.closest?.('input,textarea,select')) render();
}
async function loadRefs() {
  if (refsBusy) return; refsBusy = true;
  try {
    if (S.sb && S.mode === 'supa') { const r = await S.sb.from('v_fenetres').select('portee,cle,libelle,ind,n,med,p10,p90,min,max').limit(5000); if (!r.error && r.data?.length) { REFS = refsFromRows(r.data); try { localStorage.setItem('ibc-refs', JSON.stringify(REFS)); } catch (e) { /* */ } } }
    if (!REFS) { try { REFS = JSON.parse(localStorage.getItem('ibc-refs') || 'null'); } catch (e) { REFS = null; } }
    if (!REFS) { const j = await fetch('./fenetres.json').then(x => x.ok ? x.json() : null).catch(() => null); REFS = j?.fenetres || null; }
  } finally { refsBusy = false; }
  loadEau();
  if (REFS && S.view === 'recettes') render();
}
/* fenêtre d'un indicateur pour une recette : la recette si ≥ 3 lots, sinon la levure (fermentation), sinon la recette même avec peu de lots, sinon tous les brassins */
const FERM_IND = ['aa', 'df', 'jours_df'];
function refFor(r, ind) {
  if (!REFS) return null;
  const rk = normN(r.nom), yk = normN(recYeast(r)), rec = REFS.recette?.[rk]?.[ind], lev = REFS.levure?.[yk]?.[ind], glo = REFS.global?.tout?.[ind];
  if (rec && rec.n >= 3) return { w: rec, src: `${rec.n} lots de cette recette` };
  if (FERM_IND.includes(ind) && lev && lev.n >= 2) return { w: lev, src: `levure ${REFS.levure[yk].libelle}, ${lev.n} lots` };
  if (rec) return { w: rec, src: `${rec.n} lot${rec.n > 1 ? 's' : ''} de cette recette` };
  if (lev) return { w: lev, src: `levure ${REFS.levure[yk].libelle}, ${lev.n} lot${lev.n > 1 ? 's' : ''}` };
  return glo ? { w: glo, src: `tous les brassins (${glo.n})` } : null;
}
