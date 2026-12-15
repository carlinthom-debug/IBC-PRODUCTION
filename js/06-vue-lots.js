/* Production IBC · 06-vue-lots.js — Vue Lots */
'use strict';
/* ====================================================================== vue LOTS */
const lotsFiltered = () => lotsSorted().filter(([, l]) => (!S.stat || l.statut === S.stat) && (!S.q || normN(l.lot + ' ' + l.recette).includes(normN(S.q))));
const lotRows = ls => ls.map(([id, l]) => `<button class="li" data-act="sel" data-id="${esc(id)}" aria-current="${id === S.sel}"><span class="lot">${esc(l.lot)}</span><span class="nm">${bdot(beerCol(l.recette))}${esc(l.recette || '—')}<br><span class="dt">${fmtD(l.date)}${lotCuve(id) ? ' · ' + esc(lotCuve(id)) : ''}</span></span><span class="pill ${statCls(l.statut)}">${esc(l.statut || '')}</span>${['En fermentation', 'Conditionné'].includes(l.statut) && qualState(l) !== 'ok' ? `<span class="qdot ${qualState(l)}" title="${qualState(l) === 'bloque' ? 'Qualité bloquée' : 'Qualité à valider'}"></span>` : ''}</button>`).join('') || '<div class="empty">Aucun lot ne correspond.</div>';
function vLots() {
  const ls = lotsFiltered();
  if (!S.sel || !S.lots[S.sel]) S.sel = ls[0]?.[0] || null;
  const narrow = window.innerWidth < 980;
  const list = `<div style="display:flex;flex-direction:column;gap:10px;min-width:0">
    <div class="row"><span class="in" style="flex:1;min-width:160px"><input id="lotq" placeholder="Chercher un lot, une recette" value="${esc(S.q)}" autocomplete="off"></span>${isAdmin() ? '<button class="btn" data-act="csv-lots">Exporter</button>' : ''}<button class="btn${S.trace ? ' pri' : ''}" data-act="trace" aria-pressed="${!!S.trace}">Traçabilité</button></div>
    <div class="chips">${['', 'En brassage', 'En fermentation', 'Conditionné', 'Terminé'].map(s => `<button class="chip" data-act="stat" data-s="${esc(s)}" aria-pressed="${S.stat === s}">${s || 'Tous'}</button>`).join('')}</div>
    <div class="list" id="lotlist">${lotRows(ls)}</div></div>`;
  if (S.trace) return `<h2>Lots</h2>` + vTrace() + (narrow ? list : `<div class="grid2" style="grid-template-columns:minmax(0,340px) minmax(0,1fr);align-items:start">${list}<div style="display:flex;flex-direction:column;gap:16px;min-width:0">${S.sel ? vLotDetail(S.sel) : ''}</div></div>`);
  if (narrow && S.lotOpen && S.sel) return `<button class="btn ghost" data-act="back">‹ Tous les lots</button>` + vLotDetail(S.sel);
  if (narrow) return `<h2>Lots</h2>` + list;
  return `<h2>Lots</h2><div class="grid2" style="grid-template-columns:minmax(0,340px) minmax(0,1fr);align-items:start">${list}<div style="display:flex;flex-direction:column;gap:16px;min-width:0">${S.sel ? vLotDetail(S.sel) : ''}</div></div>`;
}
/* saisie de la fermentation : onglet Brassage › Fermentation */
function vFermSuivi(id) {
  const l = S.lots[id], c = calc(l);
  const ferm = l.ferm || [];
  return `  <section class="card z-fer"><h3>Fermentation <small>${ferm.length} mesure${ferm.length > 1 ? 's' : ''}</small></h3>
    <div id="chart">${chartFerm(l, c)}</div>${vFermDepart(id)}
    <div class="fields" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr))">
      ${cuveSelect(id, l, fmCuveDefault(id))}
      <label class="fld"><span class="l">Date</span><span class="in"><input id="fm-d" type="date" value="${TODAY}"></span></label>
      <label class="fld"><span class="l">Densité</span><span class="in"><input id="fm-dens" inputmode="decimal" placeholder="1,012"><i>SG</i></span></label>
      <label class="fld"><span class="l">T° cuve</span><span class="in"><input id="fm-t" inputmode="decimal"><i>°C</i></span><span class="hint" id="fm-d20"></span></label>
      <label class="fld"><span class="l">pH</span><span class="in"><input id="fm-ph" inputmode="decimal"></span></label>
      <label class="fld" style="grid-column:span 2"><span class="l">Action / remarque</span><span class="in"><input id="fm-note" placeholder="Dry-hop, purge, cold crash…" autocomplete="off"></span></label>
      <div class="fld" style="justify-content:flex-end"><button class="btn pri" data-act="addferm" data-id="${esc(id)}">Ajouter</button></div>
    </div>
    ${ferm.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th>${lotCuves(l).length > 1 ? '<th>Cuve</th>' : ''}<th class="r">J+</th><th class="r">Densité</th><th class="r">°P</th><th class="r">AA</th><th class="r">T°</th><th class="r">pH</th><th>Remarque</th><th></th></tr></thead><tbody>
      ${ferm.map((m, i) => `<tr><td>${fmtD(m.d)}</td>${lotCuves(l).length > 1 ? `<td>${esc(cuveOf(l, m))}</td>` : ''}<td class="num">${m.d && l.date ? diffD(m.d, l.date) : '—'}</td><td class="num">${sg(m.dens)}</td><td class="num">${m.dens ? f(plato(m.dens), 1) : '—'}</td><td class="num">${m.dens && c.pi ? f((1 - plato(m.dens) / c.pi) * 100, 0) + ' %' : '—'}</td><td class="num">${f(m.t, 1)}</td><td class="num">${f(m.ph, 2)}</td><td style="white-space:normal;min-width:140px">${esc(m.note || '')}</td><td><button class="x" data-act="delferm" data-id="${esc(id)}" data-i="${i}" aria-label="Supprimer la mesure">×</button></td></tr>`).join('')}
    </tbody></table></div>` : ''}
    <div class="kpis">${kp('Atténuation app.', 'aa', 'f0', '%')}${kp('Extrait réel', 'er', 'f1', '°P')}${kp('ALC calculé', 'abv', 'f2', '% vol')}${kp('Dosage houblon', 'dose', 'f1', 'g/L')}</div>
  </section>
  <section class="card z-fer"><h3>Suivi du pH <small>du brassage à la fin de fermentation</small></h3>${vPhTable(l)}</section>
