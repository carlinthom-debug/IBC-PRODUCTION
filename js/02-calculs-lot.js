/* Production IBC · 02-calculs-lot.js — Calculs d’un lot : volumes, rendement, ALC, coûts */
'use strict';
/* ====================================================================== calculs d'un lot */
function calc(l) {
  const o = {}, p = P(); let vt = 0, vtd = 0, dv = 0, mt = 0, dm = 0, gkt = 0, ext = 0, mat = 0, rdW = 0, rdV = 0; const chaud = [];
  (l.batches || []).forEach((b, i) => {
    const pr = b.proc || {};
    const gkg = sum(b.grains, x => x.q), pv = num(pr.pb_vol), d = num(pr.pb_d);
    const pertes = num(b.pertes) ?? num(p.pertes) ?? 0;
    const vfv = num(b.vfv) ?? (pv ? pv + (num(b.ajout) || 0) - pertes : null);
    const pl = d ? plato(d) : null, ex = (pv && d) ? pv * d * 0.998203 * pl / 100 : null;
    const cost = k => sum(b[k], x => (num(x.q) || 0) * (num(x.pu) || 0));
    const hk = sum(b.boil, x => x.q) + sum(b.wp, x => x.q);
    const hf = sum(b.boil, x => (num(x.q) || 0) * hopF(x.n)) + sum(b.wp, x => (num(x.q) || 0) * hopF(x.n));
    Object.assign(o, {
      [`b${i}.gkg`]: gkg, [`b${i}.gcost`]: cost('grains'), [`b${i}.hkg`]: hk, [`b${i}.hcost`]: cost('boil') + cost('wp'),
      [`b${i}.boilkg`]: sum(b.boil, x => x.q), [`b${i}.wpkg`]: sum(b.wp, x => x.q), [`b${i}.ocost`]: cost('autres'),
      [`b${i}.ratio`]: num(pr.mash_vol) && gkg ? pr.mash_vol / gkg : null, [`b${i}.plato`]: pl, [`b${i}.extrait`]: ex,
      [`b${i}.rdt`]: ex && gkg ? ex / gkg : null, [`b${i}.vfv`]: vfv, [`b${i}.ibu`]: ibuEbc(b.boil, b.grains, vfv || pv, d, b.wp, recOfLot(l)?.cible?.hs_min).ibu, [`b${i}.ebc`]: ibuEbc(b.boil, b.grains, vfv || pv, d).ebc, [`b${i}.dil`]: dilution(pv, d, num(recOfLot(l)?.cible?.og)), [`b${i}.dsucre`]: num(b.sucre) && pv && d ? d + num(b.sucre) * 384 / pv / 1000 : null, [`b${i}.chaud`]: vfv ? hf * 1000 / vfv : null,
      [`b${i}.sels`]: sum(Object.values(b.eau?.sels || {}), x => x), [`b${i}.so4cl`]: (num(b.eau?.profil?.SO4) && num(b.eau?.profil?.Cl)) ? b.eau.profil.SO4 / b.eau.profil.Cl : null,
    });
    o[`b${i}.mat`] = o[`b${i}.gcost`] + o[`b${i}.hcost`] + o[`b${i}.ocost`]; mat += o[`b${i}.mat`];
    const dfv = num(b.di) ?? d; /* DI entonnée (après eau d'ajout), sinon densité du moût */
    if (vfv) { vt += vfv; if (dfv) { dv += dfv * vfv; vtd += vfv; } }
    if (pv && d) { mt += pv; dm += d * pv; }
    gkt += gkg; if (ex) ext += ex; if (ex && gkg) { rdW += (ex / gkg) * pv; rdV += pv; } if (o[`b${i}.chaud`] !== null) chaud.push(o[`b${i}.chaud`]);
  });
  const dhc = sum(l.dh, x => (num(x.q) || 0) * (num(x.pu) || 0)), yc = sum(l.levures, x => (num(x.q) || 0) * (num(x.pu) || 0));
  o.dhkg = sum(l.dh, x => x.q); o.dhcost = dhc; o.ycost = yc; o.her = num(l.coutHerite) || 0;
  o.mat = mat + dhc + yc + o.her;
  o.vfv = vt || null; o.gkg = gkt; o.rdt = rdV ? rdW / rdV : null; /* feuille : SUMPRODUCT(rendement batch ; volume moût) ÷ volume moût */
  const ferm = (l.ferm || []).filter(x => num(x.dens));
  o.di = vtd && dv ? dv / vtd : (mt ? dm / mt : (ferm[0]?.dens ?? null)); /* moyenne pondérée sur les batchs qui ont une densité */
  o.pi = o.di ? plato(o.di) : null;
  o.df = ferm.length ? ferm[ferm.length - 1].dens : null;
  o.pf = o.df ? plato(o.df) : null;
  if (o.pi && o.pf) {
    o.aa = (1 - o.pf / o.pi) * 100; o.er = 0.1808 * o.pi + 0.8192 * o.pf; o.ra = (1 - o.er / o.pi) * 100;
    o.abw = (o.pi - o.er) / (2.0665 - 0.010665 * o.pi); o.abv = o.abw * o.df / 0.791;
  }
  o.alcReel = num(l.qual?.abv) ?? o.abv ?? null;
  o.chaud = chaud.length ? chaud.reduce((a, b) => a + b, 0) / chaud.length : null;
  o.froid = vt ? sum(l.dh, x => (num(x.q) || 0) * hopF(x.n)) * 1000 / vt : null;
  o.dose = (o.chaud ?? 0) + (o.froid ?? 0) || null;
  // conditionnement & coûts
  const q = l.cond?.q || {}; let vol = 0, emb = 0;
  for (const fm of fmts()) { const n = num(q[fm.k]); if (!n) continue; vol += n * fm.per * fm.vol; emb += n * fm.per * ((num(fm.pu) || 0) + (num(p.etiq) || 0) * fm.etiq); }
  o.volCond = vol || null; o.emb = emb;
  o.alcDroits = num(l.qual?.abv) || num(l.alc) || 0;
  o.droits = vol && o.alcDroits ? vol * (num(p.accise) || 0) * o.alcDroits / 100 : 0;
  o.brut = vol ? o.mat / vol : null; o.hthd = vol ? (o.mat + emb) / vol : null; o.htdi = vol ? (o.mat + o.droits + emb) / vol : null;
  o.freintes = vol && vt ? (vt - vol) / vt : null;
  o.units = {};
  for (const fm of fmts()) {
    if (fm.k === 'vrac' || !vol) continue;
    const c = fm.vol * (o.brut + o.droits / vol) + (num(fm.pu) || 0) + (num(p.etiq) || 0) * fm.etiq;
    const pv = num(l.pv?.[fm.k]); o.units[fm.k] = { c, pv, m: pv ? pv - c : null, mp: pv ? (pv - c) / pv : null };
  }
  o.miss = 0;
  const chk = (arr) => (arr || []).forEach(x => { if (x.n && !num(x.pu)) o.miss++; });
  (l.batches || []).forEach(b => ['grains', 'boil', 'wp', 'autres'].forEach(k => chk(b[k]))); chk(l.dh); chk(l.levures);
  return o;
}
function margeCls(fam, mp) {
  if (num(mp) === null) return '';
  const p = P(), v = fam === 'fut' ? [p.margeFutVert ?? .5, p.margeFutRouge ?? .3] : [p.margeCdtVert ?? .4, p.margeCdtRouge ?? .25];
  return mp >= v[0] ? 'm-good' : mp < v[1] ? 'm-bad' : 'm-warn';
}
