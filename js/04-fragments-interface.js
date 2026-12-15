/* Production IBC · 04-fragments-interface.js — Petits morceaux d’interface réutilisés partout (champs, boutons, tuiles) */
'use strict';
/* ====================================================================== fragments d'interface */
const fld = (key, path, label, unit = '', t = 'n', extra = '', rr = false) => {
  const v = getP(objOf(...key), path);
  const shown = v == null ? '' : (t === 'n' ? String(v).replace('.', ',') : v);
  const type = t === 'd' ? 'date' : 'text';
  const im = t === 'n' ? ' inputmode="decimal"' : '';
  return `<label class="fld ${extra}"><span class="l">${esc(label)}</span><span class="in"><input type="${type}"${im} data-k="${key[0]}|${key[1]}|${path}" data-t="${t}"${rr ? ' data-rr="1"' : ''} value="${esc(shown)}" autocomplete="off" enterkeyhint="next">${unit ? `<i>${esc(unit)}</i>` : ''}</span></label>`;
};
const sel = (key, path, label, opts, extra = '') => {
  const v = getP(objOf(...key), path) ?? '';
  return `<label class="fld ${extra}"><span class="l">${esc(label)}</span><span class="in"><select data-k="${key[0]}|${key[1]}|${path}" data-t="s"><option value=""></option>${opts.map(o => { const [val, txt] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(txt)}</option>`; }).join('')}</select></span></label>`;
};
const FMTS = { f0: v => f(v, 0), f1: v => f(v, 1), f2: v => f(v, 2), sg, pct: v => pct(v, 1), eur, eur0: v => eur(v, 0) };
const cf = (ck, label, unit, fk) => `<div class="fld calc"><span class="l">${esc(label)}</span><span class="in"><output data-calc="${ck}" data-f="${fk}">—</output>${unit ? `<i>${esc(unit)}</i>` : ''}</span></div>`;

function ingTable(lid, path, cat, withT, tLabel, qUnit = 'kg') {
  const rows = getP(S.lots[lid], path) || [];
  const cls = withT ? ' t' : '';
  return `<div class="ing" data-part="${esc(lid)}|${path}" data-args="${esc(JSON.stringify([cat, withT, tLabel, qUnit]))}">
    <div class="ing-h${cls} lfh"><span>Nom</span>${withT ? `<span>${esc(tLabel)}</span>` : ''}<span>Qté (${qUnit})</span><span>N° lot fourn.</span><span class="hpu cost">PU</span><span class="cost">Coût</span><span></span></div>
    ${rows.map((r, i) => `<div class="ing-r${cls} lfr">
      <span class="in"><input data-k="lot|${lid}|${path}.${i}.n" data-t="s" data-cat="${cat}" list="dl-${cat}" value="${esc(r.n || '')}" aria-label="Nom" autocomplete="off"></span>
      ${withT ? `<span class="in"><input ${withT === 'gen' ? '' : 'inputmode="decimal"'} data-k="lot|${lid}|${path}.${i}.${withT}" data-t="${withT === 'gen' ? 's' : 'n'}" value="${esc(r[withT] == null ? '' : String(r[withT]).replace('.', ','))}" aria-label="${esc(tLabel)}" placeholder="${esc(tLabel)}"></span>` : ''}
      <span class="in"><input inputmode="decimal" data-k="lot|${lid}|${path}.${i}.q" data-t="n" value="${esc(r.q == null ? '' : String(r.q).replace('.', ','))}" aria-label="Quantité" placeholder="${qUnit}"></span>
      <span class="in lf"><input data-k="lot|${lid}|${path}.${i}.lf" data-t="s" value="${esc(r.lf || '')}" aria-label="N° de lot fournisseur" placeholder="n° lot" autocomplete="off" list="dl-lf-${esc(normN(r.n || '').replace(/ /g, '-'))}"></span>
      <span class="pu cost" data-calc="pu:${path}.${i}">—</span><span class="co cost" data-calc="co:${path}.${i}">—</span>
      <button class="x" data-act="delrow" data-lot="${lid}" data-p="${path}" data-i="${i}" aria-label="Retirer la ligne">×</button>
    </div>`).join('')}
    <div class="ing-f"><button class="btn sm" data-act="addrow" data-lot="${lid}" data-p="${path}">+ Ajouter</button><span class="cost" data-calc="tot:${path}">—</span></div>
  </div>`;
}
