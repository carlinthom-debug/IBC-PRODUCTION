/* Production IBC · 09-vue-stock.js — Vue Stock : matières premières, bons de livraison, lecture OCR/PDF */
'use strict';
/* ====================================================================== STOCK : matières premières, bons de livraison, factures
   Les mouvements sont des documents « tâche » de type s (aucune modification de la base) :
   { t:'s', kind:'bl'|'facture'|'inv', d, fourn, ref, src, lignes:[{n, cls, q, u, lot, ddm, pu}] } */
const STK_CLS = [['cereales', 'Céréales'], ['houblons', 'Houblons'], ['levures', 'Levures'], ['emballage', 'Emballage'], ['adjuvant', 'Adjuvants'], ['autres', 'Autres (sucre, sel, ajouts divers)']];
const STK_UNIT = { cereales: 'kg', houblons: 'kg', levures: 'paquet', emballage: 'u', adjuvant: 'kg', autres: 'kg' };
const STK_EMB = /carton|canette|can\b|futs?\b|f[uû]t|etiquet|bouchon|capsule|bouteille|bidon|palette|film|keg|caisse|couvercle|opercule|sachet vide|sleeve/;
const STK_ADJ = /protafloc|whirlfloc|sevomyces|enzyme|amylo|acide|phosphor|lactique|sulfur|gelatine|clarif|nutriment|nutri|polyclar|biofine|sulfite|metabisulfite|antimousse|aroma|ph\b|chlorure|gypse|sel de/;
const stkTxt = v => { if (typeof v === 'number') return num(v); const t = String(v ?? '').trim().replace(',', '.'); return t !== '' && isFinite(+t) ? +t : null; };
const stkNorm = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function stkClassOf(n, cat, forced) {
  if (forced && STK_CLS.some(([k]) => k === forced)) return forced;
  const k = stkNorm(n);
  if (catItem('grains', n)) return 'cereales'; if (catItem('houblons', n)) return 'houblons'; if (catItem('levures', n)) return 'levures';
  if (STK_EMB.test(k)) return 'emballage'; if (STK_ADJ.test(k)) return 'adjuvant';
  if (cat === 'grains') return 'cereales'; if (cat === 'houblons') return 'houblons'; if (cat === 'levures') return 'levures';
  return 'autres';
}
const stkDocs = () => Object.entries(S.taches || {}).filter(([, o]) => o && o.t === 's').map(([id, o]) => ({ id, ...o })).sort((a, b) => (b.d || '').localeCompare(a.d || '') || b.id.localeCompare(a.id));
/* consommation des lots brassés (hors planifiés / annulés), par matière et date de brassage */
function stkConso() {
  const out = [];
  for (const l of Object.values(S.lots || {})) {
    if (!l.date || ['Planifié', 'Annulé'].includes(l.statut) || l.date > TODAY) continue;
    const add = (cat, e, q) => { if (e?.n && num(q)) out.push({ n: e.n, cat, d: l.date, q: num(q) }); };
    for (const b of l.batches || []) { for (const e of b.grains || []) add('grains', e, e.q); for (const e of [...(b.boil || []), ...(b.wp || [])]) add('houblons', e, e.q); for (const e of b.autres || []) add('autres', e, e.q); }
    for (const e of l.dh || []) add('houblons', e, e.q); for (const e of l.levures || []) add('levures', e, e.q);
    for (const [k, q] of Object.entries(l.cond?.q || {})) { /* le conditionnement consomme des emballages seulement si l'utilisateur les a inventoriés sous ce nom */ void k; void q; }
  }
  return out;
}
function stkItems() {
  const m = new Map(), get = (n, cat, forced) => { const k = stkNorm(n); if (!k) return null; let x = m.get(k); if (!x) { x = { k, n, cls: stkClassOf(n, cat, forced), u: STK_UNIT[stkClassOf(n, cat, forced)], recu: 0, conso: 0, inv: null, invD: '', first: '', pu: null, puD: '', lot: '', lotD: '', ddm: '', fourn: '' }; m.set(k, x); } else if (forced) x.cls = stkClassOf(n, cat, forced); return x; };
  for (const [cat, L] of [['grains', S.cat?.grains], ['houblons', S.cat?.houblons], ['levures', S.cat?.levures], ['autres', S.cat?.autres]]) for (const c of L || []) { const x = get(c.n, cat); if (x) { if (c.u) x.u = c.u; if (num(c.p) !== null) { x.cat = c.p; } } }
  const docs = stkDocs().slice().reverse();                                /* du plus ancien au plus récent */
  for (const dc of docs) for (const l of dc.lignes || []) {
    const x = get(l.n, null, l.cls); if (!x) continue; if (l.u) x.u = l.u;
    if (dc.kind === 'bl' && num(l.q)) { x.recu += 0; x.bl = (x.bl || []); x.bl.push({ d: dc.d, q: num(l.q) }); if (!x.first || dc.d < x.first) x.first = dc.d; if (l.lot) { x.lot = l.lot; x.lotD = dc.d; x.ddm = l.ddm || ''; x.fourn = dc.fourn || x.fourn; } }
    if (dc.kind === 'inv' && num(l.q) !== null) { if (!x.invD || dc.d >= x.invD) { x.inv = num(l.q); x.invD = dc.d; } }
    if (dc.kind === 'facture' && num(l.pu) !== null) { x.pu = num(l.pu); x.puD = dc.d; }
  }
  const conso = stkConso();
  for (const x of m.values()) {
    const base = x.invD || x.first;
    x.recu = (x.bl || []).filter(b => !x.invD || b.d > x.invD).reduce((s, b) => s + b.q, 0);
    x.conso = base ? conso.filter(c => stkNorm(c.n) === x.k && c.d >= base).reduce((s, c) => s + c.q, 0) : 0;
    x.stock = base ? (x.inv ?? 0) + x.recu - x.conso : null;
  }
  return [...m.values()];
}
/* ---------------------------------------------------------------- lecture d'un document (texte brut OCR / PDF) */
const STK_NUM = '\\d{1,3}(?:[ .]\\d{3})*(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?';
const stkN = s => { const t = String(s).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); const v = parseFloat(t); return isFinite(v) ? v : null; };
function stkMatch(line) {
  const k = ' ' + stkNorm(line) + ' ', names = [];
  for (const [cat, L] of [['grains', S.cat?.grains], ['houblons', S.cat?.houblons], ['levures', S.cat?.levures], ['autres', S.cat?.autres]]) for (const c of L || []) names.push([c.n, cat]);
  let best = null;
  for (const [n, cat] of names) {
    const nk = stkNorm(n); if (!nk) continue;
    let sc = 0; if (k.includes(' ' + nk + ' ')) sc = 1 + nk.length / 100;
    else { const tk = nk.split(' ').filter(t => t.length >= 3); if (!tk.length) continue; const hit = tk.filter(t => k.includes(' ' + t + ' ') || k.includes(' ' + t)).length; sc = hit / tk.length; if (hit < Math.min(2, tk.length)) sc = 0; if (sc < 0.7) sc = 0; }
    if (sc && (!best || sc > best.sc)) best = { n, cat, sc };
  }
  return best;
}
function stkParse(text, kind) {
  const lines = String(text || '').split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean), head = lines.slice(0, 12).join(' | ');
  const dm = text.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\b/), p2 = n => String(n).padStart(2, '0');
  let d = ''; if (dm) { const y = dm[3].length === 2 ? '20' + dm[3] : dm[3]; d = `${y}-${p2(dm[2])}-${p2(dm[1])}`; }
  const rm = text.match(/(?:bon de livraison|bl|facture|invoice|n[°o]|num[eé]ro)\s*(?:n[°o]|num[eé]ro)?\s*[:#.]?\s*([A-Z0-9][A-Z0-9\-\/_.]{3,})/i);
  const out = { d, fourn: lines.find(l => /[A-Za-zÀ-ÿ]{3}/.test(l) && !/^(bon|facture|invoice|date|page)/i.test(l)) || '', ref: rm ? rm[1] : '', lignes: [], rest: [] };
  const ddmRe = /(?:ddm|dluo|dlc|[àa] consommer|best before)\D{0,12}(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{1,2}[\/.\-]\d{4})/i, lotRe = /(?:lot|l\.?\s?n[°o]|batch|charge)\s*(?:n[°o])?\s*[:#.]?\s*([A-Z0-9][A-Z0-9\-\/_.]{2,})/i;
  lines.forEach((ln, i) => {
    const m = stkMatch(ln); const nxt = lines[i + 1] || '';
    if (!m) { out.rest.push(ln); return; }
    const win = ln + ' ' + (/^(?:lot|ddm|dluo|batch|dlc)/i.test(nxt) ? nxt : '');
    const lot = (win.match(lotRe) || [])[1] || '', dd = (win.match(ddmRe) || [])[1] || '';
    let q = null, u = '';
    const mul = ln.match(new RegExp(`(\\d+)\\s*(?:sacs?|cartons?|colis|palettes?|pal|fûts?|futs?)?\\s*[x×*]\\s*(${STK_NUM})\\s*(kg|g|l|cl)\\b`, 'i')), un = ln.match(new RegExp(`(${STK_NUM})\\s*(kg|g|l|cl|sacs?|ct|cartons?|colis|pal|paquets?|sachets?|pcs?|u|unit[ée]s?)\\b`, 'i'));
    if (mul) { q = stkN(mul[1]) * stkN(mul[2]); u = mul[3].toLowerCase(); } else if (un) { q = stkN(un[1]); u = un[2].toLowerCase(); }
    if (u === 'g' && q !== null) { q /= 1000; u = 'kg'; }
    if (q === null && win !== ln) { const w2 = nxt.replace(lotRe, ' '), un2 = w2.match(new RegExp(`(${STK_NUM})\\s*(kg|g|l|sacs?|ct|cartons?|colis|paquets?|sachets?|pcs?|u)\\b`, 'i')); if (un2) { q = stkN(un2[1]); u = un2[2].toLowerCase(); out.rest = out.rest.filter(x => x !== nxt); } }
    if (u === 'g' && q !== null) { q /= 1000; u = 'kg'; }
    if (q === null) { const ints = [...ln.replace(lotRe, ' ').matchAll(/(?:^|\s)(\d{1,5}(?:[.,]\d+)?)(?=\s|$)/g)].map(x => stkN(x[1])).filter(v => v !== null); if (ints.length) q = ints[0]; }
    const dec = [...ln.replace(/\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4}/g, ' ').matchAll(/(\d+[.,]\d{2,3})\s*(?:€|eur)?/gi)].map(x => stkN(x[1])).filter(v => v !== null);
    let pu = null; if (kind === 'facture' && dec.length) { if (dec.length >= 2 && q) { const tot = dec[dec.length - 1]; pu = dec.slice(0, -1).reverse().find(v => Math.abs(v * q - tot) / tot < 0.03) ?? dec[dec.length - 2]; } else pu = dec[0]; }
    out.lignes.push({ n: m.n, cls: stkClassOf(m.n, m.cat), q: q !== null ? Math.round(q * 1000) / 1000 : null, u: (u === 'kg' || u === 'l') ? u : (STK_UNIT[stkClassOf(m.n, m.cat)] || ''), lot, ddm: dd, pu });
  });
  return out;
}

/* ---------------------------------------------------------------- écran Stock */
function vStock() {
  const items = stkItems(), flt = S.stkF || 'all', docs = stkDocs();
  const sectors = STK_CLS.filter(([k]) => flt === 'all' || flt === k);
  let h = `<div class="row"><h2>Stock <span class="sub">matières premières</span></h2><span class="spacer"></span></div>
    <div class="row stk-top"><button class="btn pri big" data-act="stk-new" data-k="bl">📦 Rentrer un bon de livraison</button><button class="btn pri big" data-act="stk-new" data-k="facture">🧾 Rentrer une facture</button></div>
    <div class="row"><div class="seg" role="group" aria-label="Famille">${[['all', 'Tout'], ...STK_CLS.map(([k, t]) => [k, t.split(' (')[0]])].map(([k, t]) => `<button data-act="stk-flt" data-v="${k}" aria-pressed="${flt === k}">${esc(t)}</button>`).join('')}</div></div>
    <p class="note">Stock estimé = dernier inventaire (ou premier bon de livraison) + livraisons − consommation des lots brassés depuis cette date. « Compter » enregistre un inventaire.</p>`;
  for (const [k, t] of sectors) {
    const L = items.filter(x => x.cls === k).sort((a, b) => ((b.stock !== null) - (a.stock !== null)) || a.n.localeCompare(b.n, 'fr')), mv = L.filter(x => x.stock !== null || x.bl).length;
    h += `<details class="card stk-sec"${mv || flt !== 'all' ? ' open' : ''}><summary><h3 style="display:inline">${esc(t)}</h3> <small>${L.length} article${L.length > 1 ? 's' : ''}${mv ? ` · ${mv} suivi${mv > 1 ? 's' : ''}` : ''}</small></summary>
      ${L.length ? `<div class="tbl-wrap"><table class="tight"><thead><tr><th>Article</th><th class="r">Stock</th><th class="r">Reçu</th><th class="r">Consommé</th><th>Dernier lot</th><th class="r">Dernier prix</th><th></th></tr></thead><tbody>
      ${L.map(x => `<tr><td><b>${esc(x.n)}</b></td><td class="r${x.stock !== null && x.stock < 0 ? ' neg' : ''}">${x.stock === null ? '—' : f(x.stock, 1) + ' ' + esc(x.u || '')}</td><td class="r">${x.stock === null ? '—' : f(x.recu, 1)}</td><td class="r">${x.stock === null ? '—' : f(x.conso, 1)}</td>
        <td>${x.lot ? esc(x.lot) + (x.ddm ? ` <small>DDM ${esc(x.ddm)}</small>` : '') : '—'}</td><td class="r">${x.pu !== null ? f(x.pu, 2) + ' €' : '—'}${x.pu !== null && num(x.cat) !== null && Math.abs(x.pu - x.cat) > 0.005 ? `<small title="Prix du catalogue"> (cat. ${f(x.cat, 2)})</small>` : ''}</td>
        <td><button class="btn sm ghost" data-act="stk-count" data-k="${esc(x.k)}">Compter</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="note">Aucun article.</div>'}</details>`;
  }
  h += `<section class="card"><h3>Derniers documents <small>${docs.length}</small></h3>${docs.length ? docs.slice(0, 25).map(d => `<div class="row stk-doc"><b>${d.kind === 'bl' ? 'BL' : d.kind === 'facture' ? 'Facture' : 'Inventaire'}</b><span>${esc(fmtD(d.d))}</span><span>${esc(d.fourn || '')}${d.ref ? ' · ' + esc(d.ref) : ''}</span><span class="note">${(d.lignes || []).length} ligne${(d.lignes || []).length > 1 ? 's' : ''}</span><span class="spacer"></span><button class="btn sm ghost" data-act="stk-del" data-id="${esc(d.id)}" aria-label="Supprimer">×</button></div>`).join('') : '<div class="note">Aucun document saisi pour l’instant.</div>'}</section>`;
  return h;
}
function stkOptions() { const s = new Set(); for (const k of ['grains', 'houblons', 'levures', 'autres']) for (const c of S.cat?.[k] || []) s.add(c.n); for (const x of stkItems()) s.add(x.n); return [...s].sort((a, b) => a.localeCompare(b, 'fr')); }
function vStkSheet() {
  const z = S.stk, bl = z.kind === 'bl', ttl = bl ? 'Bon de livraison' : 'Facture';
  return `<div class="sheet stk" role="dialog" aria-label="${ttl}"><div class="sheet-in">
    <div class="row"><h3>${ttl}</h3><span class="spacer"></span><button class="x" data-act="sheet-close" aria-label="Fermer">×</button></div>
    <div class="row">
      <label class="btn pri">📷 Photographier<input type="file" id="stk-cam" accept="image/*" capture="environment" hidden></label>
      <label class="btn">📄 PDF ou image<input type="file" id="stk-file" accept="application/pdf,image/*" multiple hidden></label>
      <span class="note">${bl ? 'Articles, quantités, lots et DDM' : 'Articles, quantités et prix d’achat'} lus automatiquement, à vérifier ci‑dessous.</span></div>
    <div class="note" id="stk-msg" aria-live="polite">${esc(z.msg || '')}</div>
    <div class="fields"><label class="fld"><span class="l">Date</span><span class="in"><input type="date" id="stk-d" value="${esc(z.d || TODAY)}"></span></label>
      <label class="fld"><span class="l">Fournisseur</span><span class="in"><input id="stk-f" value="${esc(z.fourn || '')}" autocomplete="off"></span></label>
      <label class="fld"><span class="l">N° ${bl ? 'de BL' : 'de facture'}</span><span class="in"><input id="stk-r" value="${esc(z.ref || '')}" autocomplete="off"></span></label></div>
    <datalist id="stk-art">${stkOptions().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div class="tbl-wrap"><table class="tight stk-lignes"><thead><tr><th>Article</th><th>Famille</th><th>Qté</th><th>Unité</th>${bl ? '<th>N° de lot</th><th>DDM</th>' : '<th>Prix unitaire HT (€)</th>'}<th></th></tr></thead><tbody>
    ${(z.lignes || []).map((l, i) => `<tr class="${l.ok === false ? 'stk-new' : ''}"><td><span class="in"><input id="stk-n-${i}" list="stk-art" value="${esc(l.n || '')}" autocomplete="off"></span>${l.src && docNorm(l.src) !== docNorm(l.n || '') ? `<small class="stk-src">document : ${esc(l.src)}</small>` : l.ok === false ? '<small class="stk-src">à rapprocher : choisis l’article du catalogue, la correspondance sera retenue</small>' : ''}${l.warn ? `<small class="stk-src stk-warn">⚠ ${esc(l.warn)}</small>` : ''}</td>
      <td><span class="in"><select id="stk-c-${i}">${STK_CLS.map(([k, t]) => `<option value="${k}"${l.cls === k ? ' selected' : ''}>${esc(t.split(' (')[0])}</option>`).join('')}</select></span></td>
      <td><span class="in" style="min-width:76px"><input id="stk-q-${i}" inputmode="decimal" value="${l.q ?? ''}"></span></td><td><span class="in" style="min-width:60px"><input id="stk-u-${i}" value="${esc(l.u || '')}"></span></td>
      ${bl ? `<td><span class="in"><input id="stk-l-${i}" value="${esc(l.lot || '')}" autocomplete="off"></span></td><td><span class="in" style="min-width:90px"><input id="stk-m-${i}" value="${esc(l.ddm || '')}" placeholder="mm/aaaa"></span></td>` : `<td><span class="in" style="min-width:90px"><input id="stk-p-${i}" inputmode="decimal" value="${l.pu ?? ''}"></span></td>`}
      <td><button class="btn sm ghost" data-act="stk-rm" data-i="${i}" aria-label="Retirer la ligne">×</button></td></tr>`).join('') || `<tr><td colspan="7" class="note">Aucune ligne : photographie le document ou ajoute une ligne.</td></tr>`}</tbody></table></div>
    <div class="row"><button class="btn" data-act="stk-add">+ Ligne</button>${!bl && isAdmin() ? `<label class="chk"><input type="checkbox" id="stk-cat"${z.majCat ? ' checked' : ''}> Mettre à jour les prix du catalogue</label>` : ''}</div>
    ${z.raw ? `<details><summary>Texte lu (modifiable)</summary><textarea id="stk-raw" rows="6" style="width:100%">${esc(z.raw)}</textarea><button class="btn sm" data-act="stk-reparse">Relire ce texte</button></details>` : ''}
    <div class="row"><span class="spacer"></span><button class="btn ghost" data-act="sheet-close">Annuler</button><button class="btn pri" data-act="stk-save">Enregistrer</button></div>
  </div></div>`;
}
function stkSync() {
  const z = S.stk; if (!z || !$('#stk-d')) return;
  z.d = $('#stk-d').value; z.fourn = $('#stk-f').value.trim(); z.ref = $('#stk-r').value.trim(); z.majCat = !!$('#stk-cat')?.checked;
  z.lignes = (z.lignes || []).map((l, i) => ({ ...l, n: $('#stk-n-' + i)?.value.trim() || '', cls: $('#stk-c-' + i)?.value || l.cls, q: stkTxt($('#stk-q-' + i)?.value), u: $('#stk-u-' + i)?.value.trim() || '',
    lot: $('#stk-l-' + i)?.value.trim() ?? l.lot, ddm: $('#stk-m-' + i)?.value.trim() ?? l.ddm, pu: $('#stk-p-' + i) ? stkTxt($('#stk-p-' + i).value) : l.pu }));
  z.lignes = z.lignes.map((l, i) => { const p = z._prev?.[i]; const c = ['grains', 'houblons', 'levures', 'autres'].find(c => (S.cat?.[c] || []).some(x => x.n === l.n)); if (c && (l.ok === false || (p && p.n !== l.n))) { const cls = stkClassOf(l.n, c), sel = $('#stk-c-' + i); if (sel) sel.value = cls; return { ...l, ok: true, how: 'choisi', cls }; } return l; });
  z._prev = z.lignes.map(l => ({ n: l.n }));
  const rw = $('#stk-raw'); if (rw) z.raw = rw.value;
}
const stkSay = t => { if (S.stk) S.stk.msg = t; const e = $('#stk-msg'); if (e) e.textContent = t; };
const stkScript = src => new Promise((ok, ko) => { if (document.querySelector(`script[data-lib="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.dataset.lib = src; s.onload = ok; s.onerror = () => ko(new Error('Bibliothèque de lecture injoignable (connexion nécessaire la première fois)')); document.head.appendChild(s); });
async function stkOcr(src) {                         /* image ou canvas -> texte */
  await stkScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
  const r = await window.Tesseract.recognize(src, 'fra', { logger: m => { if (m.status === 'recognizing text') stkSay(`Lecture du texte… ${Math.round((m.progress || 0) * 100)} %`); } });
  return r.data.text || '';
}
async function stkPrepImage(file) {                  /* réduit et passe en niveaux de gris pour une lecture plus fiable */
  const bmp = await createImageBitmap(file), k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas');
  cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); const c = cv.getContext('2d'); c.filter = 'grayscale(1) contrast(1.25)'; c.drawImage(bmp, 0, 0, cv.width, cv.height); return cv;
}
async function stkPdfText(file) {
  /* pdf.js 6.5.438 hébergé avec l'application (vendor/pdfjs), sans exécution de code venant du PDF : corrige la faille CVE-2024-4367 */
  const base = new URL('vendor/pdfjs/', document.baseURI).href, PDFJS_V = '6.5.438';
  const lib = await import(base + 'pdf.min.mjs?v=' + PDFJS_V); lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs?v=' + PDFJS_V;
  const pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise; let out = '';
  for (let p = 1; p <= Math.min(pdf.numPages, 8); p++) {
    const pg = await pdf.getPage(p), tc = await pg.getTextContent(), rows = new Map();
    for (const it of tc.items) { const y = Math.round(it.transform[5] / 3); (rows.get(y) || rows.set(y, []).get(y)).push([it.transform[4], it.str]); }
    let txt = [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, r]) => r.sort((a, b) => a[0] - b[0]).map(x => x[1]).join(' ')).join('\n');
    if (txt.replace(/\s/g, '').length < 40) { stkSay(`Page ${p} : PDF scanné, lecture optique…`); const vp = pg.getViewport({ scale: 2.2 }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; txt = await stkOcr(cv); }
    out += txt + '\n';
  }
  return out;
}
/* message de résultat, avec le contrôle du total lu sur le document */
function stkResultMsg(r) {
  const n = r.lignes.length, nk = r.lignes.filter(l => !l.ok).length;
  let m = n ? `${n} ligne${n > 1 ? 's' : ''} lue${n > 1 ? 's' : ''}${nk ? `, dont ${nk} à rapprocher du catalogue (en orange)` : ''} : vérifie avant d’enregistrer.` : 'Aucune ligne d’article trouvée : ajoute-les à la main (le texte lu est en bas).';
  if (r.totalHT != null && r.somme) { const e = Math.abs(r.somme - r.totalHT); m += e <= Math.max(1, r.totalHT * 0.01) ? ` Total HT du document retrouvé (${f(r.totalHT, 2)} €).` : ` ⚠ Somme des lignes ${f(r.somme, 2)} € ≠ total HT du document ${f(r.totalHT, 2)} € : une ligne manque ou un prix est mal lu.`; }
  return m;
}
function stkApply(r, add) { const z = S.stk; z._prev = null; z.d = (add && z.d) || r.d || z.d || TODAY; z.fourn = z.fourn || r.fourn; z.ref = z.ref || r.ref; z.lignes = add ? [...(z.lignes || []), ...r.lignes] : r.lignes; z.totalHT = r.totalHT ?? z.totalHT; z.msg = stkResultMsg({ ...r, lignes: z.lignes, somme: z.lignes.reduce((s, l) => s + (l.amt != null ? l.amt : (num(l.pu) && num(l.q) ? num(l.pu) * num(l.q) : 0)), 0) }); }
/* chaque fichier (ou photo de page) est lu séparément puis ses lignes s'ajoutent au tableau */
async function stkRead(files) {
  const z = S.stk; if (!z || !files.length) return; stkSync(); z.busy = true;
  try {
    for (const [i, file] of files.entries()) {
      stkSay(`Lecture ${i + 1}/${files.length}…`);
      const rows = file.type === 'application/pdf' || /\.pdf$/i.test(file.name) ? await docFromPdf(file) : await docFromImage(await stkPrepImage(file));
      const r = docParse(rows, z.kind); z.raw = (z.raw ? z.raw + '\n\n' : '') + docRowsText(rows); stkApply(r, (z.lignes || []).length > 0);
    }
  } catch (e) { z.msg = 'Lecture impossible : ' + (e && e.message || e); }
  z.busy = false; render();
}
document.addEventListener('change', e => { const t = e.target; if (t && (t.id === 'stk-cam' || t.id === 'stk-file') && t.files?.length) { const fs = [...t.files]; t.value = ''; stkRead(fs); } });
function stkSave() {
  stkSync(); const z = S.stk, ls = (z.lignes || []).filter(l => l.n && (num(l.q) !== null || num(l.pu) !== null));
  if (!ls.length) { toast('Aucune ligne à enregistrer'); return; }
  if (z.kind === 'bl' && ls.some(l => num(l.q) === null)) { toast('Une quantité manque'); return; }
  const id = 'stk-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  S.taches[id] = { t: 's', kind: z.kind, d: z.d || TODAY, titre: `${z.kind === 'bl' ? 'BL' : z.kind === 'inv' ? 'Inventaire' : 'Facture'} ${z.fourn || ''}`.trim(), fourn: z.fourn || '', ref: z.ref || '', src: z.raw ? 'lecture auto' : 'saisie', lignes: ls.map(l => ({ n: l.n, cls: l.cls, q: num(l.q), u: l.u || '', lot: l.lot || '', ddm: l.ddm || '', pu: num(l.pu), ...(l.src && docNorm(l.src) !== docNorm(l.n) ? { src: l.src } : {}) })) };
  queue('tache', id);
  let maj = 0; if (z.kind === 'facture' && z.majCat) for (const l of ls) for (const k of ['grains', 'houblons', 'levures', 'autres']) { const c = (S.cat?.[k] || []).find(x => stkNorm(x.n) === stkNorm(l.n)); if (c && num(l.pu) !== null && c.p !== num(l.pu)) { c.p = num(l.pu); maj++; } }
  if (maj) { queue('cat'); indexCat(); }
  S.stk = null; render(); toast(`${ls.length} ligne${ls.length > 1 ? 's' : ''} enregistrée${ls.length > 1 ? 's' : ''}${maj ? ` · ${maj} prix du catalogue mis à jour` : ''}`, () => { delete S.taches[id]; delDoc('tache', id); render(); });
}

function vSheet() {
  if (S.stk) return vStkSheet(); if (S.fermSheet) return vFermSheet(S.fermSheet); if (S.imp) return vImport(); if (S.inst) return vInstall(); if (S.bkv) return vBackups(); if (S.usv) return vUsers(); if (S.audit) return vAudit();
  const e = S.edit; if (!e || S.view !== 'planning') return '';
  const cur = S.plan[e.c]?.jours?.[e.d] || { codes: [], note: '' };
  const codes = e.codes || cur.codes || [];
  const asFor = k => asOf(S.taches[tid(e.c, e.d, k)])[0] || '';
  return `<div class="sheet" role="dialog" aria-label="Modifier le planning"><div class="sheet-in">
    <div class="row"><h3>${esc(e.c)} · ${fmtD(e.d)}</h3><span class="spacer"></span><button class="x" data-act="sheet-close" aria-label="Fermer">×</button></div>
    <div class="row">${CODES.map(([c, t]) => `<button class="toggle ${c}" data-act="tg" data-code="${c}" aria-pressed="${codes.includes(c)}" title="${t}">${c === 'Fruit' ? 'Fruit' : c === 'purge' ? 'Purge' : c}</button>`).join('')}</div>
    <label class="fld"><span class="l">Note (nom de bière, remarque)</span><span class="in"><input id="sh-note" value="${esc(e.note ?? cur.note ?? '')}" autocomplete="off"></span></label>
    ${codes.length ? `<div class="sub">Responsable de chaque action</div><div class="fields">${codes.map(k => `<label class="fld"><span class="l">${esc(codeName(k))}</span><span class="in"><select data-sh-as="${esc(k)}"><option value="">Non attribuée</option>${equipe().map(a => `<option value="${esc(a.id)}"${asFor(k) === a.id ? ' selected' : ''}${isAbs(a, e.d) && asFor(k) !== a.id ? ' disabled' : ''}>${esc(a.nom)}${isAbs(a, e.d) ? ' (absent)' : ''}</option>`).join('')}</select></span></label>`).join('')}</div>` : ''}
    <div class="sub">Ajouter une tâche libre à cette date</div><div class="fields"><label class="fld" style="grid-column:span 2"><span class="l">Texte de la tâche</span><span class="in"><input id="sh-free-task" value="${esc(e.freeTask || '')}" placeholder="Ex. contrôler le pH, nettoyer la ligne…" autocomplete="off"></span></label>
      <label class="fld"><span class="l">Durée</span><span class="in"><input id="sh-free-h" inputmode="decimal" value="${esc(String(e.freeH ?? 1).replace('.', ','))}"><i>h</i></span></label>
      <label class="fld"><span class="l">Responsable</span><span class="in"><select id="sh-free-agent"><option value="">Non attribuée</option>${equipe().map(a => `<option value="${esc(a.id)}"${e.freeAgent === a.id ? ' selected' : ''}>${esc(a.nom)}</option>`).join('')}</select></span></label></div>
    ${(() => { const c = cycles(S.plan[e.c] || {}).find(x => x.start <= e.d && e.d <= x.end); if (!c) return '';
      const cur2 = c.lot, opts = lotsSorted().filter(([lid, l]) => lid === cur2 || (l.date && Math.abs(diffD(l.date, c.start)) <= 45));
      return `<div class="fld"><span class="l">Lot de ce brassin <small>(${fmtD(c.start).slice(0, 5)} → ${fmtD(c.end).slice(0, 5)})</small></span><div class="row" style="gap:8px;flex-wrap:nowrap"><span class="in" style="flex:1"><select id="sh-lot" data-act="sh-lot" data-c="${esc(e.c)}" data-s="${c.start}"><option value="">Aucun lot</option>${opts.map(([lid, l]) => `<option value="${esc(lid)}"${lid === cur2 ? ' selected' : ''}>${esc(l.lot)} · ${esc(l.recette || '')} · ${fmtD(l.date)}</option>`).join('')}</select></span>${cur2 ? `<button class="btn" data-act="golot" data-id="${esc(cur2)}">Ouvrir le lot</button>` : `<button class="btn" data-act="sh-newlot" data-c="${esc(e.c)}" data-s="${c.start}">Créer le lot</button>`}</div></div>`; })()}
    <div class="row"><button class="btn ghost" data-act="sh-clear">Vider la case</button><button class="btn" data-act="sh-todo">Voir le To-do</button><span class="spacer"></span><button class="btn pri" data-act="sh-ok">Enregistrer</button></div>
  </div></div>`;
}