`;
}
/* saisie qualité, conditionnement et notes : onglet Brassage › Qualité et conditionnement */
function vLotFin(id) {
  const l = S.lots[id], k = ['lot', id], c = calc(l);
  return `  ${vQualite(id)}
  <section class="card z-cnd"><h3>Conditionnement<span class="cost"> et marges</span> ${qualState(l) !== 'ok' ? '<span class="badge warn">qualité non libérée</span>' : ''}</h3>
    <div class="fields">${fld(k, 'cond.date', 'Date de conditionnement', '', 'd')}${fld(k, 'cond.ddm', 'DDM', '', 'd')}<span class="cost" style="display:contents">${fld(k, 'coutHerite', 'Coût repris d’un autre lot', '€', 'n', '', true)}</span></div>
    <div class="tbl-wrap"><table><thead><tr><th>Format</th><th class="r">Quantité</th><th class="r">Volume</th><th class="r cost">Coût unitaire</th><th class="r cost">PV HT</th><th class="r cost">Marge</th></tr></thead><tbody>
    ${fmts().map(fm => { const u = c.units[fm.k] || {}; const q = l.cond?.q?.[fm.k];
      return `<tr><td>${esc(fm.label)}</td>
      <td class="r"><span class="in" style="min-height:36px;width:88px;margin-left:auto"><input inputmode="decimal" data-k="lot|${id}|cond.q.${fm.k}" data-t="n" data-rr="1" value="${q == null ? '' : String(q).replace('.', ',')}" aria-label="Quantité ${esc(fm.label)}" style="padding:5px 8px;text-align:right"></span></td>
      <td class="num">${q ? f(q * fm.per * fm.vol, 0) + ' L' : '—'}</td><td class="num cost">${fm.k === 'vrac' ? '—' : eur(u.c)}</td>
      <td class="r cost">${fm.k === 'vrac' ? '—' : `<span class="in" style="min-height:36px;width:88px;margin-left:auto"><input inputmode="decimal" data-k="lot|${id}|pv.${fm.k}" data-t="n" data-rr="1" value="${l.pv?.[fm.k] == null ? '' : String(l.pv[fm.k]).replace('.', ',')}" aria-label="Prix de vente ${esc(fm.label)}" style="padding:5px 8px;text-align:right"></span>`}</td>
      <td class="r cost">${u.m != null ? `<span class="badge ${margeCls(fm.fam, u.mp)}">${eur(u.m)} · ${pct(u.mp)}</span>` : '—'}</td></tr>`; }).join('')}
    </tbody></table></div>
    <div class="kpis">${kp('Coût matière', 'mat', 'eur0')}${kp('Droits d’accise', 'droits', 'eur0')}${kp('Emballage', 'emb', 'eur0')}${kp('Freintes', 'freintes', 'pct')}</div>
    <div class="note cost">Coût unitaire = volume × (coût matière/L + droits/L) + contenant + étiquette. Couleur de la marge selon les seuils du volet Coûts.</div>
  </section>
  <section class="card"><h3>Notes</h3><textarea data-k="lot|${id}|notes" data-t="s" aria-label="Notes">${esc(l.notes || '')}</textarea>
    <div class="row"><span class="note">Lot créé depuis ${esc(l.src === 'PROD_2026' ? 'le fichier PROD_2026' : 'l’application')}.</span><span class="spacer"></span>
    ${S.confirm?.type === 'dellot' && S.confirm.id === id ? `<span class="warnbox">Supprimer définitivement ${esc(l.lot)} ?</span><button class="btn sm" data-act="cancelc">Annuler</button><button class="btn sm pri" data-act="okc">Supprimer</button>` : (S.role === 'assistant' ? '' : `<button class="btn ghost sm" data-act="dellot" data-id="${esc(id)}">Supprimer le lot</button>`)}</div></section>`;
}
/* ajout d'une tâche au lot : elle s'inscrit au planning de la cuve et dans To-do, attribuée à la personne connectée */
function vLotTaskBar(id, l, cs) {
  const cuves = [...new Set([...cs.map(x => x.cuve), ...(l.cuve ? [l.cuve] : [])])].filter(c => S.plan[c]);
  const opts = cuves.length ? cuves : activeCuveConfigs().map(c => c.id).filter(c => S.plan[c]);
  if (!opts.length) return '';
  const me = meAgent();
  return `<div class="lot-add"><div class="fields" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr))">
    <label class="fld"><span class="l">Cuve</span><span class="in"><select id="ladd-c">${opts.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></span></label>
    <label class="fld"><span class="l">Tâche</span><span class="in"><select id="ladd-k">${CODES.map(([k, t]) => `<option value="${esc(k)}">${esc(codeTxt(k))} · ${esc(t)}</option>`).join('')}</select></span></label>
    <label class="fld"><span class="l">Date</span><span class="in"><input type="date" id="ladd-d" value="${TODAY}"></span></label>
    <label class="fld"><span class="l">Attribuée à</span><span class="in"><select id="ladd-a"><option value="">Personne</option>${equipe().map(a => `<option value="${esc(a.id)}"${me?.id === a.id ? ' selected' : ''}>${esc(a.nom)}</option>`).join('')}</select></span></label>
    <div class="fld" style="justify-content:flex-end"><button class="btn pri" data-act="lot-addstep" data-id="${esc(id)}">+ Ajouter la tâche</button></div></div></div>`;
}
/* onglet Lots : récapitulatif condensé du brassin, en lecture */
function vLotDetail(id) {
  const l = S.lots[id], c = calc(l), bs = (l.batches || []).slice(0, l.nb || 1), ferm = (l.ferm || []).filter(m => m && (m.d || m.dens != null || m.note));
  const kg = v => v == null ? '' : f(v, v < 10 ? 2 : 0);
  const agg = (arr) => { const m = new Map(); for (const x of arr) if (x?.n) { const q = num(x.q) || 0; m.set(x.n, (m.get(x.n) || 0) + q); } return [...m].map(([n, q]) => `${esc(n)} <b>${kg(q)}</b>`).join(' · ') || '—'; };
  const all = key => bs.flatMap(b => b?.[key] || []);
  const P = (b, key) => num(b?.proc?.[key]);
  const last = [...ferm].filter(m => m.d).sort((x, y) => x.d.localeCompare(y.d)).pop();
  const qs = qualState(l), q = l.qual || {};
  const cs = cyclesOfLot(id);
  const lfs = ingLines(l).filter(x => x.lf);
  const row = (lab, val) => `<tr><th>${lab}</th><td>${val}</td></tr>`;
  return `<section class="card recap"><div class="row"><h2 style="font-size:24px">${bdot(beerCol(l.recette), 1)}${esc(l.lot)} <span class="sub" style="font-family:var(--f-body);font-size:15px">${esc(l.recette || '')} · brassé le ${fmtD(l.date)}${lotCuve(id) ? ' · ' + esc(lotCuve(id)) : ''}${l.brasseur ? ' · ' + esc(l.brasseur) : ''}</span></h2><span class="spacer"></span>
      <span class="pill ${statCls(l.statut)}">${esc(l.statut || '—')}</span>
      <button class="btn sm" data-act="open" data-id="${esc(id)}">Saisie brassage</button><button class="btn sm" data-act="lot-edit" data-id="${esc(id)}" data-t="ferm">Fermentation</button><button class="btn sm" data-act="lot-edit" data-id="${esc(id)}" data-t="qc">Qualité · conditionnement</button></div>
    <div class="kpis">${kp('DI', 'di', 'sg')}${kp('DF', 'df', 'sg')}${kp('ALC', 'alcReel', 'f1', '% vol')}${kp('Atténuation', 'aa', 'f0', '%')}${kp('Vol. FV', 'vfv', 'f0', 'L')}${kp('Vol. conditionné', 'volCond', 'f0', 'L')}${kp('Coût matière', 'mat', 'eur0')}${kp('€ / L HTDI', 'htdi', 'f2')}</div>
  </section>
  <div class="recap-grid">
    <section class="card z-brw"><h3>Brassage <small>${bs.length} batch${bs.length > 1 ? 's' : ''}</small></h3>
      <div class="tbl-wrap"><table class="tight"><thead><tr><th>Batch</th><th class="r">Vol.</th><th class="r">Densité</th><th class="r">Empâtage</th><th class="r">pH emp.</th><th class="r">Ébull.</th><th class="r">Hop-stand</th></tr></thead><tbody>
      ${bs.map((b, i) => `<tr><td>${i + 1}</td><td class="num">${P(b, 'pb_vol') != null ? f(P(b, 'pb_vol'), 0) + ' L' : '—'}</td><td class="num">${sg(P(b, 'pb_d'))}</td><td class="num">${P(b, 'mash_t') != null ? f(P(b, 'mash_t'), 1) + ' °C' : '—'}${P(b, 'mash_dur') != null ? ' · ' + f(P(b, 'mash_dur'), 0) + ' min' : ''}</td><td class="num">${P(b, 'mash_ph') != null ? f(P(b, 'mash_ph'), 2) : '—'}</td><td class="num">${P(b, 'boil_dur') != null ? f(P(b, 'boil_dur'), 0) + ' min' : '—'}</td><td class="num">${P(b, 'hs_min') != null ? f(P(b, 'hs_min'), 0) + ' min' : '—'}${P(b, 'hs_t') != null ? ' · ' + f(P(b, 'hs_t'), 1) + ' °C' : ''}</td></tr>`).join('')}
      </tbody></table></div></section>
    <section class="card z-cer"><h3>Ingrédients <small>total du lot</small></h3><table class="tight kv"><tbody>
      ${row('Céréales', agg(all('grains')))}${row('Houblons à chaud', agg([...all('boil'), ...all('wp')]))}${row('Dry-hop', agg(l.dh || []))}${row('Levure', agg(l.levures || []))}${all('autres').length ? row('Autres', agg(all('autres'))) : ''}
      ${lfs.length ? row('Lots fournisseurs', lfs.map(x => `${esc(x.n)} <b>${esc(x.lf)}</b>`).join(' · ')) : ''}
    </tbody></table></section>
    <section class="card z-fer"><h3>Fermentation <small>${ferm.length} mesure${ferm.length > 1 ? 's' : ''}</small></h3>
      <table class="tight kv"><tbody>${row('Dernière mesure', last ? `${fmtD(last.d)}${last.dens != null ? ' · ' + sg(num(last.dens)) : ''}${last.t != null ? ' · ' + f(num(last.t), 1) + ' °C' : ''}${last.ph != null ? ' · pH ' + f(num(last.ph), 2) : ''}${last.note ? ' · ' + esc(last.note) : ''}` : '—')}
      ${row('Durée', last && l.date ? 'J+' + diffD(last.d, l.date) : '—')}</tbody></table>
      <div class="mini-chart" id="chart">${chartFerm(l, c)}</div></section>
    <section class="card z-pln"><h3>Planning et tâches</h3>${vLotTaskBar(id, l, cs)}${cs.length ? `<div class="chips">${cs.map(({ cuve, c: cy }) => `<button class="chip" data-act="lot-goplan" data-c="${esc(cuve)}" data-d="${cy.start}">${esc(cuve)} · ${fmtD(cy.start).slice(0, 5)} → ${fmtD(cy.end).slice(0, 5)}</button>`).join('')}</div>
      <div class="note">${cs.map(({ cuve, c: cy }) => planDates(cuve, cy).map(x => `${fmtD(x.d).slice(0, 5)} ${x.codes.map(codeTxt).join('/')}`).join(' · ')).join('<br>')}</div>` : '<div class="note">Pas encore au planning.</div>'}</section>
    <section class="card z-qa"><h3><button class="lnkh" data-act="lot-edit" data-id="${esc(id)}" data-t="qc" title="Ouvrir la fiche qualité dans Brassage">Qualité ›</button></h3><table class="tight kv"><tbody>
      ${row('Libération', qs === 'ok' ? `<button class="badge ok lnkb" data-act="lot-edit" data-id="${esc(id)}" data-t="qc" title="Ouvrir la fiche qualité dans Brassage">libéré</button>${q.lib?.par ? ' par ' + esc(q.lib.par) : ''}${q.lib?.le ? ' le ' + fmtD(q.lib.le) : ''}` : qs === 'bloque' ? `<button class="badge bad lnkb" data-act="lot-edit" data-id="${esc(id)}" data-t="qc" title="Ouvrir la fiche qualité dans Brassage">bloqué</button>${q.lib?.motif ? ' · ' + esc(q.lib.motif) : ''}` : `<button class="badge warn lnkb" data-act="lot-edit" data-id="${esc(id)}" data-t="qc" title="Ouvrir la fiche qualité dans Brassage">à valider ›</button>`)}
      ${row('Analyses', [['abv', 'ALC', '% vol'], ['ph', 'pH', ''], ['co2', 'CO₂', 'g/L'], ['o2', 'O₂', 'ppb'], ['turb', 'Turbidité', 'EBC']].filter(([k2]) => num(q[k2]) != null).map(([k2, lab, u]) => `${lab} <b>${f(num(q[k2]), 2)}</b>${u ? ' ' + u : ''}`).join(' · ') || '—')}
      ${q.deg?.global ? row('Dégustation', esc(String(q.deg.global)) + (q.deg.com ? ' · ' + esc(q.deg.com) : '')) : ''}
    </tbody></table></section>
    <section class="card z-cnd"><h3>Conditionnement</h3><table class="tight kv"><tbody>
      ${row('Formats', esc(condTxt(l)))}${l.cond?.ddm ? row('DDM', fmtD(l.cond.ddm)) : ''}
      <tr class="cost"><th>Droits · emballage</th><td><span data-calc="droits" data-f="eur0">—</span> · <span data-calc="emb" data-f="eur0">—</span></td></tr>
    </tbody></table></section>
    ${l.notes ? `<section class="card span-all"><h3>Notes</h3><div class="note" style="white-space:pre-wrap">${esc(l.notes)}</div></section>` : ''}
  </div>`;
}
function chartFermV1(l, c) {
  const pts = []; if (l.date && c.di) pts.push({ d: l.date, dens: c.di, di: true });
  for (const m of l.ferm || []) if (m.d) pts.push({ d: m.d, dens: num(m.dens), t: num(m.t) });
  const dd = pts.filter(p => p.dens); if (!dd.length) return `<div class="empty">La courbe apparaîtra dès la première densité saisie. La DI du lot sert de point de départ.</div>`;
  const W = 680, H = 230, L = 52, R = 44, T = 14, B = 30;
  const xs = pts.map(p => parseD(p.d).getTime()); let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x1 - x0 < 4 * 864e5) x1 = x0 + 4 * 864e5;
  const ds = dd.map(p => p.dens); let y0 = Math.floor((Math.min(...ds) - .004) * 200) / 200, y1 = Math.ceil((Math.max(...ds) + .004) * 200) / 200;
  const ts = pts.filter(p => p.t != null).map(p => p.t); const t1 = Math.max(25, ...ts);
  const X = t => L + (t - x0) / (x1 - x0) * (W - L - R), Y = v => T + (y1 - v) / (y1 - y0) * (H - T - B), YT = v => T + (t1 - v) / t1 * (H - T - B);
  let g = '';
  const nY = 5; for (let i = 0; i <= nY; i++) { const v = y0 + (y1 - y0) * i / nY; g += `<line class="gl" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(3).replace('.', ',')}</text>`; }
  const days = Math.round((x1 - x0) / 864e5), step = Math.max(1, Math.ceil(days / 8));
  for (let k = 0; k <= days; k += step) { const t = x0 + k * 864e5; const d = new Date(t); g += `<text x="${X(t)}" y="${H - 10}" text-anchor="middle">${pad(d.getDate())}/${pad(d.getMonth() + 1)}</text>`; }
  if (ts.length) for (let v = 0; v <= t1; v += 5) g += `<text x="${W - R + 6}" y="${YT(v) + 4}">${v}°</text>`;
  const line = dd.map((p, i) => `${i ? 'L' : 'M'}${X(parseD(p.d).getTime()).toFixed(1)},${Y(p.dens).toFixed(1)}`).join('');
  const tl = pts.filter(p => p.t != null).map((p, i) => `${i ? 'L' : 'M'}${X(parseD(p.d).getTime()).toFixed(1)},${YT(p.t).toFixed(1)}`).join('');
  const dots = dd.map(p => p.di ? `<path d="M${X(parseD(p.d).getTime())},${Y(p.dens) - 7}l7,7l-7,7l-7,-7z" fill="var(--bad)"><title>DI ${sg(p.dens)}</title></path>` : `<circle cx="${X(parseD(p.d).getTime())}" cy="${Y(p.dens)}" r="3.5" fill="var(--c-cc)"><title>${fmtD(p.d)} : ${sg(p.dens)}</title></circle>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Cinétique de fermentation : densité et température">
    ${g}<path d="${line}" fill="none" stroke="var(--c-cc)" stroke-width="2.2"/>${tl ? `<path d="${tl}" fill="none" stroke="var(--copper)" stroke-width="1.6" stroke-dasharray="5 4"/>` : ''}${dots}</svg>
    <div class="legend"><span><b style="color:var(--bad)">◆</b> DI du lot</span><span><b style="color:var(--c-cc)">●</b> Densité</span>${tl ? '<span><b style="color:var(--copper)">- -</b> T° cuve (axe droit)</span>' : ''}</div>`;
}
