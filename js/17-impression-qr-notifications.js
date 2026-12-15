/* Production IBC · 17-impression-qr-notifications.js — Fiche imprimable, QR codes des cuves, notifications */
'use strict';
/* ====================================================================== fiche de brassage imprimable */
function ficheHTML(lid) {
  const l = S.lots[lid], r = recOfLot(l), c = r?.cible || {}, blank = '<span class="w"></span>';
  const v = (x, d = 0, u = '') => num(x) !== null ? f(x, d) + (u ? ' ' + u : '') : blank;
  const cv = (k, d = 0, u = '') => num(c[k]) !== null ? (k === 'og' || k === 'fg' ? sg(c[k]) : f(c[k], d) + (u ? ' ' + u : '')) : '';
  const tbl = (rows, cols) => rows.length ? `<table><tr>${cols.map(x => `<th>${x}</th>`).join('')}</tr>${rows.join('')}</table>` : '<p class="m">—</p>';
  const ing = (a, extra) => tbl((a || []).filter(x => x.n).map(x => `<tr><td>${esc(x.n)}</td>${extra ? `<td>${esc(extra(x))}</td>` : ''}<td class="r">${num(x.q) !== null ? f(x.q, x.q < 10 ? 2 : 0) : ''}</td></tr>`), extra ? ['Ingrédient', '', 'Qté'] : ['Ingrédient', 'Qté']);
  const line = (label, val, cib = '') => `<tr><td>${label}</td><td class="c">${cib}</td><td class="r">${val}</td></tr>`;
  const batches = (l.batches || []).slice(0, l.nb || 1).map((b, i) => {
    const p = b.proc || {}, e = b.eau || {}, s = e.sels || {};
    return `<section class="b"><h2>Batch ${i + 1}</h2><div class="g">
      <div><h3>Eau</h3><table>${line('Volume', v(e.vol, 0, 'L'))}${line('Gypse / CaCl₂ / Epsom / NaCl', [s.CaSO4, s.CaCl2, s.MgSO4, s.NaCl].map(x => num(x) !== null ? f(x, 0) : '·').join(' / ') + ' g')}${line('Acide', e.acide ? esc(e.acide) + ' ' + v(e.acideMl, 0, 'mL') : blank)}</table>
        <h3>Céréales</h3>${ing(b.grains)}</div>
      <div><h3>Empâtage</h3><table><tr><th></th><th>Cible</th><th>Réel</th></tr>${line('T° bâche', v(p.mash_t_eau, 1, '°C'))}${line('Volume d’eau', v(p.mash_vol, 0, 'L'))}${line('T° maische', v(p.mash_t, 1, '°C'), cv('mash_t', 1, '°C'))}${line('Durée', v(p.mash_dur, 0, 'min'), cv('mash_dur', 0, 'min'))}${line('pH maische', v(p.mash_ph, 2), cv('mash_ph', 2))}</table>
        <h3>Filtration</h3><table>${line('T° / volume sparge', v(p.sp_t, 0, '°C') + ' · ' + v(p.sp_vol, 0, 'L'))}${line('First run : densité / pH', (num(p.fr_d) !== null ? sg(p.fr_d) : blank) + ' · ' + v(p.fr_ph, 2))}${line('Last run : densité / pH', (num(p.lr_d) !== null ? sg(p.lr_d) : blank) + ' · ' + v(p.lr_ph, 2))}</table>
        <h3>Ébullition</h3><table><tr><th></th><th>Cible</th><th>Réel</th></tr>${line('Volume pré-ébullition', v(p.pb_vol, 0, 'L'), cv('pb_vol', 0, 'L'))}${line('Densité 20 °C', num(p.pb_d) !== null ? sg(p.pb_d) : blank, cv('og'))}${line('Durée', v(p.boil_dur, 0, 'min'), cv('boil_dur', 0, 'min'))}${line('pH pré-ébullition', v(p.pb_ph, 2))}</table></div>
      <div><h3>Houblons</h3>${ing(b.boil, x => num(x.t) !== null ? x.t + ' min' : '')}${(b.wp || []).some(x => x.n) ? ing(b.wp, x => num(x.t) !== null ? 'WP ' + x.t + ' °C' : 'WP') : ''}
        <table>${line('Hop-stand', v(p.hs_min, 0, 'min') + ' · ' + v(p.hs_t, 0, '°C'), [cv('hs_min', 0, 'min'), cv('hs_t', 0, '°C')].filter(Boolean).join(' · '))}</table>
        <h3>Autres</h3>${ing(b.autres)}
        <h3>Volumes</h3><table>${line('Eau d’ajout / pertes', v(b.ajout, 0, 'L') + ' · ' + v(b.pertes, 0, 'L'))}${line('T° entonnage', v(p.t_cool, 1, '°C'), cv('t_ferm', 1, '°C'))}${line('Volume en FV', v(b.vfv, 0, 'L'))}</table></div>
    </div></section>`;
  }).join('');
  const multiCuve = lotCuves(l).length > 1;
  const fm = (l.ferm || []).map(x => `<tr><td>${fmtD(x.d)}</td>${multiCuve ? `<td>${esc(cuveOf(l, x))}</td>` : ''}<td class="r">${num(x.dens) !== null ? sg(x.dens) : ''}</td><td class="r">${v(x.t, 1)}</td><td class="r">${num(x.ph) !== null ? f(x.ph, 2) : ''}</td><td>${esc(x.note || '')}</td></tr>`);
  const nRows = Math.max(8, fm.length + 4); while (fm.length < nRows) fm.push('<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td>' + (multiCuve ? '<td></td>' : '') + '</tr>');
  return `<div class="fiche"><header><div><h1>${esc(l.lot)} · ${esc(l.recette || '')}</h1><p>Brassé le ${fmtD(l.date)}${lotCuve(lid) ? ' · cuve ' + esc(lotCuve(lid)) : ''} · ${l.nb || 1} batch(s)${l.brasseur ? ' · ' + esc(l.brasseur) : ''}${num(l.alc) !== null ? ' · ALC visé ' + f(l.alc, 1) + ' %' : ''}${c.og ? ' · DI visée ' + sg(c.og) : ''}${c.fg ? ' · DF visée ' + sg(c.fg) : ''}</p></div><b class="brand">Independent Beer Co</b></header>
    ${batches}
    <section class="b"><div class="g g2"><div><h2>Levure</h2>${ing(l.levures, x => x.gen || '')}<h2>Dry-hop</h2>${ing(l.dh, x => num(x.j) !== null ? 'J+' + x.j : '')}</div>
    <div><h2>Fermentation</h2><table><tr><th>Date</th>${multiCuve ? '<th>Cuve</th>' : ''}<th>Densité</th><th>T°</th><th>pH</th><th>Action / remarque</th></tr>${fm.join('')}</table></div></div></section>
    <section class="b kin-print"><h2>Cinétique de fermentation</h2>${chartFerm(l, calc(l), PAL_PRINT)}</section>
    <section class="b"><h2>Suivi du pH</h2>${vPhTable(l, 'ph-t')}</section>
    <footer>Fiche éditée le ${fmtD(TODAY)} depuis Production IBC</footer></div>`;
}
const FICHE_CSS = `.fiche{font:11px/1.35 'IBM Plex Sans',Arial,sans-serif;color:#111}.fiche header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #111;padding-bottom:6px;margin-bottom:8px}.fiche h1{font:700 20px 'Barlow Condensed',Arial Narrow,sans-serif;margin:0;text-transform:uppercase}.fiche header p{margin:2px 0 0}.fiche .brand{font:700 12px 'Barlow Condensed',sans-serif;text-transform:uppercase}.fiche h2{font:700 14px 'Barlow Condensed',sans-serif;text-transform:uppercase;margin:6px 0 4px;border-bottom:1px solid #999}.fiche h3{font:600 11px 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.04em;margin:6px 0 2px;color:#444}.fiche .g{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px}.fiche .g2{grid-template-columns:1fr 1.4fr}.fiche table{width:100%;border-collapse:collapse}.fiche td,.fiche th{border:1px solid #bbb;padding:2px 4px;text-align:left;font-size:10.5px}.fiche th{background:#eee;font-weight:600}.fiche .r{text-align:right;white-space:nowrap}.fiche .c{color:#555;white-space:nowrap}.fiche .w{display:inline-block;min-width:44px;border-bottom:1px solid #999;height:11px}.fiche .b{break-inside:avoid;margin-bottom:6px}.fiche .m{margin:0;color:#888}.fiche footer{margin-top:8px;color:#777;font-size:9px}.fiche figure{margin:0}.fiche figcaption{font:600 11px 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.04em;margin:2px 0}.fiche .kin-grid.multi{display:grid;grid-template-columns:1fr 1fr;gap:8px}.fiche .kin-print svg{max-height:85mm}.fiche .legend{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:9.5px;margin-top:2px}.fiche .ph-t{display:inline-block;vertical-align:top;margin:0 10px 6px 0;min-width:45%}.fiche .m-good{background:#d9eed6}.fiche .m-warn{background:#faebc3}.fiche .m-bad{background:#f8d9d5}.fiche small{color:#777}.fiche .kin-empty{color:#888;margin:2px 0}.fiche .kin-ev{list-style:none;margin:3px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:2px 12px;font-size:9.5px;color:#444}`;
async function printFiche(lid) {
  const l = S.lots[lid]; if (!l) return;
  const box = $('#print'); box.innerHTML = `<style>${FICHE_CSS}</style>` + ficheHTML(lid); document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); box.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); setTimeout(() => { try { window.print(); } catch (e) { done(); } }, 50);
}

