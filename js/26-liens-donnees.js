/* Production IBC · 26-liens-donnees.js — cohérence des données saisies à plusieurs endroits.
   Règle : une information a UNE source ; ailleurs elle est affichée ou recopiée, jamais ressaisie.
     - cuve d'un lot        → source : le planning (la fiche ne la redemande pas quand le lot y est rattaché)
     - date, nb de batchs   → source : la fiche du lot ; le planning est comparé et l'écart signalé
     - recette du lot       → doit exister au catalogue (sinon : pas de consignes, pas de stats, pas de couleur)
     - ALC visé du lot      → copié de la recette à la création ; l'écart avec la recette est affiché
     - eau du batch         → pré-remplie depuis la recette à la création du batch
     - DI du lot            → saisie au brassage ; le suivi de fermentation la reprend comme point de départ
     - statut du lot        → proposé d'après les faits (mesures de fermentation, date de conditionnement) */
'use strict';

/* ---- cuve d'un lot : celle du planning si le lot y est rattaché, sinon celle de la fiche (calcul mis en cache à chaque affichage) */
let LCM = null;
function lotCuve(id) {
  if (!LCM) { LCM = {}; for (const [cid, p] of cuvesSorted()) for (const c of cycles(p)) if (c.lot && !LCM[c.lot]) LCM[c.lot] = cid; }
  return LCM[id] || S.lots[id]?.cuve || '';
}
const lotCuveSrc = id => { lotCuve(id); return LCM[id] ? 'planning' : (S.lots[id]?.cuve ? 'fiche' : ''); };

