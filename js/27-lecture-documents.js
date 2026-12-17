/* Production IBC · 27-lecture-documents.js — lecture des bons de livraison et des factures (PDF, photo, texte).
   1. Le document est découpé en lignes de « cellules » avec leur position (PDF : position de chaque mot ; photo : boîtes de la lecture optique).
   2. On cherche l'en-tête du tableau (Désignation, Qté, Unité, Lot, DDM, Prix, Montant…) et on lit chaque ligne colonne par colonne.
   3. Sans en-tête reconnaissable, on lit ligne par ligne (quantité avec unité, multiplicateur « 40 x 25 kg », prix…).
   4. Aucune ligne n'est perdue : un article inconnu du catalogue est gardé avec la désignation du fournisseur, marqué « à rapprocher ».
      Quand on le relie à un article du catalogue, la correspondance est retenue pour les documents suivants (lignes enregistrées : champ src).
   5. Fournisseur, date, numéro et total HT sont lus d'après leurs libellés ; la somme des lignes est comparée au total du document. */
'use strict';

const DOC_NUM = '\\d{1,3}(?:[ .\\u202f\\u00a0]\\d{3})*(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?';
const docN = s => { if (s == null) return null; let t = String(s).replace(/[\s  ]/g, ''); if (/,\d+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/\.\d{3}$/.test(t) && !/\.\d{3}\./.test(t) && t.split('.').length > 1 && t.length > 5) t = t.replace(/\./g, ''); const v = parseFloat(t); return isFinite(v) ? v : null; };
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
  ['code', /^(code|ref|reference|ref art|code article|art|article n|n article|sku|item no|ref produit)$/],
  ['nom', /(designation|libelle|description|produit|article|matiere|denomination|product|item)/],
  ['lot', /(^| )(lot|n lot|no lot|lot n|num lot|numero de lot|batch|charge|lot no|lot number)( |$)/],
  ['ddm', /(ddm|dluo|dlc|date limite|best before|bbd|peremption|expiry|exp date|a consommer)/],
  ['q', /(^| )(qte|qt|quantite|qty|quantity|nb|nombre|nbre|poids net|poids|qte livree|qte facturee|colis|quant)( |$)/],
  ['u', /(^| )(unite|unit|um|ut|u|cond|conditionnement|uv|uom)( |$)/],
  ['pu', /(prix unitaire|prix u|pu ht|^puht$|^punet$|^pu$|^p u$|^p u ht$|unit price|prix net|^prix$|tarif|price|pu net|prix ht)/],
  ['amt', /(montant|total ht|^total$|mt ht|amount|total net|net ht|valeur|montant ht|line total)/]
];
function docColKind(s) { const n = docNorm(s); if (!n || n.length > 32) return null; for (const [k, re] of DOC_COLS) if (re.test(n)) return k; return null; }
function docHeader(rows) {
  let best = null;
  rows.forEach((r, i) => {
    const kinds = r.cells.map(c => docColKind(c.s)), set = new Set(kinds.filter(Boolean));
    const sc = set.size + (set.has('nom') ? 1 : 0) + (set.has('q') ? 1 : 0);
    if (set.size >= 2 && (set.has('nom') || set.has('q')) && (!best || sc > best.sc)) best = { i, sc, cols: r.cells.map((c, j) => ({ k: kinds[j], x: c.x, x2: c.x2, c: (c.x + c.x2) / 2 })).filter(c => c.k) };
  });
  return best;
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
const DOC_END = /^(vat|tax|shipping|remise|acompte|escompte|discount|total|sous total|net a payer|montant ht|total ht|total ttc|base ht|tva|port|frais de port|reste a payer|net commercial|total general|amount due|subtotal)/;
const DOC_UNIT = '(kg|kgs|g|gr|l|cl|hl|sacs?|sac|ct|cartons?|colis|pal|palettes?|paquets?|sachets?|pcs?|pieces?|u|un|unites?|unit[ée]s?|fûts?|futs?|bidons?|boites?|rouleaux?)';
const DOC_UNIT_NC = DOC_UNIT.replace('(', '(?:');
function docUnitNorm(u) { const t = docNorm(u); if (/^(kg|kgs)$/.test(t)) return 'kg'; if (/^(g|gr)$/.test(t)) return 'g'; if (/^(l|hl|cl)$/.test(t)) return t; if (/^sac/.test(t)) return 'sac'; if (/^(ct|carton)/.test(t)) return 'carton'; if (/^colis/.test(t)) return 'colis'; if (/^(pal)/.test(t)) return 'palette'; if (/^(paquet|sachet)/.test(t)) return 'paquet'; if (/^(fut|fût)/.test(t)) return 'fût'; if (/^(pc|piece|u|un|unite|boite|rouleau|bidon)/.test(t)) return 'u'; return t; }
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
const docTokOk = (t, toks) => toks.has(t) || [...toks].some(x => (x.length >= 4 && t.length >= 4 && (x.startsWith(t) || t.startsWith(x))) || (x.length >= 5 && t.length >= 5 && docLev1(x, t)));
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
    if (hit >= 1 && mot && (sc >= 0.5 || (ct.length >= 3 && hit >= 2)) && docNumsOk(name, c.n) && (!best || sc > best.sc || (sc === best.sc && ct.length > best.len))) best = { n: c.n, cat, sc, len: ct.length };
  }
  return best ? { n: best.n, cat: best.cat, how: 'approché' } : null;
}