/* ====================================================================== QR codes des cuves */
function lotInCuve(cuve) {
  const p = S.plan[cuve], c = p ? cycles(p).find(x => x.start <= TODAY && TODAY <= x.end) || cycles(p).filter(x => x.start <= TODAY).pop() : null;
  const viaPlan = c ? lotFor(cuve, c) : null; if (viaPlan) return viaPlan;
  const hit = lotsSorted().find(([, l]) => l.cuve === cuve && ['En brassage', 'En fermentation', 'Conditionné'].includes(l.statut));
  return hit ? hit[0] : null;
}
function resolveCuve() {
  const cuve = S.pendingCuve; S.pendingCuve = null; if (!cuve) return;
  const id = lotInCuve(cuve);
  if (id) { S.fmCuve = { ...(S.fmCuve || {}), [id]: cuve }; S.view = 'lots'; S.sel = id; S.lotOpen = true; S.focusMeasure = true; syncHash(false); toast(`Cuve ${cuve} : lot ${S.lots[id].lot}`); }
  else {
    const p = S.plan[cuve], c = p ? cycles(p).find(x => x.start <= addD(TODAY, 1) && TODAY <= x.end) : null;
    if (c) { S.view = 'brassage'; S.newLot = { lot: nextLotNo(), rec: c.rec || '', nom: c.rec ? '' : (c.label || ''), date: c.start, cuve, nb: c.nb || 1 }; syncHash(false); toast(`Cuve ${cuve} : aucun lot saisi pour ce brassin, crée-le ici`); }
    else { S.view = 'planning'; syncHash(false); toast(`Aucun lot en cours dans la cuve ${cuve}`); }
  }
}

