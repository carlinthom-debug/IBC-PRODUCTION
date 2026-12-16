/* Production IBC · 05-vue-brassage.js — Vue Brassage, traçabilité des matières, fiche qualité */
'use strict';
/* ====================================================================== vue BRASSAGE */
function lotsSorted() { return Object.entries(S.lots).sort((a, b) => (b[1].date || '').localeCompare(a[1].date || '') || b[0].localeCompare(a[0])); }
function pickDefaultLot() {
  if (S.cur && S.lots[S.cur]) return;
  const ls = lotsSorted(); const inb = ls.find(([, l]) => l.statut === 'En brassage');
  S.cur = (inb || ls[0] || [null])[0];
}
function nextLotNo() {
  let m = 0; for (const l of Object.values(S.lots)) { const r = /^I0*(\d+)$/i.exec(l.lot || ''); if (r) m = Math.max(m, +r[1]); }
  return 'I' + String(m + 1).padStart(3, '0');
}
function vBrassage() {
  pickDefaultLot();
  const ls = lotsSorted();
  let h = `<div class="row"><h2>Jour de brassage</h2><span class="spacer"></span>
    <span class="in" style="min-width:260px;max-width:100%"><select id="lotpick" data-act="pick" aria-label="Lot">${ls.map(([id, l]) => `<option value="${esc(id)}"${id === S.cur ? ' selected' : ''}>${esc(l.lot)} · ${esc(l.recette || 'sans recette')} · ${fmtD(l.date)}</option>`).join('')}</select></span>
    ${S.cur && S.lots[S.cur] ? `<button class="btn" data-act="print" data-id="${esc(S.cur)}">Imprimer la fiche</button>` : ''}<button class="btn pri" data-act="newlot">Nouveau lot</button></div>`;
  if (S.newLot) h += vNewLot();
  const id = S.cur, l = S.lots[id];
  if (!l) return h + `<div class="empty">Aucun lot. Crée le premier avec « Nouveau lot ».</div>`;
  const nb = l.nb || 1; if (S.batch > nb) S.batch = 0;
  const cuves = activeCuveConfigs().map(c => [c.id, `${c.id}${c.cap ? ' · ' + c.cap + ' hL' : ''}`]);
  h += `<section class="card"><div class="row"><h2 style="font-size:26px">${bdot(beerCol(l.recette), 1)}${esc(l.lot)} <span class="sub" style="font-family:var(--f-body);font-size:16px">${esc(l.recette || '')}</span></h2><span class="spacer"></span><span class="pill ${statCls(l.statut)}">${esc(l.statut || '')}</span></div>
    ${(() => { const cs = cyclesOfLot(id); return `<div class="lotlinks">${cs.length ? cs.map(({ cuve, c }) => `<button class="chip" data-act="lot-goplan" data-c="${esc(cuve)}" data-d="${c.start}">Planning : ${esc(cuve)} · ${fmtD(c.start).slice(0, 5)} → ${fmtD(c.end).slice(0, 5)}</button>`).join('') : '<span class="note">Pas encore au planning.</span>'}<button class="chip" data-act="golot" data-id="${esc(id)}">Suivi du lot ›</button>${qualPill(l)}</div>`; })()}
    <details id="lothead"${(S.headOpen ?? !(narrow() && l.recette && l.date)) ? ' open' : ''}><summary><h3 style="font-size:15px">Infos du lot <small>${fmtD(l.date)}${lotCuve(id) ? ' · ' + esc(lotCuve(id)) : ''} · ${nb} batch${nb > 1 ? 's' : ''}</small></h3></summary>
    <div class="fields" style="margin-top:10px">
      ${fld(['lot', id], 'recette', 'Recette', '', 's', '', true).replace('<input ', '<input list="dl-recettes" ')}
      ${fld(['lot', id], 'date', 'Date de brassage', '', 'd')}
      ${vLotCuve(id, sel(['lot', id], 'cuve', 'Cuve de fermentation', cuves))}
      ${sel(['lot', id], 'statut', 'Statut', STATUTS)}
      ${fld(['lot', id], 'alc', 'ALC visé', '% vol')}
      ${fld(['lot', id], 'brasseur', 'Brasseur(s)', '', 's')}
      <div class="fld"><span class="l">Nombre de batchs</span><div class="seg" role="group" aria-label="Nombre de batchs" style="align-self:flex-start">${[1, 2, 3, 4].map(n => `<button data-act="nb" data-n="${n}" aria-pressed="${n === nb}">${n}</button>`).join('')}</div></div>
    </div>${vLotEcarts(id)}</details>
    ${S.confirm?.type === 'nb' ? `<div class="warnbox row">Le batch ${S.confirm.n + 1} contient des saisies. Les supprimer ?<span class="spacer"></span><button class="btn sm" data-act="cancelc">Annuler</button><button class="btn sm pri" data-act="okc">Supprimer</button></div>` : ''}
  </section>`;
  const done = i => { const b = l.batches[i]; return !!(b && num(b.proc?.pb_vol) && num(b.proc?.pb_d)); };
  h += `<div class="chips" role="group" aria-label="Batch">${Array.from({ length: nb }, (_, i) => `<button class="chip" data-act="batch" data-b="${i}" aria-pressed="${!S.bTab && S.batch === i}">Batch ${i + 1}${done(i) ? '<span class="dot" title="Densité et volume saisis"></span>' : ''}</button>`).join('')}
    <button class="chip" data-act="batch" data-b="${nb}" aria-pressed="${!S.bTab && S.batch === nb}">Lot entier : levure, dry-hop, bilan</button><button class="chip" data-act="btab" data-t="ferm" aria-pressed="${S.bTab === 'ferm'}">Suivi de fermentation${(l.ferm || []).length ? ` <small>${l.ferm.length}</small>` : ''}</button><button class="chip" data-act="btab" data-t="qc" aria-pressed="${S.bTab === 'qc'}">Qualité et conditionnement</button>${S.batch > 0 && S.batch < nb ? '<button class="btn sm" data-act="copyb">Copier le batch 1</button>' : ''}</div>`;
  h += S.bTab === 'ferm' ? vFermSuivi(id) : S.bTab === 'qc' ? vLotFin(id) : S.batch < nb ? vBatch(id, S.batch) : vLotPart(id);
  return h + lfOptions();
}
function vNewLot() {
  const n = S.newLot, recs = Object.entries(S.rec).sort((a, b) => a[1].nom.localeCompare(b[1].nom, 'fr'));
  return `<section class="card z-brw"><h3>Nouveau lot</h3>
    <div class="fields">
      <label class="fld"><span class="l">N° de lot</span><span class="in"><input id="nl-lot" value="${esc(n.lot)}" autocomplete="off"></span></label>
      <label class="fld"><span class="l">Recette (pré-remplit les quantités)</span><span class="in"><select id="nl-rec"><option value="">Nouvelle recette</option>${recs.map(([rid, r]) => `<option value="${esc(rid)}"${rid === n.rec ? ' selected' : ''}>${esc(r.nom)}</option>`).join('')}</select></span></label>
      <label class="fld"><span class="l">Nom si nouvelle recette</span><span class="in"><input id="nl-nom" value="${esc(n.nom || '')}" autocomplete="off"></span></label>
      <label class="fld"><span class="l">Date</span><span class="in"><input id="nl-date" type="date" value="${esc(n.date)}"></span></label>
      <label class="fld"><span class="l">Cuve</span><span class="in"><select id="nl-cuve"><option value=""></option>${activeCuveConfigs().map(c => `<option${c.id === n.cuve ? ' selected' : ''}>${esc(c.id)}</option>`).join('')}</select></span></label>
      <div class="fld"><span class="l">Nombre de batchs</span><div class="seg">${[1, 2, 3, 4].map(k => `<button data-act="nl-nb" data-n="${k}" aria-pressed="${k === n.nb}">${k}</button>`).join('')}</div></div>
    </div>
    ${n.err ? `<div class="warnbox">${esc(n.err)}</div>` : ''}
    <div class="row"><span class="spacer"></span><button class="btn ghost" data-act="nl-cancel">Annuler</button><button class="btn pri" data-act="nl-ok">Créer le lot</button></div>
  </section>`;
}
function vBatch(id, i) {
  const k = ['lot', id], b = `batches.${i}`;
  return `${vTimers(id, i)}${stepBar()}<div class="bgrid one" id="bgrid">
    ${sec('eau', 'z-wat c3')}<h3>Eau <small>batch ${i + 1}</small></h3><div class="fields">
      ${fld(k, `${b}.eau.vol`, 'Volume d’eau', 'L')}${fld(k, `${b}.eau.osm`, 'Eau osmosée', '0-1')}${fld(k, `${b}.eau.th`, 'TH réseau', '°f')}
      ${fld(k, `${b}.eau.sels.CaSO4`, 'Gypse CaSO₄', 'g')}${fld(k, `${b}.eau.sels.CaCl2`, 'CaCl₂', 'g')}${fld(k, `${b}.eau.sels.MgSO4`, 'Epsom MgSO₄', 'g')}${fld(k, `${b}.eau.sels.NaCl`, 'Sel NaCl', 'g')}
      ${sel(k, `${b}.eau.acide`, 'Acide', ['Phosphorique', 'Lactique', 'Autre'])}${fld(k, `${b}.eau.acideMl`, 'Acide', 'mL')}
    </div></section>
    ${sec('cereales', 'z-cer')}<h3>Céréales <small>batch ${i + 1}</small></h3>${ingTable(id, `${b}.grains`, 'grains', '', '')}</section>
    ${sec('empatage', 'z-brw')}<h3>Empâtage</h3><div class="fields">
      ${fld(k, `${b}.proc.mash_t_eau`, 'T° bâche', '°C')}${fld(k, `${b}.proc.mash_vol`, 'Volume d’eau', 'L')}${cf(`b${i}.ratio`, 'Ratio eau / malt', 'L/kg', 'f2')}
      ${fld(k, `${b}.proc.mash_t`, 'T° maische', '°C')}${fld(k, `${b}.proc.mash_ph`, 'pH maische')}${fld(k, `${b}.proc.mash_dur`, 'Durée', 'min')}
      ${fld(k, `${b}.proc.enzymes`, 'Enzymes', 'g')}${fld(k, `${b}.proc.mash_t2`, 'T° mash-out', '°C')}
    </div></section>
    ${sec('filtration', 'z-brw')}<h3>Filtration / sparge</h3><div class="fields">
      ${fld(k, `${b}.proc.sp_t`, 'T° sparge', '°C')}${fld(k, `${b}.proc.sp_vol`, 'Volume sparge', 'L')}${fld(k, `${b}.proc.sp_acide`, 'Acide', 'mL')}
      ${fld(k, `${b}.proc.fr_d`, 'Densité first run', 'SG')}${fld(k, `${b}.proc.fr_ph`, 'pH first run')}${fld(k, `${b}.proc.lr_d`, 'Densité last run', 'SG')}
      ${fld(k, `${b}.proc.lr_ph`, 'pH last run')}${fld(k, `${b}.proc.eau_hors`, 'Eau hors sparge', 'L')}${fld(k, `${b}.proc.transfert`, 'Transfert', 'min')}
    </div></section>
    ${sec('ebullition', 'z-brw c2')}<h3>Ébullition</h3><div class="fields">
      ${fld(k, `${b}.proc.boil_dur`, 'Durée', 'min')}${fld(k, `${b}.proc.resistance`, 'Résistance', 'min')}${fld(k, `${b}.proc.pb_ph`, 'pH pré-ébullition')}
      ${fld(k, `${b}.proc.pb_acide`, 'Acide', 'mL')}${fld(k, `${b}.proc.pb_vol`, 'Volume de moût', 'L')}${fld(k, `${b}.proc.pb_d`, 'Densité à 20 °C', 'SG')}
      ${cf(`b${i}.plato`, 'Degré Plato', '°P', 'f1')}${cf(`b${i}.extrait`, 'Extrait', 'kg', 'f1')}${cf(`b${i}.rdt`, 'Rendement', '', 'pct')}${cf(`b${i}.ibu`, 'IBU estimés', 'IBU', 'f0')}${cf(`b${i}.ebc`, 'Couleur estimée', 'EBC', 'f0')}
      ${fld(k, `${b}.proc.protafloc`, 'Protafloc', 'g')}${fld(k, `${b}.proc.sevomyces`, 'Sevomyces', 'g')}
    </div></section>
    ${sec('houblons', 'z-hop')}<h3>Houblons <small>batch ${i + 1}</small></h3>
      <div class="sub">Ébullition</div>${ingTable(id, `${b}.boil`, 'houblons', 't', 'min')}
      <div class="sub">Whirlpool / hop-stand</div>${ingTable(id, `${b}.wp`, 'houblons', 't', '°C')}
      <div class="fields">${fld(k, `${b}.proc.hs_min`, 'Hop-stand', 'min')}${fld(k, `${b}.proc.hs_t`, 'T° hop-stand', '°C')}${cf(`b${i}.chaud`, 'Dosage à chaud', 'g/L', 'f2')}</div>
    </section>
    ${sec('autres', 'z-yst c2')}<h3>Autres ingrédients <small>batch ${i + 1}</small></h3>${ingTable(id, `${b}.autres`, 'autres', '', '', 'unité')}</section>
    ${sec('volumes', 'z-brw')}<h3>Volumes</h3><div class="fields">
      ${fld(k, `${b}.ajout`, 'Eau d’ajout', 'L')}${fld(k, `${b}.pertes`, `Pertes (défaut ${f(P().pertes)} L)`, 'L')}${fld(k, `${b}.proc.t_cool`, 'T° entonnage', '°C')}
      ${cf(`b${i}.vfv`, 'Volume en FV', 'L', 'f0')}
      ${fld(k, `${b}.di`, 'DI entonnée', 'SG')}      ${fld(k, `${b}.sucre`, 'Sucre ajouté', 'kg')}${cf(`b${i}.dsucre`, 'DI après sucre', 'SG', 'sg')}
      <div class="fld calc"><span class="l">Dilution conseillée <small>pour la DI visée</small></span><span class="in"><output data-calc="b${i}.dil" data-f="f0">—</output><i>L</i></span><button class="btn sm" data-act="dil" data-id="${esc(id)}" data-b="${i}" style="margin-top:4px">Reporter en eau d’ajout</button></div>
    </div></section>
  </div>${stepNav()}`;
}
function vLotPart(id) {
  const k = ['lot', id];
  return `<div class="grid">
    <section class="card z-yst span2"><h3>Levure</h3>${ingTable(id, 'levures', 'levures', 'gen', 'Gén.', 'paquets')}
      <div class="note">Génération : G0 = levure neuve, G1 = première récolte…</div></section>
    <section class="card z-hop span2"><h3>Dry-hop <small>lot entier, en fermenteur</small></h3>${ingTable(id, 'dh', 'houblons', 'j', 'J+')}
      <div class="fields">${cf('froid', 'Dosage à froid', 'g/L', 'f2')}${cf('dose', 'Dosage total', 'g/L', 'f2')}</div></section>
    <section class="card"><h3>Bilan du brassage</h3><div class="kpis">
      ${kp('Volume en FV', 'vfv', 'f0', 'L')}${kp('DI du lot', 'di', 'sg')}${kp('°P initial', 'pi', 'f1')}${kp('Rendement', 'rdt', 'pct')}${kp('Coût matière', 'mat', 'eur0')}${kp('Prix manquants', 'miss', 'f0')}
    </div><div class="note">DI du lot : moyenne des densités des batchs pondérée par le volume entonné.</div>
    <div class="row"><span class="spacer"></span><button class="btn" data-act="btab" data-t="ferm">Suivi de fermentation ›</button></div></section>
  </div>`;
}
const kp = (label, ck, fk, unit = '') => `<div class="kpi${/coût|prix|€|accise|emballage/i.test(label) ? ' cost' : ''}"><div class="k">${esc(label)}</div><div class="v"><span data-calc="${ck}" data-f="${fk}">—</span>${unit ? ` <small>${esc(unit)}</small>` : ''}</div></div>`;