/* sacs / colis d'un article au kilo : quantité × taille d'emballage (la désignation a pu se compléter sur la ligne suivante) */
function docRepack(l) {
  if (l.q0 == null || l.qHow === 'mult' || !['sac', 'colis', 'carton', 'u', ''].includes(l.u0) || (STK_UNIT[l.cls] || '') !== 'kg') return;
  const pk = docPack(l.src); if (pk) { l.q = Math.round(l.q0 * pk * 1000) / 1000; l.u = 'kg'; }
}

/* ---------------------------------------------------------------- 5. en-tête du document */
const OWN = /(independent beer|ind[eé]pendent beer|\bibc\b|ih-beer)/i;
function docHead(rows, kind) {
  const lines = rows.map(r => r.text), all = lines.join('\n'), top = lines.slice(0, 25);
  const out = { fourn: '', d: '', ref: '', totalHT: null };
  /* fournisseur : déjà connu > forme juridique / métier > première ligne en lettres, hors destinataire (nous) */
  const known = [...new Set(stkDocs().map(d => d.fourn).filter(Boolean))];
  const kn = known.find(f => top.some(l => docNorm(l).includes(docNorm(f)))); if (kn) out.fourn = kn;
  if (!out.fourn) {
    const block = new Set(); top.forEach((l, i) => { if (/(livr[ée] [àa]|adresse de livraison|destinataire|client|factur[ée] [àa]|ship to|bill to|deliver to)/i.test(l)) for (let j = i; j <= i + 4; j++) block.add(j); });
    const cand = top.map((l, i) => [l, i]).filter(([l, i]) => !block.has(i) && !OWN.test(l) && /[A-Za-zÀ-ÿ]{3}/.test(l) && !DOC_SKIP.test(docNorm(l)) && !/^(bon|facture|invoice|date|page|delivery|livraison|n[°o]|commande|devis|r[ée]f)/i.test(l.trim()) && !docColKind(l.split('  ')[0]));
    const legal = cand.find(([l]) => /\b(sas|sarl|sa|eurl|sasu|gmbh|bv|b\.v\.|ltd|inc|llc|nv|srl|spa|ag|kg)\b|malt|brau|hop|houblon|levure|yeast|brew|brass/i.test(l));
    out.fourn = ((legal || cand[0] || [''])[0]).split('  ').map(x => x.replace(/^[^A-Za-zÀ-ÿ0-9]+|[^A-Za-zÀ-ÿ0-9.)]+$/g, '').trim()).find(x => /[A-Za-zÀ-ÿ]{3}/.test(x))?.slice(0, 60) || '';
  }
  /* date : libellée d'abord (date du document / de livraison / de facture), jamais une échéance, une commande ou une DDM */
  for (const l of lines) { if (/(ech[ée]ance|commande|ddm|dluo|dlc|due date|order date|exp)/i.test(l)) continue; if (/(date|livr[ée]e? le|du\b|le\b|invoice date|delivery date)/i.test(l)) { const d = docDate(l); if (d) { out.d = d; break; } } }
  if (!out.d) for (const l of top) { if (/(ech[ée]ance|commande|ddm|dluo|dlc)/i.test(l)) continue; const d = docDate(l); if (d) { out.d = d; break; } }
  /* numéro : après « BL / bon de livraison / facture / invoice / N° », doit contenir un chiffre */
  const rr = /(?:bon de livraison|bordereau de livraison|bordereau|delivery note|facture|invoice|\bbl\b|n[°o]\s*(?:de\s*)?(?:bl|document|facture|pi[eè]ce)|num[ée]ro(?: de)? (?:bl|facture|document))\s*(?:n[°o]|no|nr|number|#)?\s*[:.]?\s*([A-Z]{0,4}[\-\/]?[0-9][A-Z0-9\-\/_.]{1,})/i;
  for (const l of lines) { const m = l.match(rr); if (m) { out.ref = m[1].replace(/[.,;:]+$/, ''); break; } }
  /* total HT lu sur le document (contrôle de complétude) */
  for (const l of lines) { const n = docNorm(l); if (/(total ht|montant ht|total hors taxe|net ht|total net ht|subtotal|sous total ht|base ht)/.test(n) && !/ttc/.test(n)) { const ps = docPrices(l); if (ps.length) { out.totalHT = ps[ps.length - 1]; } } }
  return out;
}