async function qrSheet() {
  try { if (!window.qrcode) await loadScript('./qrcode.js'); } catch (e) { toast('Générateur de QR codes introuvable'); return; }
  const base = location.origin + location.pathname, cuves = cuvesSorted().map(([id, p]) => [id, p.cap]);
  const svg = txt => { const q = window.qrcode(0, 'M'); q.addData(txt); q.make(); return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); };
  const box = $('#print');
  box.innerHTML = `<style>.qrs{display:grid;grid-template-columns:repeat(4,1fr);gap:8mm;font-family:'Barlow Condensed',Arial Narrow,sans-serif;color:#111}.qr{border:1px dashed #999;padding:5mm;text-align:center;break-inside:avoid}.qr svg{display:block;width:42mm;height:42mm;margin:2mm auto}.qr b{display:block;font-size:30px;line-height:1}.qr small{display:block;font-size:12px;color:#555}</style>
    <div class="qrs">${cuves.map(([id, cap]) => `<div class="qr"><b>${esc(id)}</b>${svg(base + '#cuve/' + encodeURIComponent(id))}<small>${cap ? esc(cap) + ' hL · ' : ''}Scanner pour noter une mesure</small></div>`).join('')}</div>`;
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); box.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); setTimeout(() => { try { window.print(); } catch (e) { done(); } }, 80);
}

/* ====================================================================== notifications des tâches (version autonome) */
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
/* clé publique des notifications : dans config.js si elle y est, sinon lue dans la base (créée par la fonction « rappels ») */
let vapidCache = null;
async function vapidKey() {
  if (window.IBC_CONFIG?.vapidPublicKey) return window.IBC_CONFIG.vapidPublicKey;
  if (vapidCache) return vapidCache;
  if (S.mode !== 'supa' || !S.sb) return null;
  try { const { data } = await S.sb.rpc('ibc_vapid_publique'); vapidCache = data || null; } catch (e) { vapidCache = null; }
  return vapidCache;
}
async function pushState() {
  if (S.mode !== 'supa' || !('PushManager' in window) || !navigator.serviceWorker || !(await vapidKey())) return 'indispo';
  try { const r = await navigator.serviceWorker.getRegistration(); const s = await r?.pushManager.getSubscription(); return s ? 'on' : 'off'; } catch (e) { return 'off'; }
}
async function pushToggle() {
  const st = await pushState();
  if (st === 'indispo') { const ios = /iPhone|iPad/.test(navigator.userAgent) && !(window.matchMedia('(display-mode: standalone)').matches || navigator.standalone); toast(ios ? 'Sur iPhone/iPad : installe d’abord l’application (Partager › Sur l’écran d’accueil), puis rouvre-la' : !window.IBC_CONFIG?.vapidPublicKey ? 'Notifications non configurées (GUIDE, étape 8)' : 'Notifications indisponibles sur ce navigateur'); return; }
  const reg = await navigator.serviceWorker.ready;
  if (st === 'on') {
    const s = await reg.pushManager.getSubscription(); if (s) { await S.sb.from('push_abonnements').delete().eq('endpoint', s.endpoint); await s.unsubscribe(); }
    toast('Notifications désactivées sur cet appareil'); renderMenu(); return;
  }
  const perm = await Notification.requestPermission(); if (perm !== 'granted') { toast('Notifications refusées dans les réglages du navigateur'); return; }
  try {
    const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(await vapidKey()) });
    const { error } = await S.sb.from('push_abonnements').upsert({ endpoint: s.endpoint, email: S.user, abonnement: s.toJSON(), appareil: navigator.userAgent.slice(0, 120) });
    if (error) throw error;
    toast('Notifications activées : tâches du jour à 7 h, rappel du lendemain à 15 h'); renderMenu();
  } catch (e) { toast('Activation impossible : ' + (e.message || 'erreur')); }
}
