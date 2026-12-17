/* Production IBC · 27-lecture-documents.js — lecture des bons de livraison et des factures (PDF, photo, texte).
   1. Le document est découpé en lignes de « cellules » avec leur position (PDF : position de chaque mot ; photo : boîtes de la lecture optique).
   2. On cherche l'en-tête du tableau (Désignation, Qté, Unité, Lot, DDM, Prix, Montant…) et on lit chaque ligne colonne par colonne.
   3. Sans en-tête reconnaissable, on lit ligne par ligne (quantité avec unité, multiplicateur « 40 x 25 kg », prix…).
   4. Aucune ligne n'est perdue : un article inconnu du catalogue est gardé avec la désignation du fournisseur, marqué « à rapprocher ».
      Quand on le relie à un article du catalogue, la correspondance est retenue pour les documents suivants (lignes enregistrées : champ src).
   5. Fournisseur, date, numéro et total HT sont lus d'après leurs libellés ; la somme des lignes est comparée au total du document. */
'use strict';

const DOC_NUM = '\\d{1,3}(?:[ .\\u202f\\u00a0]\\d{3})*(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?';
const docN = s => { if (s == null) return null; let t = String(s).replace(/[\s\u202f\u00a0]/g, '').replace(/[€$]/g, '');
  if (/,/.test(t) && /\./.test(t)) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');   /* 1.250,50 ou 1,250.50 */
  else if (/,/.test(t)) t = (t.match(/,/g).length > 1) ? t.replace(/,/g, '') : t.replace(',', '.');
  else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, '');                                                                  /* 1.250.000 */
  const v = parseFloat(t); return isFinite(v) ? v : null; };
const docNorm = s => stkNorm(s);
const MOIS = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12, jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function docDate(s) {
  const t = String(s || ''); let m = t.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\b/);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3], mo = +m[2], d = +m[1]; if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
  m = docNorm(t).match(/\b(\d{1,2}) (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre) (\d{4})\b/);
  if (m) return `${m[3]}-${String(MOIS[m[2]]).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`;
  m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return '';
}

/* ---------------------------------------------------------------- 1. lignes de cellules positionnées */
/* items : [{x, x2, y, s}] (coordonnées croissantes vers le bas) → lignes [{y, cells:[{x, x2, s}]}], mots proches fusionnés en cellules */
function docRows(items, ytol, gapf) {
  const its = items.filter(i => i.s && i.s.trim()).sort((a, b) => a.y - b.y || a.x - b.x), rows = [];
  for (const it of its) { const r = rows.find(r => Math.abs(r.y - it.y) <= ytol); if (r) r.items.push(it); else rows.push({ y: it.y, items: [it] }); }
  for (const r of rows) {
    r.items.sort((a, b) => a.x - b.x); const cells = [];
    for (const it of r.items) {
      const last = cells[cells.length - 1], ch = Math.max(3, (it.x2 - it.x) / Math.max(1, it.s.length));
      if (last && it.x - last.x2 <= ch * gapf) { last.s += (it.x - last.x2 > ch * 0.25 ? ' ' : '') + it.s.trim(); last.x2 = it.x2; }
      else cells.push({ x: it.x, x2: it.x2, s: it.s.trim() });
    }
    r.cells = cells; r.text = cells.map(c => c.s).join('  ');
  }
  return rows.sort((a, b) => a.y - b.y);
}
/* texte brut (texte relu, ou lecture sans positions) : cellules séparées par 2 espaces ou plus, position = rang du caractère */
function docRowsFromText(text) {
  return String(text || '').split(/\r?\n/).map((ln, i) => { const cells = []; let x = 0; for (const part of ln.split(/(\s{2,}|\t)/)) { if (!/^\s*$/.test(part)) cells.push({ x, x2: x + part.length, s: part.trim() }); x += part.length; } return { y: i, cells, text: cells.map(c => c.s).join('  '), plain: true }; }).filter(r => r.cells.length);
}

