/* Production IBC · 01-etat-outils-catalogue.js — État partagé (S), outils de format et de calcul, catalogue des matières */
'use strict';
/* ====================================================================== état */
const S = {
  db: null, dl: null, cat: null, lots: {}, rec: {}, plan: {}, taches: {},
  got: { cat: false, lots: false, rec: false, plan: false },
  view: 'accueil', rsel: null, recOpen: false, rq: '', rnew: null, cur: null, batch: 0, step: 'eau', newLot: null, quick: null, menu: false, imp: null, inst: false, mode: null,
  sel: null, q: '', stat: '', start: null, horizon: 28, edit: null, addBrew: null,
  sort: { k: 'date', d: -1 }, catTab: 'grains', catQ: '', confirm: null, audit: null, planEdit: false, showInactive: false, fermSheet: null,
};
const STATUTS = ['Planifié', 'En brassage', 'En fermentation', 'Conditionné', 'Terminé', 'Annulé'];
const CODES = [['B', 'Brassage'], ['DH', 'Dry-hop'], ['CC', 'Cold crash'], ['F', 'Mise en fût'], ['C', 'Mise en canette'], ['p', 'Pression (fûts)'], ['ca', 'Canettes'], ['K', 'Kettle sour'], ['Fruit', 'Fruit'], ['purge', 'Purge'], ['Fest', 'Festival']];
const PACK = ['F', 'C', 'p', 'ca'];
const planLead = () => window.innerWidth <= 760 ? 3 : 14;   /* début du planning : J-14 sur ordinateur, J-3 sur mobile */
const app = document.getElementById('app');

/* ====================================================================== outils */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => (typeof v === 'number' && isFinite(v)) ? v : null;
const sum = (a, f) => (a || []).reduce((s, x) => s + (num(f(x)) || 0), 0);
const clone = o => JSON.parse(JSON.stringify(o));
const pad = n => String(n).padStart(2, '0');
const isoD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const TODAY = isoD(new Date());
const isIsoD = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addD = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return isoD(d); };
const diffD = (a, b) => Math.round((parseD(a) - parseD(b)) / 864e5);
const monday = s => { const d = parseD(s); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return isoD(d); };
const fmtD = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}` : '—';
const nf = {};
const f = (v, d = 0) => { if (num(v) === null) return '—'; const k = d; nf[k] = nf[k] || new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }); return nf[k].format(v); };
const eur = (v, d = 2) => num(v) === null ? '—' : f(v, d) + ' €';
const pct = (v, d = 0) => num(v) === null ? '—' : f(v * 100, d) + ' %';
const sg = v => num(v) === null ? '—' : v.toFixed(3).replace('.', ',');
const plato = x => -668.962 + 1262.45 * x - 776.43 * x * x + 182.94 * x * x * x;
const statCls = s => ({ 'En brassage': 's-brassage', 'En fermentation': 's-fermentation', 'Conditionné': 's-conditionne', 'Planifié': 's-planifie' }[s] || '');
const docId = s => String(s).trim().replace(/[^A-Za-z0-9_.~:@+-]/g, '_').slice(0, 120) || 'lot';
const getP = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
const setP = (o, p, v) => { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) { const k = ks[i]; if (a[k] == null) a[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; a = a[k]; } a[ks[ks.length - 1]] = v; };
const normN = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/* ====================================================================== catalogue */
const CATS = { grains: 'grains', boil: 'houblons', wp: 'houblons', dh: 'houblons', levures: 'levures', autres: 'autres' };
let catIdx = {};
function indexCat() {
  catIdx = {};
  for (const k of ['grains', 'houblons', 'levures', 'autres']) {
    const m = new Map(); for (const it of (S.cat?.[k] || [])) m.set(normN(it.n), it); catIdx[k] = m;
    const dl = document.getElementById('dl-' + k);
    if (dl) dl.innerHTML = (S.cat?.[k] || []).map(it => `<option value="${esc(it.n)}"></option>`).join('');
  }
}
const catItem = (k, n) => catIdx[k]?.get(normN(n)) || null;
/* équivalent T90, mêmes coefficients que la feuille PROD : T90 1, cryo 1,7, Hyperboost 60, Dynaboost 10, Prysma 7,5, cône 0,8 */
const hopFType = n => { const k = normN(n); return /hyperboost/.test(k) ? 60 : /dynaboost/.test(k) ? 10 : /prysma/.test(k) ? 7.5 : /cryo/.test(k) ? 1.7 : /\bcone\b|cones/.test(k) ? 0.8 : /t ?90|pellet/.test(k) ? 1 : 1; };
const hopF = n => num(catItem('houblons', n)?.f) ?? (n ? hopFType(n) : 0);
const P = () => S.cat?.params || { accise: 4.12, pertes: 100, etiq: 0.15 };
const fmts = () => S.cat?.formats || [];