/* ---- écarts entre la fiche d'un lot, le planning et la recette */
function lotEcarts(id) {
  const l = S.lots[id]; if (!l) return [];
  const out = [], cs = cyclesOfLot(id), c = cs[0]?.c, cuveP = cs[0]?.cuve, r = recOfLot(l), nb = l.nb || 1;
  if (cuveP && l.cuve && l.cuve !== cuveP) out.push({ k: 'cuve', txt: `Cuve de la fiche (${l.cuve}) ≠ planning (${cuveP})`, fix: 'Reprendre la cuve du planning' });
  if (c && l.date && Math.abs(diffD(l.date, c.start)) > 1) out.push({ k: 'date', txt: `Date du lot (${fmtD(l.date)}) ≠ 1er brassage au planning (${fmtD(c.start)})`, fix: 'Reprendre la date du planning' });
  if (c && (c.nb || 1) !== nb) out.push({ k: 'nb', txt: `${nb} batch${nb > 1 ? 's' : ''} sur la fiche, ${c.nb} jour${c.nb > 1 ? 's' : ''} de brassage au planning`, info: 'à corriger là où c’est faux (nombre de batchs ici, ou cases B dans le planning)' });
  if (l.recette && !r) out.push({ k: 'rec', txt: `Recette « ${l.recette} » absente du catalogue : pas de consignes ni de stats`, info: 'choisis une recette existante dans la liste, ou crée-la dans Recettes' });
  if (!l.recette) out.push({ k: 'rec', txt: 'Aucune recette indiquée', info: 'choisis une recette dans la liste' });
  if (r && !['Terminé', 'Annulé'].includes(l.statut) && num(l.alc) !== null && num(r.alc) !== null && Math.abs(l.alc - r.alc) > 0.05) out.push({ k: 'alc', txt: `ALC visé du lot ${f(l.alc, 1)} % ≠ recette ${f(r.alc, 1)} %`, fix: 'Reprendre l’ALC de la recette' });
  if (!cs.length && !['Terminé', 'Annulé', 'Planifié'].includes(l.statut)) out.push({ k: 'plan', txt: 'Lot en cours absent du planning', info: 'place-le au planning depuis « Planning et tâches »' });
  if (l.statut === 'En brassage' && (l.ferm || []).some(m => num(m.dens) !== null)) out.push({ k: 'statut', txt: 'Mesures de fermentation saisies mais statut « En brassage »', fix: 'Passer en fermentation', v: 'En fermentation' });
  if (['En brassage', 'En fermentation'].includes(l.statut) && l.cond?.date) out.push({ k: 'statut', txt: `Conditionné le ${fmtD(l.cond.date)} mais statut « ${l.statut} »`, fix: 'Passer en « Conditionné »', v: 'Conditionné' });
  return out;
}
function vLotEcarts(id) {
  const e = lotEcarts(id); if (!e.length) return '';
  return `<div class="liens"><b>À vérifier entre la fiche, le planning et la recette</b>${e.map((x, n) => `<div class="lien-l"><span>⚠ ${esc(x.txt)}${x.info ? ` <small>· ${esc(x.info)}</small>` : ''}</span>${x.fix ? `<button class="btn sm" data-lien="${esc(x.k)}" data-id="${esc(id)}" data-n="${n}">${esc(x.fix)}</button>` : ''}</div>`).join('')}</div>`;
}
/* cuve dans « Infos du lot » : affichée (non ressaisie) quand le planning la donne */
function vLotCuve(id, selHtml) {
  const cs = cyclesOfLot(id); if (!cs.length) return selHtml;
  return `<div class="fld"><span class="l">Cuve de fermentation <small>définie par le planning</small></span><div class="row" style="gap:8px"><span class="in calc" style="flex:1"><output>${esc(cs.map(x => x.cuve).filter((v, i, a) => a.indexOf(v) === i).join(' + '))}</output></span><button class="btn sm ghost" data-act="lot-goplan" data-c="${esc(cs[0].cuve)}" data-d="${cs[0].c.start}">Planning ›</button></div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-lien]'); if (!b) return;
  const id = b.dataset.id, l = S.lots[id], x = lotEcarts(id)[+b.dataset.n]; if (!l || !x) return;
  const before = { cuve: l.cuve, date: l.date, alc: l.alc, statut: l.statut }, cs = cyclesOfLot(id);
  if (x.k === 'cuve') l.cuve = cs[0].cuve;
  else if (x.k === 'date') l.date = cs[0].c.start;
  else if (x.k === 'alc') l.alc = recOfLot(l).alc;
  else if (x.k === 'statut') l.statut = x.v;
  else return;
  queue('lot', id); render();
  toast(`${l.lot} : ${x.fix.toLowerCase()}`, () => { Object.assign(l, before); queue('lot', id); render(); });
});

/* ---- liste des recettes proposée dans le champ « Recette » d'un lot (évite les noms qui ne correspondent à rien) */
function fillRecList() {
  let dl = document.getElementById('dl-recettes'); if (!dl) { dl = document.createElement('datalist'); dl.id = 'dl-recettes'; document.body.appendChild(dl); }
  const names = Object.values(S.rec || {}).map(r => r.nom).filter(Boolean).sort((a, b) => a.localeCompare(b, 'fr'));
  const html = names.map(n => `<option value="${esc(n)}">`).join(''); if (dl.innerHTML !== html) dl.innerHTML = html;
}

/* ---- point de départ du suivi de fermentation : la DI saisie au brassage (inutile de la ressaisir comme 1re mesure) */
function vFermDepart(id) {
  const l = S.lots[id], c = calc(l); if (!c.di) return '';
  const f0 = (l.ferm || []).find(m => num(m.dens) !== null);
  const dup = f0 && Math.abs(f0.dens - c.di) <= 0.0015 && f0.d && l.date && diffD(f0.d, l.date) <= 1;
  return `<div class="note">Point de départ : DI du lot <b>${sg(c.di)}</b>, saisie au brassage${dup ? ' (la 1re mesure du journal la répète : inutile de la ressaisir)' : ' : inutile de la ressaisir ici, commence par la mesure suivante'}.</div>`;
}