/* ====================================================================== traçabilité des matières */
const ING_PARTS = [['grains', 'Céréales'], ['boil', 'Houblon ébullition'], ['wp', 'Houblon whirlpool'], ['autres', 'Autre ingrédient']];
function ingLines(l) { /* toutes les lignes d'ingrédients d'un lot, avec leur place */
  const out = []; (l.batches || []).forEach((b, i) => { for (const [k, lab] of ING_PARTS) (b?.[k] || []).forEach(x => x?.n && out.push({ ...x, part: lab, batch: i + 1 })); });
  (l.dh || []).forEach(x => x?.n && out.push({ ...x, part: 'Dry-hop', batch: null })); (l.levures || []).forEach(x => x?.n && out.push({ ...x, part: 'Levure', batch: null }));
  return out;
}
/* dernier n° de lot fournisseur utilisé pour cet ingrédient (lot le plus récent), pour pré-remplir */
function lastLf(name, exceptLot) {
  if (!name) return ''; const n = normN(name);
  for (const [id, l] of lotsSorted()) { if (id === exceptLot) continue; const hit = ingLines(l).find(x => normN(x.n) === n && x.lf); if (hit) return hit.lf; }
  return '';
}
function lfOptions() { /* suggestions : n° déjà utilisés, par ingrédient */
  const m = {}; for (const [, l] of lotsSorted()) for (const x of ingLines(l)) if (x.lf) { const k = normN(x.n).replace(/ /g, '-'); (m[k] = m[k] || new Set()).add(x.lf); }
  return Object.entries(m).map(([k, set]) => `<datalist id="dl-lf-${esc(k)}">${[...set].slice(0, 12).map(v => `<option value="${esc(v)}">`).join('')}</datalist>`).join('');
}
function traceSearch(q) {
  const n = normN(q); if (!n) return [];
  const out = []; for (const [id, l] of lotsSorted()) for (const x of ingLines(l)) if (normN(x.lf || '').includes(n) || normN(x.n).includes(n)) out.push({ id, l, x });
  return out;
}
const condTxt = l => { const q = l.cond?.q || {}; const parts = fmts().filter(fm => num(q[fm.k])).map(fm => `${f(num(q[fm.k]), 0)} × ${fm.label.replace(/\s*\(.*\)/, '')}`); return (parts.join(', ') || '—') + (l.cond?.date ? ` · ${fmtD(l.cond.date)}` : '') + (l.cond?.ddm ? ` · DDM ${fmtD(l.cond.ddm)}` : ''); };
function vTrace() {
  const q = S.tq || '', rs = traceSearch(q), lots = [...new Set(rs.map(r => r.id))];
  return `<section class="card z-cer"><h3>Traçabilité <small>n° de lot fournisseur ou ingrédient → lots concernés</small></h3>
    <div class="row"><span class="in" style="flex:1;min-width:200px"><input id="traceq" placeholder="Ex. 2411-0383, Citra T90, Pilsen…" value="${esc(q)}" autocomplete="off"></span>${rs.length ? '<button class="btn" data-act="csv-trace">Exporter</button>' : ''}<button class="btn ghost" data-act="trace-close">Fermer</button></div>
    ${q ? (rs.length ? `<div class="note">${lots.length} lot${lots.length > 1 ? 's' : ''} concerné${lots.length > 1 ? 's' : ''} · ${rs.length} ligne${rs.length > 1 ? 's' : ''}</div>
      <div class="tbl-wrap"><table class="stack"><thead><tr><th>Lot</th><th>Brassé le</th><th>Statut</th><th>Ingrédient</th><th>Étape</th><th class="r">Quantité</th><th>N° lot fourn.</th><th>Conditionné</th></tr></thead><tbody>
      ${rs.map(({ id, l, x }) => `<tr><td><button class="lnk" data-act="golot" data-id="${esc(id)}">${esc(l.lot)}</button></td><td>${fmtD(l.date)}</td><td>${esc(l.statut || '')}</td><td>${esc(x.n)}</td><td>${esc(x.part)}${x.batch ? ' · b' + x.batch : ''}</td><td class="num">${f(num(x.q), 2)}</td><td>${x.lf ? `<b>${esc(x.lf)}</b>` : '<span class="badge warn">non saisi</span>'}</td><td>${esc(condTxt(l))}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="note">Aucun lot ne contient ce n° ou cet ingrédient.</div>') : `<div class="note">Saisis un n° de lot fournisseur (malt, houblon, levure…) ou un nom d’ingrédient. Les n° se saisissent sur la fiche de brassage, colonne « N° lot fourn. ».</div>`}
  </section>`;
}
function csvTrace() {
  const rs = traceSearch(S.tq || ''); const rows = [['Lot', 'Date de brassage', 'Statut', 'Ingrédient', 'Étape', 'Batch', 'Quantité', 'N° lot fournisseur', 'Conditionnement']];
  for (const { l, x } of rs) rows.push([l.lot, l.date || '', l.statut || '', x.n, x.part, x.batch || '', x.q ?? '', x.lf || '', condTxt(l)]);
  saveFile(`tracabilite_${normN(S.tq || '').replace(/ /g, '-')}_${TODAY}.csv`, '﻿' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n'), 'Export prêt');
}

/* ====================================================================== fiche qualité */
const DEFAUTS = [['diacetyle', 'Diacétyle (beurre)'], ['acetald', 'Acétaldéhyde (pomme verte)'], ['dms', 'DMS (maïs cuit)'], ['oxyd', 'Oxydation (carton)'], ['soufre', 'Soufre / H₂S'], ['phenol', 'Phénolé (médicinal)'], ['solvant', 'Solvant / fusel'], ['acide', 'Acidité anormale'], ['infection', 'Infection'], ['herbace', 'Herbacé / hop burn'], ['metal', 'Métallique'], ['autre', 'Autre']];
const QCRIT = [['aspect', 'Aspect'], ['nez', 'Nez'], ['bouche', 'Bouche'], ['global', 'Global']];
const qualState = l => !l ? '' : l.qual?.lib?.etat === 'ok' ? 'ok' : l.qual?.lib?.etat === 'bloque' ? 'bloque' : 'attente';
const qualPill = l => { const st = qualState(l); return !l || l.statut === 'Planifié' || l.statut === 'En brassage' ? '' : `<span class="pill q-${st}" title="Fiche qualité">${st === 'ok' ? 'Qualité libérée' : st === 'bloque' ? 'Qualité bloquée' : 'Qualité à valider'}</span>`; };
function qualEcarts(l, c) {
  const r = S.rec[recIdByName(l.recette)], cb = r?.cible || {}, rows = [];
  const add = (lab, mes, cib, tol, fmt) => { if (mes == null && cib == null) return; const dv = mes != null && cib != null ? mes - cib : null; rows.push({ lab, mes, cib, dv, ok: dv == null ? null : Math.abs(dv) <= tol, fmt }); };
  add('Densité initiale', c.di || null, num(cb.og), 0.003, sg); add('Densité finale', c.df || null, num(cb.fg), 0.003, sg);
  add('ALC', num(l.qual?.abv) ?? (c.abv || null), num(l.alc) ?? num(r?.alc), 0.3, v => f(v, 1) + ' %');
  const phs = (l.ferm || []).filter(m => num(m.ph)); add('pH final', num(l.qual?.ph) ?? (phs.length ? num(phs[phs.length - 1].ph) : null), null, 99, v => f(v, 2));
  return rows;
}
function vQualite(id) {
  const l = S.lots[id], k = ['lot', id], q = l.qual || {}, dg = q.deg || {}, st = qualState(l), c = calc(l), ec = qualEcarts(l, c), defs = q.defauts || [];
  const lib = q.lib || {};
  return `<section class="card z-qa" id="qualite"><div class="row"><h3>Fiche qualité</h3><span class="spacer"></span>${qualPill(l) || `<span class="pill q-attente">Qualité à valider</span>`}</div>
    <div class="grid2" style="align-items:start">
      <div><div class="sub">Écarts à la cible</div>
        ${ec.length ? `<div class="tbl-wrap"><table><thead><tr><th></th><th class="r">Mesuré</th><th class="r">Cible</th><th class="r">Écart</th></tr></thead><tbody>${ec.map(e => `<tr><td>${esc(e.lab)}</td><td class="num">${e.mes != null ? e.fmt(e.mes) : '—'}</td><td class="num">${e.cib != null ? e.fmt(e.cib) : '—'}</td><td class="r">${e.dv == null ? '—' : `<span class="badge ${e.ok ? 'ok' : 'bad'}">${e.dv > 0 ? '+' : ''}${e.lab.startsWith('Densité') ? (e.dv * 1000).toFixed(1).replace('.', ',') + ' pts' : f(e.dv, e.lab === 'ALC' ? 1 : 2)}</span>`}</td></tr>`).join('')}</tbody></table></div>` : '<div class="note">Les écarts s’affichent dès que la recette a des cibles et le lot des mesures.</div>'}
        <div class="fields">${fld(k, 'qual.abv', 'ALC mesuré', '% vol', 'n', '', true)}${fld(k, 'qual.ph', 'pH final', '', 'n', '', true)}${fld(k, 'qual.co2', 'CO₂', 'g/L')}${fld(k, 'qual.o2', 'O₂ dissous', 'ppb')}${fld(k, 'qual.turb', 'Turbidité', 'EBC')}</div>
        <div class="fld"><span class="l">Contrôle microbiologique</span><div class="seg">${[['', 'Non fait'], ['ok', 'Conforme'], ['nok', 'Non conforme']].map(([v, t]) => `<button data-act="q-set" data-id="${esc(id)}" data-k="micro" data-v="${v}" aria-pressed="${(q.micro || '') === v}">${t}</button>`).join('')}</div></div>
      </div>
      <div><div class="sub">Dégustation</div>
        <div class="fields">${fld(k, 'qual.deg.d', 'Date', '', 'd')}${fld(k, 'qual.deg.par', 'Dégusté par', '', 's')}</div>
        ${QCRIT.map(([ck, lab]) => `<div class="qrow"><span>${lab}</span><div class="seg sm" role="group" aria-label="${lab}">${[1, 2, 3, 4, 5].map(n => `<button data-act="q-score" data-id="${esc(id)}" data-k="${ck}" data-n="${n}" aria-pressed="${num(dg[ck]) === n}">${n}</button>`).join('')}</div></div>`).join('')}
        <div class="sub">Défauts perçus</div><div class="chips">${DEFAUTS.map(([dk, lab]) => `<button class="chip${defs.includes(dk) ? ' bad' : ''}" data-act="q-def" data-id="${esc(id)}" data-k="${dk}" aria-pressed="${defs.includes(dk)}">${esc(lab)}</button>`).join('')}</div>
        <label class="fld"><span class="l">Commentaire</span><span class="in"><input data-k="lot|${id}|qual.deg.com" data-t="s" value="${esc(dg.com || '')}" autocomplete="off"></span></label>
      </div>
    </div>
    <div class="qlib ${st}">
      ${st === 'ok' ? `<span><b>Libéré pour conditionnement</b> par ${esc(lib.par || '—')} le ${esc(lib.le ? fmtD(lib.le.slice(0, 10)) : '—')}${lib.motif ? ' · ' + esc(lib.motif) : ''}</span><span class="spacer"></span><button class="btn sm ghost" data-act="q-lib" data-id="${esc(id)}" data-v="">Annuler la libération</button>`
      : st === 'bloque' ? `<span><b>Bloqué</b> par ${esc(lib.par || '—')} le ${esc(lib.le ? fmtD(lib.le.slice(0, 10)) : '—')} · ${esc(lib.motif || 'sans motif')}</span><span class="spacer"></span><button class="btn sm ghost" data-act="q-lib" data-id="${esc(id)}" data-v="">Lever le blocage</button>`
      : `<span>${defs.length || q.micro === 'nok' ? `<b>Attention :</b> ${[defs.length ? defs.length + ' défaut' + (defs.length > 1 ? 's' : '') : '', q.micro === 'nok' ? 'micro non conforme' : ''].filter(Boolean).join(' · ')}` : 'À valider avant la mise en fût ou en canette.'}</span><span class="spacer"></span>
         <span class="in" style="width:auto;min-width:160px"><input id="q-motif-${esc(id)}" placeholder="Motif / remarque" autocomplete="off"></span>
         <button class="btn sm" data-act="q-lib" data-id="${esc(id)}" data-v="bloque">Bloquer</button><button class="btn sm pri" data-act="q-lib" data-id="${esc(id)}" data-v="ok"${q.micro === 'nok' ? ' disabled title="Contrôle micro non conforme"' : ''}>Libérer pour conditionnement</button>`}
    </div>
  </section>`;
}