/* ---------------------------------------------------------------- 2. en-tête du tableau */
const DOC_COLS = [
  ['x', /(certifi|conforme|signature|visa|observation|remarque)/],
  ['qc', /((qte|quantite|qt|qty)\s*(cdee|cde|commandee|commande|cmd|initiale|ordered)|^(cdee|commande|ordered)$)/],
  ['code', /^(code|ref|reference|sku|item no|art)( |$)|^(article n|n article|code article)$/],
  ['nom', /(designation|libelle|description|produit|article|matiere|denomination|product|item)/],
  ['lot', /(^| )(lot|lots|n lot|no lot|lot n|num lot|numero de lot|batch|n batch|charge|lot no|lot number)( |$)/],
  ['ddm', /(ddm|dluo|dlc|date limite|best before|bbd|peremption|expiry|exp date|a consommer)/],
  ['amt', /(montant|total ht|^total$|mt ht|amount|total net|net ht|valeur|montant ht|line total|prix total|total ligne)/],
  ['q', /(^| )(qte|qt|quantite|qty|quantity|nb|nombre|nbre|poids net|poids|qte livree|qte facturee|livree|facturee|colis|quant)( |$)/],
  ['u', /(^| )(unite|unites|unit|um|ut|u|cond|conditionnement|uv|uom)( |$)/],
  ['pu', /(prix unitaire|prix u|pu ht|^puht$|^punet$|^pu$|^p u$|^p u ht$|unit price|prix net|^prix$|tarif|price|pu net|prix ht)/]
];
function docColKind(s) { const n = docNorm(s); if (!n || n.length > 40) return null; for (const [k, re] of DOC_COLS) if (re.test(n)) return k; return null; }
/* unité écrite dans l'en-tête : « Qté (kg) », « Poids net kg », « Prix €/kg », « Volume en L » */
function docColUnit(s) { const m = String(s || '').match(/(?:\(|\/|\ben\s|\s)(kg|kgs|kilos?|g|t|tonnes?|l|litres?|hl|cl|ml)\)?\s*$/i) || String(s || '').match(/\((kg|g|t|l|hl|cl|ml|tonnes?|litres?)\)/i); return m ? docUnitNorm(m[1]) : ''; }
const DOC_HKW = /(?:\||\s)(?=(?:qt[ée]|quantit|dluo|ddm|dlc|lot\b|n°\s*lot|n°\s*batch|batch|d[ée]signation|libell|prix|montant|unit[ée]|p\.?\s?u\b|total|poids|r[ée]f\b))/i;
function docHeadCells(r) {
  const out = [];
  for (const c of r.cells) {
    const cw = (c.x2 - c.x) / Math.max(1, c.s.length); let start = 0; const parts = []; const t = c.s;
    for (let k = 1; k < t.length; k++) { if (DOC_HKW.test(t.slice(k - 1, k + 12)) && /[|\s]/.test(t[k - 1])) { parts.push([start, k]); start = k; } }
    parts.push([start, t.length]);
    for (const [a, b] of parts) { const s2 = t.slice(a, b).replace(/^[|\s]+|[|\s]+$/g, ''); if (s2) out.push({ x: c.x + a * cw, x2: c.x + b * cw, s: s2 }); }
  }
  return out;
}
const docHasNum = r => r.cells.some(c => /\d/.test(c.s) && !/^(n[°o]|page)/i.test(c.s));
function docHeader(rows) {
  let best = null;
  rows.forEach((r, i) => {
    const kinds = docHeadCells(r).map(c => docColKind(c.s)), set = new Set(kinds.filter(k => k && k !== 'x'));
    const sc = set.size + (set.has('nom') ? 1 : 0) + (set.has('q') || set.has('qc') ? 1 : 0) + (docHasNum(rows[i + 1] || { cells: [] }) ? 1 : 0);
    if (set.size >= 2 && (set.has('nom') || set.has('q') || set.has('qc')) && (!best || sc > best.sc)) best = { i, sc };
  });
  if (!best) return null;
  /* en-tête sur deux lignes (« Réf. Brewpark / Réf. Client », « N° Batch / N° Lot ») : on fusionne les lignes voisines sans chiffres */
  const hr = [best.i]; for (const j of [best.i - 1, best.i + 1]) { const r = rows[j]; if (r && !docHasNum(r) && docHeadCells(r).some(c => docColKind(c.s))) hr.push(j); }
  const cols = [];
  for (const j of hr) for (const c of docHeadCells(rows[j])) { const k = docColKind(c.s); if (!k) continue; const u = docColUnit(c.s); const o = cols.find(x => x.k === k && Math.abs((x.x + x.x2) / 2 - (c.x + c.x2) / 2) < (c.x2 - c.x)); if (o) { o.x = Math.min(o.x, c.x); o.x2 = Math.max(o.x2, c.x2); o.unit = o.unit || u; } else cols.push({ k, x: c.x, x2: c.x2, unit: u }); }
  cols.forEach(c => c.c = (c.x + c.x2) / 2);
  return { i: Math.max(...hr), sc: best.sc, cols };
}
function docAssign(cell, cols) {
  const cc = (cell.x + cell.x2) / 2; let best = null, bd = Infinity;
  for (const col of cols) {
    const inside = cell.x2 >= col.x - 4 && cell.x <= col.x2 + 4 ? 0 : 1;
    const d = inside * 1e6 + Math.min(Math.abs(cc - col.c), Math.abs(cell.x - col.x), Math.abs(cell.x2 - col.x2));
    if (d < bd) { bd = d; best = col; }
  }
  return best;
}

/* ---------------------------------------------------------------- 3. une ligne d'article */
const DOC_SKIP = /(siret|siren|tva intra|n tva|iban|bic|swift|rcs|capital|telephone|tel |fax|www|http|@|page \d|conditions generales|penalites|escompte|reglement|echeance|code ape|naf|banque)/;
const DOC_END = /^(a reporter|report|reporte|vat|tax|shipping|remise|acompte|escompte|discount|total|sous total|net a payer|montant ht|total ht|total ttc|base ht|tva|port|frais de port|reste a payer|net commercial|total general|amount due|subtotal)/;
const DOC_UNIT = '(tonnes?(?:\\(s\\))?|kg|kgs|g|gr|l|cl|hl|sacs?|sac|ct|cartons?|colis|pal|palettes?|paquets?|sachets?|pcs?|pieces?|u|un|unites?|unit[ée]s?|fûts?|futs?|bidons?|boites?|rouleaux?)';
const DOC_UNIT_NC = DOC_UNIT.replace('(', '(?:');
function docUnitNorm(u) { const t = docNorm(String(u || '').replace(/\(s\)/gi, 's')).replace(/s$/, '').trim();
  if (/^(kg|kgs|kilo|kilogramme)$/.test(t)) return 'kg'; if (/^(g|gr|gramme)$/.test(t)) return 'g'; if (/^(t|tonne|tonnes|tn)$/.test(t)) return 't';
  if (/^(l|litre|lt)$/.test(t)) return 'l'; if (/^(hl|hectolitre)$/.test(t)) return 'hl'; if (/^cl$/.test(t)) return 'cl'; if (/^ml$/.test(t)) return 'ml';
  if (/^sac/.test(t)) return 'sac'; if (/^(ct|carton)/.test(t)) return 'carton'; if (/^colis/.test(t)) return 'colis'; if (/^(pal)/.test(t)) return 'palette'; if (/^(paquet|sachet)/.test(t)) return 'paquet'; if (/^(fut|fût)/.test(t)) return 'fût'; if (/^bidon/.test(t)) return 'bidon';
  if (/^(pc|pce|piece|u|un|unite|unit|boite|rouleau|bouteille|bt)$/.test(t)) return 'u'; return t; }