/* ---------------------------------------------------------------- 6. lecture complète */
function docParse(rows, kind) {
  const aliases = docAliases(), head = docHead(rows, kind), lignes = [], rest = [];
  const H = docHeader(rows);
  const pushLine = (o) => {
    const name = docCleanName(o.name); if (!/[A-Za-zÀ-ÿ]{2}/.test(name)) return false;
    const m = docMatch(name, aliases); let q = o.q, u = o.u || '';
    if (u === 'g' && q != null) { q /= 1000; u = 'kg'; }
    const cls = stkClassOf(m ? m.n : name, m ? m.cat : null), base = STK_UNIT[cls] || '';
    /* sacs, colis ou cartons d'un article vendu au kilo : quantité × taille d'emballage lue dans la désignation */
    if (q != null && ['sac', 'colis', 'carton', 'u', ''].includes(u) && base === 'kg') { const pk = docPack(name); if (pk && !(o.qHow === 'mult')) { q = q * pk; u = 'kg'; } }
    let pu = o.pu ?? null, warn = '';
    /* contrôle croisé quantité × prix = montant : rattrape une virgule perdue à la lecture (« 2,5 » lu « 25 ») */
    if (pu && o.amt != null && o.qRaw) { const qr = o.amt / pu, k = q / o.qRaw; if (Math.abs(o.qRaw * pu - o.amt) > Math.max(0.05, o.amt * 0.01) && qr > 0 && Math.abs(qr * 1000 - Math.round(qr * 1000)) < 0.05) { warn = `quantité corrigée d’après le montant (${f(o.qRaw, 3)} lu)`; q = Math.round(qr * k * 1000) / 1000; } }
    if (pu == null && o.amt != null && q) pu = Math.round(o.amt / (o.qRaw ?? q) * 10000) / 10000;
    lignes.push({ q0: o.q, u0: o.u || '', qHow: o.qHow || '', n: m ? m.n : name, src: name, ok: !!m, how: m ? m.how : 'nouveau', cls, q: q != null ? Math.round(q * 1000) / 1000 : null, u: ['kg', 'l', 'g'].includes(u) ? u : (base || u), lot: o.lot || '', ddm: o.ddm || '', pu, amt: o.amt ?? null, ...(warn ? { warn } : {}) });
    return true;
  };
  if (H) {
    let cur = null;
    for (let i = H.i + 1; i < rows.length; i++) {
      const r = rows[i], n0 = docNorm(r.text);
      if (DOC_END.test(n0)) { cur = null; continue; }
      const again = docHeader([r]); if (again && again.cols.length >= 2) { H.cols = again.cols; cur = null; continue; } /* en-tête répété sur une nouvelle page */
      if (DOC_SKIP.test(n0)) continue;
      const v = { code: [], nom: [], lot: [], ddm: [], q: [], u: [], pu: [], amt: [] };
      for (const c of r.cells) { const col = docAssign(c, H.cols); (v[col ? col.k : 'nom'] || v.nom).push(c.s); }
      const txt = r.text, nm = v.nom.join(' ');
      let qObj = v.q.length ? (docQty(v.q.join(' ') + ' ' + v.u.join(' ')) || { q: docN((v.q.join(' ').match(new RegExp(DOC_NUM)) || [])[0]), u: v.u.length ? docUnitNorm(v.u.join(' ')) : '', how: 'col' }) : null;
      if (!qObj || qObj.q == null) qObj = docQty(nm) && !docPack(nm) ? docQty(nm) : qObj;
      let pu = v.pu.length ? docN((v.pu.join(' ').match(new RegExp(DOC_NUM)) || [])[0]) : null;
      let amt = v.amt.length ? docN((v.amt.join(' ').match(new RegExp(DOC_NUM)) || [])[0]) : null;
      /* colonne « PU » non lue (mot d'en-tête perdu à la lecture) : deux prix dans la zone des montants = prix unitaire puis montant */
      { const ps = [...v.pu, ...v.amt].flatMap(t => docPrices(t)); if (ps.length >= 2 && (pu == null || amt == null || pu === amt)) { pu = ps[0]; amt = ps[ps.length - 1]; } }
      const lot = v.lot.length ? v.lot.join(' ').replace(/^(lot|n[°o])\s*[:.]?\s*/i, '').trim() : ((txt.match(DOC_LOT) || [])[1] || '');
      const ddmRaw = v.ddm.length ? v.ddm.join(' ') : ((txt.match(DOC_DDM) || [])[1] || '');
      const hasNum = (qObj && qObj.q != null) || pu != null || amt != null;
      if (!hasNum) {
        /* ligne sans chiffre : suite de la désignation, ou ligne « Lot … DDM … » de l'article précédent */
        const lotL = (txt.match(DOC_LOT) || [])[1], ddmL = (txt.match(DOC_DDM) || [])[1];
        if (cur && (lotL || ddmL)) { if (lotL && !cur.lot) cur.lot = lotL; if (ddmL && !cur.ddm) cur.ddm = ddmL; continue; }
        if (cur && nm && /[A-Za-zÀ-ÿ]{3}/.test(nm) && !DOC_END.test(n0)) { const prev = lignes[lignes.length - 1]; if (prev && !prev.ok) { const src = (prev.src + ' ' + docCleanName(nm)).trim(), m = docMatch(src, aliases); prev.src = src; if (m) { prev.n = m.n; prev.ok = true; prev.how = m.how; prev.cls = stkClassOf(m.n, m.cat); } else prev.n = src; docRepack(prev); } else if (prev) { prev.src = (prev.src + ' ' + docCleanName(nm)).trim(); docRepack(prev); } continue; }
        rest.push(txt); continue;
      }
      const ok = pushLine({ name: nm || txt, q: qObj ? qObj.q : null, qRaw: qObj ? qObj.q : null, u: qObj ? qObj.u : '', qHow: qObj ? qObj.how : '', pu, amt, lot, ddm: ddmRaw });
      cur = ok ? lignes[lignes.length - 1] : null;
      if (!ok) rest.push(txt);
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
  return { ...head, lignes, rest, header: !!H, somme: Math.round(somme * 100) / 100 };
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
  const w = new Worker(new URL('vendor/opencv/pretraitement.js?v=4.12.0', document.baseURI));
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
