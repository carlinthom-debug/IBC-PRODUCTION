/* Production IBC · tests-formules.js — vérification des formules (page /tests.html). Chaque test compare l'application à une valeur
   indépendante (table ou formule publiée) ou à une valeur de référence figée : si une formule change sans le vouloir, le test passe au rouge. */
'use strict';
const T_CAT = { grains: [{ n: 'Pils test', ebc: 3.5, p: 0.9 }, { n: 'Munich test', ebc: 20, p: 1.1 }], houblons: [{ n: 'Houblon test', aa: 10, p: 25 }], levures: [{ n: 'Levure test', p: 120, att: 80 }], autres: [], cuves: [], equipe: [], formats: [], params: { accise: 4.12, pertes: 100, etiq: 0.15 } };
const T_REC = { nom: 'Recette test', style: 'Test', alc: 5.3, volBatch: 2000, grains: [{ n: 'Pils test', q: 380 }, { n: 'Munich test', q: 40 }], boil: [{ n: 'Houblon test', q: 2, t: 60 }], wp: [{ n: 'Houblon test', q: 3, t: 85 }], dh: [{ n: 'Houblon test', q: 6, j: 5 }], levures: [{ n: 'Levure test', q: 1 }], autres: [], cible: { og: 1.050, fg: 1.010 }, eau: { vol: 2500, osm: 0.5, sels: { CaSO4: 300, CaCl2: 200 } } };
const T_LOT = { lot: 'T001', recette: 'Recette test', date: '2026-01-15', statut: 'Terminé', nb: 1, alc: 5.3, batches: [{ grains: [{ n: 'Pils test', q: 380, pu: 0.9 }, { n: 'Munich test', q: 40, pu: 1.1 }], boil: [{ n: 'Houblon test', q: 2, pu: 25 }], wp: [{ n: 'Houblon test', q: 3, pu: 25 }], levures: [], autres: [], proc: { pb_vol: 2000, pb_d: 1.050 } }], dh: [{ n: 'Houblon test', q: 6, pu: 25 }], ferm: [{ d: '2026-01-15', dens: 1.050 }, { d: '2026-01-25', dens: 1.010 }], levures: [{ n: 'Levure test', q: 1, pu: 120 }], cond: {}, pv: {}, qual: {} };
const near = (a, b, tol) => typeof a === 'number' && Math.abs(a - b) <= tol;
function tinseth(kgHop, aa, min, volL, og) { return 1.65 * Math.pow(0.000125, og - 1) * (1 - Math.exp(-0.04 * min)) / 4.15 * (aa / 100) * kgHop * 1e6 / volL; }
function moreyEBC(list, volL) { const mcu = list.reduce((s, [kg, ebc]) => s + kg * 2.20462 * ((ebc * 0.508 + 0.76) / 1.3546) / (volL / 3.78541), 0); return 1.4922 * Math.pow(mcu, 0.6859) * 1.97; }
/* comparaison profonde avec tolérance relative, pour les valeurs figées */
function same(a, b, path = '') {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)) ? '' : `${path} : ${a} au lieu de ${b}`;
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const e = same(a[k], b[k], path + '.' + k); if (e) return e; } return ''; }
  return a === b ? '' : `${path} : ${JSON.stringify(a)} au lieu de ${JSON.stringify(b)}`;
}
/* valeurs de référence figées le 15/12/2026 (recette et lot types ci-dessus) ; à régénérer seulement si une formule est changée volontairement */
const GOLD = {"rec":{"grains.q":420,"grains.c":386,"boil.q":2,"boil.c":50,"wp.q":3,"wp.c":75,"dh.q":6,"dh.c":150,"levures.q":1,"levures.c":120,"autres.q":0,"autres.c":0,"mat":781,"chaud":2.6315789473684212,"froid":3.1578947368421053,"dose":5.7894736842105265,"matL":0.4110526315789474,"droitsL":0.21836,"pb":2000,"vfvR":1900,"rdtReq":0.6175054700263751,"rdtUse":null,"attUse":null,"ogEst":null,"attReq":0.7931255184699332,"fgEst":null,"abv":5.3057766503314365,"ibuSt":32.07866282004914,"ebcSt":8.30233330392446,"ogUsed":1.05,"rdtFrom":null,"attFrom":null,"ibu":32.07866282004914,"ebc":8.30233330392446,"miss":0},"auto":{"cible.rdt":null,"cible.og":1.05,"cible.att":null,"cible.fg":1.01,"alc":5.3,"cible.ibu":32,"cible.ebc":8,"cible.dose_chaud":2.63,"cible.dose_froid":3.16},"eau":{"Ca":108.89345918530613,"Mg":1.3,"Na":3.65,"Cl":48.88567444391538,"SO4":71.3524307370622,"HCO3":207.4},"lot":{"b0.gkg":420,"b0.gcost":386,"b0.hkg":5,"b0.hcost":125,"b0.boilkg":2,"b0.wpkg":3,"b0.ocost":0,"b0.ratio":null,"b0.plato":12.372342500000002,"b0.extrait":259.35229741107753,"b0.rdt":0.6175054700263751,"b0.vfv":1900,"b0.ibu":39.87689645577205,"b0.ebc":8.30233330392446,"b0.dil":null,"b0.dsucre":null,"b0.chaud":2.6315789473684212,"b0.sels":0,"b0.so4cl":null,"b0.mat":511,"dhkg":6,"dhcost":150,"ycost":120,"her":0,"mat":781,"vfv":1900,"gkg":420,"rdt":0.6175054700263751,"di":1.05,"pi":12.372342500000002,"df":1.01,"pf":2.559521939999911,"aa":79.31255184699332,"er":4.333679897247928,"ra":64.97284247305693,"abw":4.155316168724918,"abv":5.3057766503314365,"alcReel":5.3057766503314365,"chaud":2.6315789473684212,"froid":3.1578947368421053,"dose":5.7894736842105265,"volCond":null,"emb":0,"alcDroits":5.3,"droits":0,"brut":null,"hthd":null,"htdi":null,"freintes":null,"units":{},"miss":0}};
function runTests() {
  EAU_NET = null; REFS = null; /* ni relevé d'eau ni historique de l'appareil : mêmes résultats partout */
  S.cat = JSON.parse(JSON.stringify(T_CAT)); indexCat(); S.rec = { 'recette-test': JSON.parse(JSON.stringify(T_REC)) }; S.lots = { T001: JSON.parse(JSON.stringify(T_LOT)) };
  const r = S.rec['recette-test'], out = [];
  const t = (groupe, nom, ok, detail) => out.push({ groupe, nom, ok: !!ok, detail });
  /* densité ↔ °Plato : table ASBC (1,040 → 10,0 ; 1,048 → 11,9 ; 1,060 → 14,7 ; 1,080 → 19,3) */
  for (const [d, p] of [[1.000, 0], [1.040, 10.0], [1.048, 11.9], [1.060, 14.7], [1.080, 19.3]]) t('Densité', `°P de ${d.toFixed(3)} ≈ ${p}`, near(plato(d), p, 0.1), f(plato(d), 2) + ' °P');
  /* ALC par Balling : 1,050 → 1,010 donne ≈ 5,2 % vol (repère des calculateurs courants 5,1–5,3) */
  const bl = balling(1.050, 1.010); t('Alcool', 'ALC 1,050 → 1,010 entre 5,1 et 5,4 % vol', bl && bl.abv >= 5.1 && bl.abv <= 5.4, bl ? f(bl.abv, 2) + ' %' : '—');
  t('Alcool', 'Atténuation apparente 1,050 → 1,010 ≈ 79–80 %', bl && near(bl.aa, 0.795, 0.01), bl ? f(bl.aa * 100, 1) + ' %' : '—');
  /* IBU de Tinseth, recalculé ici indépendamment (ébullition seule) */
  const ie = ibuEbc([{ n: 'Houblon test', q: 2, t: 60 }], [], 1900, 1.050, [], 20), ib = tinseth(2, 10, 60, 1900, 1.050);
  t('Amertume', `IBU Tinseth (2 kg à 10 %, 60 min, 1 900 L) = ${f(ib, 1)}`, near(ie.ibu, ib, 0.01), f(ie.ibu, 2));
  /* couleur de Morey, recalculée ici */
  const ec = ibuEbc([], [{ n: 'Pils test', q: 380 }, { n: 'Munich test', q: 40 }], 1900, 1.050, [], 20), mo = moreyEBC([[380, 3.5], [40, 20]], 1900);
  t('Couleur', `EBC Morey = ${f(mo, 2)}`, near(ec.ebc, mo, 0.01), f(ec.ebc, 2));
  /* eau : 1 g/L de gypse CaSO4·2H2O apporte 232,8 mg/L de Ca et 557,9 mg/L de SO4 (masses molaires) */
  const ea = eauAttendue({ eau: { vol: 100, osm: 1, sels: { CaSO4: 100 } } });
  t('Eau', 'Gypse 1 g/L → Ca 232,8 mg/L', near(ea.Ca, 232.8, 0.2), f(ea.Ca, 1)); t('Eau', 'Gypse 1 g/L → SO₄ 557,9 mg/L', near(ea.SO4, 557.9, 0.3), f(ea.SO4, 1));
  const eb = eauAttendue({ eau: { vol: 100, osm: 1, sels: { CaCl2: 100 } } }); t('Eau', 'CaCl₂·2H₂O 1 g/L → Cl 482,3 mg/L', near(eb.Cl, 482.3, 0.3), f(eb.Cl, 1));
  const er = eauRes(), eh = eauAttendue({ eau: { vol: 100, osm: 0.5 } }); t('Eau', '50 % d’osmose divise le réseau par 2', near(eh.Ca, er.Ca / 2, 1e-6) && near(eh.HCO3, er.HCO3 / 2, 1e-6), `Ca ${f(eh.Ca, 1)} / ${f(er.Ca, 1)}`);
  /* dilution : 1 000 L à 1,060 ramenés à 1,050 → 200 L d'eau */
  const dl = dilution(1000, 1.060, 1.050); t('Dilution', '1 000 L à 1,060 → 1,050 : 200 L d’eau', near(dl, 200, 0.5), f(dl, 1) + ' L');
  /* lecture des bons de livraison et factures (27-lecture-documents.js), sur du texte en colonnes */
  if (typeof docParse === 'function') {
    const cat0 = S.cat; S.cat = { grains: [{ n: 'Vienna - Best' }, { n: 'Caramunich Type 2 - Weyermann' }], houblons: [{ n: 'Citra T90' }], levures: [], autres: [] };
    const bl = docParse(docRowsFromText(['MALTERIE TEST SAS', 'Bon de livraison N° BL-77 du 14/12/2026', 'Échéance : 30/01/2027', '', 'Désignation                  Lot        DDM       Qté   Unité', 'MALT VIENNA BEST SAC 25KG    L26-1      11/2027   40    SAC', 'CARAMUNICH TYPE III 25 KG    C-9        10/2027   2     SAC', 'Total colis : 42'].join('\n')), 'bl');
    t('Documents', 'BL : 2 lignes, sacs de 25 kg convertis (40 sacs → 1 000 kg)', bl.lignes.length === 2 && bl.lignes[0].q === 1000 && bl.lignes[0].lot === 'L26-1' && bl.lignes[0].ddm === '11/2027', bl.lignes.map(l => `${l.n} ${l.q} ${l.u}`).join(' · '));
    t('Documents', 'BL : date du document (pas l’échéance), numéro et fournisseur', bl.d === '2026-12-14' && bl.ref === 'BL-77' && bl.fourn === 'MALTERIE TEST SAS', `${bl.d} · ${bl.ref} · ${bl.fourn}`);
    t('Documents', 'Article inconnu gardé « à rapprocher » (Type III ≠ Type 2)', bl.lignes[1] && bl.lignes[1].ok === false, bl.lignes[1] ? bl.lignes[1].n : '—');
    const fa = docParse(docRowsFromText(['HOUBLONS TEST', 'Facture n° FA-12   Date : 10/12/2026', 'Désignation        Qté    Unité   PU HT     Montant HT', 'Citra T90          25     kg      28,50     71,25', 'Total HT : 71,25 €'].join('\n')), 'facture');
    t('Documents', 'Facture : virgule perdue rattrapée par le montant (25 lu → 2,5 kg)', fa.lignes[0] && fa.lignes[0].q === 2.5 && fa.lignes[0].pu === 28.5, fa.lignes[0] ? `${fa.lignes[0].q} × ${fa.lignes[0].pu}` : '—');
    t('Documents', 'Facture : total HT lu et égal à la somme des lignes', fa.totalHT === 71.25 && Math.abs(fa.somme - 71.25) < 0.01, `${fa.totalHT} / ${fa.somme}`);
    S.cat = { grains: [], houblons: [{ n: 'Mosaic T90' }, { n: 'Citra T90' }, { n: 'Simcoe T90' }], levures: [], autres: [] };
    const ocr = docParse(docRowsFromText('HOP SUPPLY EU\nBordereau 4471 du 05/12/2026\nMosiac T9O  4\nCtira T90 cones  2,5 kg\nSimcoe pellets 5kg lot S-12'), 'bl');
    t('Documents', 'Tolérance : fautes de lecture (« Mosiac T9O », « Ctira ») rapprochées du bon article', ocr.lignes.length === 3 && ocr.lignes.every(l => l.ok) && ocr.lignes[1].n === 'Citra T90' && ocr.ref === '4471', ocr.lignes.map(l => `${l.n} ${l.q}`).join(' · '));
    S.cat = cat0;
  }
  /* valeurs de référence figées : recette et lot types */
  const now = { rec: recCalc(r), auto: recAutoVals(r), eau: eauAttendue(r), lot: calc(S.lots.T001) };
  if (GOLD) for (const k of Object.keys(GOLD)) { const e = same(now[k], GOLD[k], k); t('Référence', `${k} identique à la référence`, !e, e || 'identique'); }
  else t('Référence', 'valeurs de référence absentes', false, 'à générer');
  return { out, now };
}
function showTests() {
  let res; try { res = runTests(); } catch (e) { res = { out: [{ groupe: 'Erreur', nom: String(e && e.stack || e), ok: false, detail: '' }] }; }
  window.__testsResult = res;
  const ko = res.out.filter(x => !x.ok).length;
  document.getElementById('out').innerHTML = `<p class="${ko ? 'ko' : 'ok'}"><b>${ko ? ko + ' test(s) en échec' : 'Tous les tests passent'}</b> · ${res.out.length} vérifications · version ${esc(window.__VERSION__ || '')}</p>
    <table><thead><tr><th></th><th>Groupe</th><th>Vérification</th><th>Obtenu</th></tr></thead><tbody>${res.out.map(x => `<tr class="${x.ok ? 'ok' : 'ko'}"><td>${x.ok ? '✔' : '✘'}</td><td>${esc(x.groupe)}</td><td>${esc(x.nom)}</td><td>${esc(x.detail || '')}</td></tr>`).join('')}</tbody></table>`;
}