const DOC_LOT = /(?:lot|n[°o]\s*de\s*lot|batch|charge|lot\s*n[°o]?)\s*(?:n[°o]|no|nr)?\s*[:#.]?\s*([A-Z0-9][A-Z0-9\-\/_.]{2,})/i;
const DOC_DDM = /(?:ddm|dluo|dlc|[àa] consommer(?: de pr[ée]f[ée]rence)?(?: avant)?(?: le)?|best before|bbd|exp(?:iry)?\.?(?: date)?|p[ée]remption)\s*[:.]?\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{1,2}[\/.\-]\d{4}|\d{4}-\d{2}(?:-\d{2})?)/i;
/* quantité + unité dans un texte : « 40 x 25 kg » = 1000 kg ; « 1 000,0 KG » ; « 2 sacs de 25 kg » */
function docQty(t) {
  const s = String(t || '');
  let m = s.match(new RegExp(`(${DOC_NUM})\\s*(?:${DOC_UNIT_NC})?\\s*[x×*]\\s*(${DOC_NUM})\\s*(kg|g|l|cl)\\b`, 'i')); if (m) { const a = docN(m[1]), b = docN(m[2]); if (a && b) return { q: a * b, u: docUnitNorm(m[3]), how: 'mult' }; }
  m = s.match(new RegExp(`(${DOC_NUM})\\s*${DOC_UNIT}\\s*(?:de|of|à)\\s*(${DOC_NUM})\\s*(kg|g|l)\\b`, 'i')); if (m) { const a = docN(m[1]), b = docN(m[3]); if (a && b) return { q: a * b, u: docUnitNorm(m[4]), how: 'mult' }; }
  m = s.match(new RegExp(`(?:^|[^A-Za-z0-9])(${DOC_NUM})\\s*${DOC_UNIT}\\b`, 'i')); if (m) return { q: docN(m[1]), u: docUnitNorm(m[2]), how: 'unit' };
  return null;
}
/* taille d'emballage dans la désignation : « SAC 25KG », « 5 kg », « 1 kg/sachet » */
function docPack(name) { const m = String(name || '').match(/(\d+(?:[.,]\d+)?)\s*(kg|g)\b/i); if (!m) return null; const v = docN(m[1]); return m[2].toLowerCase() === 'g' ? v / 1000 : v; }
const docPrices = s => [...String(s || '').replace(/\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4}/g, ' ').matchAll(new RegExp(`(${DOC_NUM})\\s*(?:€|eur\\b)?`, 'gi'))].filter(m => /[.,]\d{2,4}$/.test(m[1].trim()) || /€|eur/i.test(m[0])).map(m => docN(m[1])).filter(v => v !== null);
function docCleanName(s) {
  return String(s || '').replace(DOC_LOT, ' ').replace(DOC_DDM, ' ').replace(/\b(?:ddm|dluo|lot)\b\s*[:.]?/gi, ' ')
    .replace(new RegExp(`(${DOC_NUM})\\s*(?:${DOC_UNIT_NC})?\\s*[x×*]\\s*(${DOC_NUM})\\s*(kg|g|l)\\b`, 'gi'), ' ')
    .replace(/\s{2,}/g, ' ').replace(/^[\s\-–·:;,.|]+|[\s\-–·:;,.|]+$/g, '').trim();
}

/* ---------------------------------------------------------------- 4. correspondances retenues + rapprochement du catalogue */
function docAliases() {
  const a = {}; for (const d of stkDocs()) for (const l of d.lignes || []) if (l.src && l.n && docNorm(l.src) !== docNorm(l.n)) a[docNorm(l.src)] = l.n;
  return a;
}
/* tolérance de lecture : même mot à une lettre près (« Mosiac », « Ctira »), ou début commun d'au moins 4 lettres */
function docLev1(a, b) { if (a.length === b.length) { const d = [...a].map((c, i) => c === b[i] ? -1 : i).filter(i => i >= 0); if (d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]) return true; }   /* deux lettres inversées */
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; }
const docOcr = t => /\d/.test(t) ? t.replace(/o/g, '0').replace(/[il](?=\d)|(?<=\d)[il]/g, '1') : t;   /* « T9O » lu pour « T90 » */
const docTokOk = (t, toks) => toks.has(t) || [...toks].some(x => (x.length >= 4 && t.length >= 4 && Math.max(x.length, t.length) <= Math.min(x.length, t.length) * 1.6 && (x.startsWith(t) || t.startsWith(x))) || (x.length >= 5 && t.length >= 5 && docLev1(x, t)));
const DOC_GEN = new Set(['malt', 'malts', 'malz', 'crisp', 'best', 'weyermann', 'dingemans', 'brewpark', 'castle', 'chateau', 'lallemand', 'fermentis', 'whitelabs', 'labs', 'white', 'yakima', 'chief', 'barth', 'haas', 'pellets', 'pellet', 'cones', 'recolte', 'sachet', 'sacs']);
/* le document et le catalogue ont chacun un mot distinctif que l'autre n'a pas → articles différents */
function docConflit(toks, ct) {
  const dist = t => t.length >= 5 && /^[a-z]+$/.test(t) && !DOC_GEN.has(t);
  const a = [...toks].filter(dist), b = ct.filter(dist);
  return a.some(t => !b.some(x => docTokOk(x, new Set([t])))) && b.some(x => !a.some(t => docTokOk(t, new Set([x]))));
}
const ROM = { i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6' };
const docNums = s => new Set(docNorm(String(s || '').replace(/\d+(?:[.,]\d+)?\s*(kg|g|l|cl)\b/gi, ' ')).split(' ').map(t => ROM[t] || t).filter(t => /^\d+$/.test(t)));
function docNumsOk(name, catName) { const a = docNums(name), b = docNums(catName); if (!b.size) return true; for (const x of b) if (!a.has(x)) return false; return true; }
function docMatch(name, aliases) {
  const k = docNorm(name); if (!k) return null;
  if (aliases[k]) { const n = aliases[k]; for (const cat of ['grains', 'houblons', 'levures', 'autres']) if ((S.cat?.[cat] || []).some(c => c.n === n)) return { n, cat, how: 'mémoire' }; return { n, cat: null, how: 'mémoire' }; }
  const m = stkMatch(name); if (m && docNumsOk(name, m.n)) return { ...m, how: 'catalogue' };
  /* tolérant : mots de 3 lettres ou plus du catalogue présents dans la désignation (ordre et ponctuation libres), marque comprise */
  const toks = new Set(k.split(' ').filter(t => t.length >= 3).map(docOcr)); let best = null;
  for (const cat of ['grains', 'houblons', 'levures', 'autres']) for (const c of S.cat?.[cat] || []) {
    const ct = docNorm(c.n).split(' ').filter(t => t.length >= 3 && !/^(best|crisp|weyermann|dingemans|malterie|lallemand|fermentis|white|labs|barth|haas|yakima|chief)$/.test(t) || docNorm(c.n).split(' ').length <= 2);
    if (!ct.length) continue; const okT = ct.filter(t => docTokOk(docOcr(t), toks)), hit = okT.length, sc = hit / ct.length, mot = okT.some(t => /[a-z]{4}/.test(t));
    if (hit >= 1 && mot && (sc >= 0.5 || (ct.length >= 3 && hit >= 2)) && docNumsOk(name, c.n) && !docConflit(toks, ct) && (!best || sc > best.sc || (sc === best.sc && ct.length > best.len))) best = { n: c.n, cat, sc, len: ct.length };
  }
  return best ? { n: best.n, cat: best.cat, how: 'approché' } : null;
}

/* sacs / colis d'un article au kilo : quantité × taille d'emballage (la désignation a pu se compléter sur la ligne suivante) */
function docRepack(l) {
  if (l.q0 == null || l.qHow === 'mult' || !['sac', 'colis', 'carton', 'u', ''].includes(l.u0) || (STK_UNIT[l.cls] || '') !== 'kg') return;
  const pk = docPack(l.src); if (pk) { l.q = Math.round(l.q0 * pk * 1000) / 1000; l.u = 'kg'; if (/unité du document/.test(l.warn || '')) delete l.warn; }
}

/* ---------------------------------------------------------------- 5. en-tête du document */
const OWN = /(independent beer|ind[eé]pendent beer|independent house|\bibc\b|ih-beer|gevrey|cheminots)/i;
function docHead(rows, kind, hi) {
  const lines = rows.map(r => r.text), all = lines.join('\n'), avant = hi != null ? lines.slice(0, hi + 1) : lines, top = avant.slice(0, 30);
  const out = { fourn: '', d: '', ref: '', totalHT: null };
  /* fournisseur : déjà connu > forme juridique / métier > première ligne en lettres, hors destinataire (nous) */
  const known = [...new Set(stkDocs().map(d => d.fourn).filter(Boolean))];
  const kn = known.find(f => top.some(l => docNorm(l).includes(docNorm(f)))); if (kn) out.fourn = kn;
  if (!out.fourn) {   /* site web ou e-mail du fournisseur (pied de page), « Réf. Brewpark », forme juridique « s.a.s. » */
    const web = all.match(/(?:www\.|@)([a-z0-9-]{3,})\.(?:com|fr|eu|de|be|co\.uk|net|org)/i), refx = all.match(/\br[ée]f\.?\s+([A-Z][A-Za-zÀ-ÿ-]{3,})\b/), sas = all.match(/\b([A-Z][A-Za-zÀ-ÿ&' -]{2,40}?)\s+(s\.?\s?a\.?\s?s\.?|s\.?\s?a\.?\s?r\.?\s?l\.?|gmbh|ltd|b\.?v\.?)(?:\s|$)/i);
    const cand0 = [sas && !OWN.test(sas[1]) && sas[0].trim(), web && !OWN.test(web[1]) && web[1], refx && !/^(client|commande|fournisseur|article|produit)$/i.test(refx[1]) && !OWN.test(refx[1]) && refx[1]].find(Boolean);
    if (cand0) out.fourn = cand0 === (sas && sas[0].trim()) ? cand0 : cand0.charAt(0).toUpperCase() + cand0.slice(1);
  }
  if (!out.fourn) {
    const block = new Set(); top.forEach((l, i) => { if (/(livr[ée] [àa]|adresse de livraison|destinataire|client|factur[ée] [àa]|ship to|bill to|deliver to)/i.test(l)) for (let j = i; j <= i + 4; j++) block.add(j); });
    const cand = top.map((l, i) => [l, i]).filter(([l, i]) => !block.has(i) && !OWN.test(l) && /[A-Za-zÀ-ÿ]{3}/.test(l) && !DOC_SKIP.test(docNorm(l)) && !/^(bon|facture|invoice|date|page|delivery|livraison|n[°o]|commande|devis|r[ée]f)/i.test(l.trim()) && !docColKind(l.split('  ')[0]));
    const legal = cand.find(([l]) => /\b(sas|sarl|sa|eurl|sasu|gmbh|bv|b\.v\.|ltd|inc|llc|nv|srl|spa|ag|kg)\b|malt|brau|hop|houblon|levure|yeast|brew|brass/i.test(l));
    { const okNom = x => /[A-Za-zÀ-ÿ]*[aeiouyàâéèêëîïôûü][A-Za-zÀ-ÿ]*/i.test(x) && x.split(/\s+/).some(w => w.length >= 5 && /^[A-Za-zÀ-ÿ'&-]+$/.test(w)) && (x.replace(/[^A-Za-zÀ-ÿ]/g, '').length / x.length) > 0.7;
      out.fourn = (legal || cand.find(([l]) => okNom(l.split('  ')[0])) || [''])[0].split('  ').map(x => x.replace(/^[^A-Za-zÀ-ÿ0-9]+|[^A-Za-zÀ-ÿ0-9.)]+$/g, '').trim()).find(x => okNom(x))?.slice(0, 60) || ''; }
  }
  /* date : libellée d'abord (date du document / de livraison / de facture), jamais une échéance, une commande ou une DDM */
  for (const l of avant) { if (/(ech[ée]ance|commande|ddm|dluo|dlc|due date|order date|exp)/i.test(l)) continue; if (/(\bdate\b|livr[ée]e? le\b|\bdu\b|\ble\b|invoice date|delivery date)/i.test(l)) { const d = docDate(l); if (d && d <= addD(TODAY, 30)) { out.d = d; break; } } }
  if (!out.d) for (const l of top) { if (/(ech[ée]ance|commande|ddm|dluo|dlc)/i.test(l)) continue; const d = docDate(l); if (d && d <= addD(TODAY, 30)) { out.d = d; break; } }
  /* numéro : après « BL / bon de livraison / facture / invoice / N° », doit contenir un chiffre */
  const rr = /(?:bon de livraison|bordereau de livraison|bordereau|delivery note|facture|invoice|\bbl\b|n[°o]\s*(?:de\s*)?(?:bl|document|facture|pi[eè]ce)|num[ée]ro(?: de)? (?:bl|facture|document))\s*(?:n[°o]|no|nr|number|#)?\s*[:.]?\s*([A-Z]{0,4}[\-\/]?[0-9][A-Z0-9\-\/_.]{1,})/i;
  for (const l of lines) { const m = l.match(rr); if (m) { out.ref = m[1].replace(/[.,;:]+$/, ''); break; } }
  /* total HT lu sur le document (contrôle de complétude) */
  for (const l of lines) { const n = docNorm(l); if (/(total ht|montant ht|total hors taxe|net ht|total net ht|subtotal|sous total ht|base ht)/.test(n) && !/ttc/.test(n)) { const ps = docPrices(l); if (ps.length) { out.totalHT = ps[ps.length - 1]; } } }
  return out;
}

/* ---------------------------------------------------------------- 6. lecture complète */
function docParse(rows, kind) {
  const aliases = docAliases(), H = docHeader(rows), head = docHead(rows, kind, H ? H.i : null), lignes = [], rest = [], ignores = [];
  const pushLine = (o) => {
    const name = docCleanName(o.name); if (!/[A-Za-zÀ-ÿ]{2}/.test(name)) return false;
    const m = docMatch(name, aliases);
    /* palettes, consignes, transport : pas de la matière, on les écarte (signalé dans le message) */
    if (!m && /\b(palettes?|pal\b|europe\s*$|consignes?|emballages?|transport|frais de port|port\b)/i.test(name)) { ignores.push(name); return true; }
    let q = o.q, u = o.u || '', warn = '';
    const cls = stkClassOf(m ? m.n : name, m ? m.cat : null), base = STK_UNIT[cls] || '';
    /* conversions d'unités : tonne → kg, g → kg, hL / cL / mL → L */
    const CV = { t: ['kg', 1000], g: ['kg', 0.001], hl: ['l', 100], cl: ['l', 0.01], ml: ['l', 0.001] };
    if (q != null && u === 't' && q >= 50) { q = q / 1000; warn = 'quantité en tonnes douteuse (virgule perdue ?), vérifie'; }
    if (q != null && CV[u] && (!base || base === CV[u][0])) { q = q * CV[u][1]; u = CV[u][0]; }
    /* sacs, colis, cartons d'un article au kilo ou au litre : quantité × taille d'emballage lue dans la désignation (« (25KG) ») */
    if (q != null && ['sac', 'colis', 'carton', 'u', 'paquet', 'bidon', 'fût', ''].includes(u) && (base === 'kg' || base === 'l') && o.qHow !== 'mult') {
      const pk = docPack(name); if (pk) { q = q * pk; u = base; } else if (u) warn = `unité du document : ${u} (taille d’emballage inconnue, vérifie la quantité)`;
    }
    let pu = o.pu ?? null;
    /* contrôle croisé quantité × prix = montant : rattrape une virgule perdue à la lecture (« 2,5 » lu « 25 ») */
    if (pu && o.amt != null && o.qRaw) { const qr = o.amt / pu, k = q / o.qRaw; if (Math.abs(o.qRaw * pu - o.amt) > Math.max(0.05, o.amt * 0.01) && qr > 0 && Math.abs(qr * 1000 - Math.round(qr * 1000)) < 0.05) { warn = `quantité corrigée d’après le montant (${f(o.qRaw, 3)} lu)`; q = Math.round(qr * k * 1000) / 1000; } }
    if (pu == null && o.amt != null && q) pu = Math.round(o.amt / (o.qRaw ?? q) * 10000) / 10000;
    lignes.push({ q0: o.q, u0: o.u || '', qHow: o.qHow || '', n: m ? m.n : name, src: name, ok: !!m, how: m ? m.how : 'nouveau', cls, q: q != null ? Math.round(q * 1000) / 1000 : null,
      u: u || base, lot: o.lot || '', ddm: o.ddm || '', pu, amt: o.amt ?? null, ...(warn ? { warn } : {}) });
    return true;
  };
  if (H) {
    const has = k => H.cols.some(c => c.k === k), colQ = H.cols.find(c => c.k === 'q');
    const RX_DATE = /^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}$|^\d{1,2}[\/.-]\d{4}$/, RX_NUM = /^\d{1,3}(?:[ .\u202f]\d{3})*(?:[.,]\d+)?$|^\d+(?:[.,]\d+)?$/;
    const RX_UNIT = /^(tonnes?|t|kgs?|kilos?|g|gr|l|litres?|hl|cl|ml|sacs?|cartons?|colis|f[uû]ts?|bidons?|pi[eè]ces?|pces?|pcs?|u|un|unit[eé]s?|bo[iî]tes?|rouleaux?|paquets?|sachets?|palettes?)$/i;
    const typer = r => {
      const out = [];
      for (const c of r.cells) {
        const ws = c.s.split(/\s+/).filter(Boolean), cw = (c.x2 - c.x) / Math.max(1, c.s.length); let pos = c.x;
        const cellCol = docAssign({ x: c.x, x2: c.x + Math.min(c.x2 - c.x, (ws[0] || '').length * cw) }, H.cols)?.k || null;   /* les mots d'une même cellule restent dans la colonne où la cellule commence */
        for (const w of ws) { const t = { s: w, x: pos, x2: pos + w.length * cw }; pos += (w.length + 1) * cw;
          const clean = w.replace(/^[^A-Za-zÀ-ÿ0-9(]+|[^A-Za-zÀ-ÿ0-9)%]+$/g, ''); if (!clean) continue; t.s = clean;
          const col = docAssign(t, H.cols); t.col = col ? col.k : null;
          const uw = clean.replace(/\(s\).*$/i, 's').replace(/[^A-Za-zÀ-ÿ]+$/, '');
          t.type = RX_DATE.test(clean) ? 'date' : RX_UNIT.test(uw) && !/^\d/.test(clean) && (uw.length > 1 || t.col === 'u' || t.col === 'q') ? 'unit' : RX_NUM.test(clean) ? 'num' : /^\(?\d+([.,]\d+)?\s*(kg|g|l|cl|ml)\)?$/i.test(clean) ? 'mot' : /\d/.test(clean) && clean.length >= 4 ? 'lot' : /[A-Za-zÀ-ÿ]/.test(clean) ? 'mot' : 'autre';
          if (t.type === 'unit') t.s = uw;
          if ((t.type === 'mot' || t.type === 'unit') && cellCol) t.col = cellCol;
          out.push(t); }
      }
      return out;
    };
    let cur = null, pend = '', fin = false, pendLD = null;
    for (let i = H.i + 1; i < rows.length; i++) {
      const r = rows[i], n0 = docNorm(r.text);
      const again = docHeader([r]); if (again && again.cols.length >= 3) { H.cols = again.cols; cur = null; fin = false; continue; }   /* en-tête répété sur une nouvelle page */
      if (fin) { rest.push(r.text); continue; }
      if (DOC_END.test(n0) || /(^| )(a ?repor|report|poids total|net a payer|total general|date et signature|signature du|bon pour accord)/.test(n0)) { cur = null; pend = ''; fin = true; continue; }
      if (DOC_SKIP.test(n0)) continue;
      const T = typer(r); if (!T.length) continue;
      const nums = T.filter(t => t.type === 'num'), uCols = has('u') || has('q') || has('qc'), unitT = T.find(t => t.type === 'unit' && (t.col === 'u' || t.col === 'q' || t.col === 'qc' || (!uCols && T.indexOf(t) > T.findIndex(x => x.type === 'num'))));
      /* quantité livrée : le nombre juste avant l'unité ; sinon celui de la colonne Qté (jamais « Qté commandée » si « Qté livrée » existe) */
      let qT = null;
      if (unitT) qT = [...nums].reverse().find(t => t.x < unitT.x && t.col !== 'pu' && t.col !== 'amt' && t.col !== 'lot');
      if (!qT) qT = nums.find(t => t.col === 'q') || (!has('q') ? [...nums].reverse().find(t => t.col === 'qc') : null) || null;
      if (!qT && !has('q') && !has('qc')) qT = nums.find(t => t.col !== 'pu' && t.col !== 'amt' && t.col !== 'lot');
      const prices = T.filter(t => (t.type === 'num' || t.type === 'lot') && (t.col === 'pu' || t.col === 'amt') && t !== qT).map(t => docN(t.s)).filter(v => v != null);
      let pu = null, amt = null; if (prices.length >= 2) { pu = prices[0]; amt = prices[prices.length - 1]; } else if (prices.length === 1) { const pt = T.find(t => t.col === 'pu' || t.col === 'amt'); if (pt?.col === 'pu') pu = prices[0]; else amt = prices[0]; }
      const dates = T.filter(t => t.type === 'date'), ddm = (dates.find(t => t.col === 'ddm') || (has('ddm') ? dates[0] : null))?.s || ((r.text.match(DOC_DDM) || [])[1] || '');
      const lots = T.filter(t => t.col === 'lot' && t.type !== 'date' && t !== qT && t.type !== 'unit' && (t.type !== 'mot' || /\d/.test(t.s)) || (t.type === 'lot' && t.col !== 'pu' && t.col !== 'amt' && t.col !== 'code' && t.col !== 'q' && t.col !== 'qc' && t.col !== 'ddm'));
      const lot = lots.map(t => t.s).join(' ') || ((r.text.match(DOC_LOT) || [])[1] || '');
      /* désignation : les mots restants, sans le code article de la 1re colonne */
      const used = new Set([qT, unitT, ...lots, ...dates, ...nums.filter(t => t.col !== 'nom' && t.col !== 'x')]);
      const code1 = T.find(t => t.type !== 'autre'); const nameT = T.filter(t => !used.has(t) && !(t === code1 && t.col === 'code' && T.some(x => x !== t && x.col === 'nom')) && t.col !== 'u' && t.col !== 'pu' && t.col !== 'amt' && !(t.type === 'unit' && t.col !== 'nom'));
      let nm = nameT.map(t => t.s).join(' ').replace(/\s+/g, ' ').trim();
      nm = nm.replace(/^(?:[A-Za-zÀ-ÿ]{1,2}\s+)+(?=[A-Za-zÀ-ÿ]{3})/, '').replace(/(?:\s+(?!(?:kg|g|l|cl|ml|t)$)(?![Kk][Gg]\b)[A-Za-zÀ-ÿ]{1,2})+$/, '').trim();   /* bruits de lecture d'une ou deux lettres en bordure */
      const startsItem = T.some(t => t.col === 'code' && t.type !== 'num');
      if (!qT && !(pu != null && amt != null)) {
        /* ligne sans quantité : « Lot … DDM … » de l'article précédent, début de la désignation suivante, ou suite de la précédente */
        if ((lot || ddm) && !/[A-Za-zÀ-ÿ]{4}/.test(nm)) { if (cur && ((lot && !cur.lot) || (ddm && !cur.ddm))) { if (lot && !cur.lot) cur.lot = lot; if (ddm && !cur.ddm) cur.ddm = ddm; } else pendLD = { lot, ddm }; continue; }
        if (nm && /[A-Za-zÀ-ÿ]{3}/.test(nm)) {
          const nxt = rows[i + 1]; const nxtQ = nxt && typer(nxt).some(t => t.type === 'num' && (t.col === 'q' || t.col === 'qc'));
          if (/\b(palettes?|europe)\b/i.test(nm) && !docMatch(nm, aliases)) { ignores.push(nm); continue; }
          if ((startsItem || !cur) && nxtQ) { pend = (pend + ' ' + nm).trim(); continue; }
          const prev = lignes[lignes.length - 1];
          if (cur && prev) { prev.src = (prev.src + ' ' + docCleanName(nm)).trim(); const mm = docMatch(prev.src, aliases); if (mm) { prev.n = mm.n; prev.ok = true; prev.how = mm.how; prev.cls = stkClassOf(mm.n, mm.cat); } else if (!prev.ok) prev.n = prev.src; docRepack(prev); if (lot && !prev.lot) prev.lot = lot; if (ddm && !prev.ddm) prev.ddm = ddm; continue; }
        }
        rest.push(r.text); continue;
      }
      const name = (pend + ' ' + nm).trim(); pend = '';
      if (!/[A-Za-zÀ-ÿ]{3}/.test(name)) { rest.push(r.text); continue; }   /* quantité sans désignation lisible : bruit de lecture */
      const unite = unitT ? docUnitNorm(unitT.s) : (colQ?.unit || H.cols.find(c => c.k === 'pu' && c.unit)?.unit || '');
      const qv = qT ? docN(qT.s) : null;
      const ok = pushLine({ name: name || r.text, q: qv, qRaw: qv, u: unite, qHow: 'col', pu, amt, lot: lot || pendLD?.lot || '', ddm: ddm || pendLD?.ddm || '' }); pendLD = null;
      cur = ok && lignes.length ? lignes[lignes.length - 1] : null;
      if (!ok) rest.push(r.text);
    }
  }
  if (!lignes.length) {
    /* pas de tableau reconnaissable : ligne par ligne */
    rows.forEach((r, i) => {
      const txt = r.text.replace(/\s{2,}/g, '  '), n0 = docNorm(txt); if (DOC_SKIP.test(n0) || DOC_END.test(n0) || OWN.test(txt)) { rest.push(txt); return; }
      const nxt = rows[i + 1]?.text || '', win = txt + ' ' + (/^(lot|ddm|dluo|batch|dlc)/i.test(nxt.trim()) ? nxt : '');
      const qo = docQty(txt), ps = docPrices(txt), mt = docMatch(docCleanName(txt.replace(new RegExp(`(${DOC_NUM})\\s*${DOC_UNIT}\\b`, 'gi'), ' ')), aliases);
      const looks = (qo && /[A-Za-zÀ-ÿ]{3}/.test(txt)) || mt || (ps.length >= 1 && /[A-Za-zÀ-ÿ]{4}/.test(txt)) || (/[A-Za-zÀ-ÿ]{4}/.test(txt) && /(^|\s)\d{1,5}([.,]\d+)?(\s|$)/.test(txt.replace(/\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4}/g, '')));
      const entete = /^(bon|bordereau|bl\b|facture|invoice|delivery|date|page|tel|t[ée]l|fax|n[°o]|commande|client|livr|adresse|merci|total)/i.test(txt.trim());
      if (!looks || entete || docHeader([r])) { rest.push(txt); return; }
      let name = txt.replace(new RegExp(`(${DOC_NUM})\\s*(?:${DOC_UNIT_NC})?\\s*[x×*]\\s*(${DOC_NUM})\\s*(kg|g|l|cl)\\b`, 'gi'), ' ').replace(new RegExp(`(?:^|\\s)(${DOC_NUM})\\s*${DOC_UNIT}\\b`, 'gi'), ' ').replace(/(\d+[.,]\d{2,4})\s*(€|eur)?/gi, ' ').replace(DOC_LOT, ' ').replace(DOC_DDM, ' ').replace(/^\s*[A-Z]{0,3}\d{3,}\s+/, ' ');
      let q = qo ? qo.q : null, u = qo ? qo.u : '';
      if (q == null) { const ints = [...txt.replace(DOC_LOT, ' ').matchAll(/(?:^|\s)(\d{1,5}(?:[.,]\d+)?)(?=\s|$)/g)].map(x => docN(x[1])).filter(v => v !== null); if (ints.length) q = ints[0]; }
      let pu = null, amt = null; if (ps.length >= 2 && q) { const tot = ps[ps.length - 1]; const c = ps.slice(0, -1).reverse().find(v => Math.abs(v * q - tot) / tot < 0.03); if (c != null) { pu = c; amt = tot; } else { pu = ps[ps.length - 2]; amt = tot; } } else if (ps.length === 1 && kind === 'facture') pu = ps[0];
      pushLine({ name, q, qRaw: q, u, qHow: qo ? qo.how : '', pu, amt, lot: (win.match(DOC_LOT) || [])[1] || '', ddm: (win.match(DOC_DDM) || [])[1] || '' });
    });
  }
  /* DDM au format lisible mm/aaaa ou jj/mm/aaaa tel quel */
  for (const l of lignes) l.ddm = String(l.ddm || '').trim();
  const somme = lignes.reduce((s, l) => s + (l.amt != null ? l.amt : (l.pu != null && l.q != null ? l.pu * l.q : 0)), 0);
  return { ...head, lignes, rest, ignores, header: !!H, somme: Math.round(somme * 100) / 100 };
}

/* ---------------------------------------------------------------- 7. lecture des fichiers */
async function docFromPdf(file) {
  const base = new URL('vendor/pdfjs/', document.baseURI).href, V = '6.5.438';
  const lib = await import(base + 'pdf.min.mjs?v=' + V); lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs?v=' + V;
  const pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise; /* sans exécution de code venant du PDF (CVE-2024-4367) */
  let rows = [], off = 0;
  for (let p = 1; p <= Math.min(pdf.numPages, 10); p++) {
    const pg = await pdf.getPage(p), vp = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent();
    const items = tc.items.filter(it => it.str && it.str.trim()).map(it => ({ x: it.transform[4], x2: it.transform[4] + (it.width || it.str.length * 5), y: off + (vp.height - it.transform[5]), s: it.str }));
    if (items.map(i => i.s).join('').replace(/\s/g, '').length < 40) {
      stkSay(`Page ${p} : PDF scanné, lecture optique…`); const v2 = pg.getViewport({ scale: 2.2 }), cv = document.createElement('canvas'); cv.width = v2.width; cv.height = v2.height;
      await pg.render({ canvasContext: cv.getContext('2d'), viewport: v2 }).promise; const o = await docFromImage(cv); rows = rows.concat(o.map(r => ({ ...r, y: r.y + off * 3 })));
    } else rows = rows.concat(docRows(items, 3.5, 1.3));
    off += vp.height + 50;
  }
  return rows;
}
/* ---------------------------------------------------------------- 8. photo : retraitement OpenCV puis lecture Tesseract (paramètres Leptonica) */
/* OpenCV.js 4.12 tourne dans un worker (vendor/opencv/pretraitement.js) : feuille redressée, ombres aplanies, inclinaison corrigée,
   petits caractères agrandis, noir et blanc adaptatif. Sans OpenCV (chargement impossible), on garde la lecture d'avant. */
const DOC_CV = { w: null, n: 0, wait: {} };
function docCvWorker() {
  if (DOC_CV.w) return DOC_CV.w;
  const w = new Worker(new URL('vendor/opencv/pretraitement.js?v=' + (window.__VERSION__ || '1'), document.baseURI));
  w.onmessage = e => { const p = DOC_CV.wait[e.data.id]; if (!p) return; delete DOC_CV.wait[e.data.id]; if (e.data.type === 'ok') p.ok(e.data); else p.ko(new Error(e.data.msg)); };
  w.onerror = () => { for (const k in DOC_CV.wait) DOC_CV.wait[k].ko(new Error('OpenCV indisponible')); DOC_CV.wait = {}; DOC_CV.w = null; };
  return (DOC_CV.w = w);
}
function docPretraiter(cnv) {
  const img = cnv.getContext('2d').getImageData(0, 0, cnv.width, cnv.height), id = ++DOC_CV.n;
  return Promise.race([
    new Promise((ok, ko) => { DOC_CV.wait[id] = { ok, ko }; docCvWorker().postMessage({ id, img }, [img.data.buffer]); }),
    new Promise((_, ko) => setTimeout(() => { delete DOC_CV.wait[id]; ko(new Error('retraitement trop long')); }, 90000))]);
}
const docCanvas = d => { const c = document.createElement('canvas'); c.width = d.width; c.height = d.height; c.getContext('2d').putImageData(d, 0, 0); return c; };
/* mots lus → lignes de cellules (avec la pente médiane des lignes, pour une photo restée un peu de travers) */
function docRowsOcr(data) {
  const words = data.words || (data.lines || []).flatMap(l => l.words || []);
  if (!words.length) return docRowsFromText(data.text || '');
  const segs = (data.lines || []).filter(l => l.words?.length && l.baseline).map(l => {
    const b = l.baseline, sl = b.x1 - b.x0 > 20 ? (b.y1 - b.y0) / (b.x1 - b.x0) : 0, ws = l.words.filter(w => (w.confidence ?? 100) > 10);
    return { x0: l.bbox.x0, x1: l.bbox.x1, yAt: x => b.y0 + (x - b.x0) * sl, h: Math.max(8, l.bbox.y1 - l.bbox.y0), ws };
  }).filter(g => g.ws.length);
  if (segs.length) {
    /* morceaux de ligne lus par Tesseract (souvent un par colonne) recollés de gauche à droite en suivant la pente de chacun :
       une page bombée ou pliée garde ainsi ses lignes de tableau entières */
    segs.sort((a, b) => a.x0 - b.x0); const rows = [];
    for (const g of segs) {
      let best = null, bd = Infinity;
      for (const r of rows) { const last = r[r.length - 1]; if (last.x1 > g.x0 + 10) continue; const d = Math.abs(last.yAt(g.x0) - g.yAt(g.x0)); if (d < Math.min(last.h, g.h) * 0.6 && d < bd) { bd = d; best = r; } }
      if (best) best.push(g); else rows.push([g]);
    }
    /* chaque ligne reconstituée → cellules ; ordonnée selon sa hauteur au milieu de la page */
    const mid = (Math.min(...segs.map(g => g.x0)) + Math.max(...segs.map(g => g.x1))) / 2;
    return rows.map(r => {
      const its = r.flatMap(g => g.ws.map(w => ({ x: w.bbox.x0, x2: w.bbox.x1, y: 0, s: w.text })));
      const ref = r.reduce((a, g) => Math.abs((g.x0 + g.x1) / 2 - mid) < Math.abs((a.x0 + a.x1) / 2 - mid) ? g : a);
      const cells = docRows(its, 1e6, 1.5)[0]?.cells || [];
      return { y: ref.yAt(mid), cells, text: cells.map(c => c.s).join('  ') };
    }).filter(r => r.cells.length).sort((a, b) => a.y - b.y);
  }
  const sl = (data.lines || []).map(l => l.baseline).filter(b => b && b.x1 - b.x0 > 150).map(b => (b.y1 - b.y0) / (b.x1 - b.x0)).sort((a, b) => a - b);
  const slope = sl.length ? sl[sl.length >> 1] : 0, h = words.reduce((s, w) => s + (w.bbox.y1 - w.bbox.y0), 0) / words.length;
  return docRows(words.filter(w => (w.confidence ?? 100) > 10).map(w => { const xc = (w.bbox.x0 + w.bbox.x1) / 2; return { x: w.bbox.x0, x2: w.bbox.x1, y: (w.bbox.y0 + w.bbox.y1) / 2 - xc * slope, s: w.text }; }), h * 0.75, 1.5);
}
/* note d'une lecture : somme des confiances des mots sûrs (récompense à la fois la quantité et la netteté) */
const docScore = data => (data.words || []).reduce((s, w) => s + (w.confidence > 60 ? w.confidence : 0), 0);
async function docFromImage(src) {
  /* Tesseract 5.1.1 hébergé avec l'application (vendor/tesseract) : moteur, modèles français et anglais, aucun appel à un CDN */
  const T = new URL('vendor/tesseract/', document.baseURI).href;
  await stkScript(T + 'tesseract.min.js?v=5.1.1');
  let etape = '';
  const tw = await window.Tesseract.createWorker('fra+eng', 1, { workerPath: T + 'worker.min.js?v=5.1.1', corePath: T + 'core', langPath: T + 'lang', workerBlobURL: false,
    logger: m => { if (m.status === 'recognizing text') stkSay(`Lecture du texte${etape}… ${Math.round((m.progress || 0) * 100)} %`); } });
  /* réglages Tesseract : 300 ppp, espaces gardés (colonnes), seuillage Leptonica choisi selon l'image */
  const lire = async (img, seuil, rot) => { await tw.setParameters({ user_defined_dpi: '300', preserve_interword_spaces: '1', thresholding_method: String(seuil) }); return (await tw.recognize(img, { rotateAuto: !!rot })).data; };
  try {
    let pre = null;
    try { stkSay('Retraitement de la photo (redressement, ombres, contraste)…'); pre = await docPretraiter(src); } catch (e) { pre = null; }
    if (pre) {
      DOC_CV.log = pre.log;
      etape = ' (image noir et blanc)'; const a = await lire(docCanvas(pre.nb), 0, false);
      if (a.confidence >= 80) return docRowsOcr(a);
      /* lecture moyenne : 2ᵉ passage sur l'image en gris aplani, seuillage Sauvola de Leptonica ; on garde la meilleure */
      etape = ' (2ᵉ passage, image en gris)'; const b = await lire(docCanvas(pre.gris), 2, false);
      return docRowsOcr(docScore(b) > docScore(a) ? b : a);
    }
    /* sans OpenCV : image d'origine en gris contrasté, seuillage adaptatif Leptonica (Sauvola) et redressement automatique */
    DOC_CV.log = ['retraitement OpenCV indisponible : lecture directe'];
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); g.filter = 'grayscale(1) contrast(1.25)'; g.drawImage(src, 0, 0);
    return docRowsOcr(await lire(c, 2, true));
  } finally { try { await tw.terminate(); } catch (e) { /* déjà arrêté */ } }
}
const docRowsText = rows => rows.map(r => r.cells.map(c => c.s).join('    ')).join('\n');
