/* Production IBC · 13-menu-roles-sauvegardes.js — Menu, rôles, sauvegardes automatiques */
'use strict';
/* ====================================================================== menu, sauvegarde, installation */
function renderMenu() {
  const m = $('#menu'); document.querySelector('[data-act="menu"]')?.setAttribute('aria-expanded', !!S.menu);
  if (!S.menu) { m.hidden = true; m.innerHTML = ''; return; }
  m.hidden = false;
  m.innerHTML = `<div class="menu-mode">${S.mode === 'local' ? 'Données enregistrées sur cet appareil, non synchronisées' : S.mode === 'supa' ? 'Synchronisé · ' + esc(S.user || '') + (S.role ? ' · ' + ROLES[S.role] : '') : 'Données partagées en ligne'} · version ${esc(appVersion())}</div>
    <button data-act="big">Mode brasserie : ${S.big ? 'activé' : 'désactivé'}<small>Grands boutons et réglages + / − pour saisir avec des gants</small></button>
    ${canView('stock') ? '<button data-act="view-stock" class="m-phone">Stock<small>Matières premières, bons de livraison, factures</small></button>' : ''}
    ${canView('recettes') ? '<button data-act="view-recettes" class="m-phone">Recettes<small>Fiches recettes, calendrier type, IBU / EBC</small></button>' : ''}
    ${STANDALONE ? '<button data-act="qr">QR codes des cuves<small>Planche à imprimer : scanner une cuve ouvre son lot</small></button>' : ''}
    ${STANDALONE && S.mode === 'supa' ? '<button data-act="push">Notifications des tâches<small>Tâches du jour à 7 h, rappel du lendemain à 15 h (activer / désactiver)</small></button>' : ''}
    ${isAdmin() ? `<button data-act="xlsx-prod">Export Excel · PROD_2026<small>Une fiche par lot, même structure que PROD_2026 (se réimporte tel quel)</small></button>
    <button data-act="xlsx-cal">Export Excel · Calendrier_2026<small>Planning des cuves, même structure que Calendrier_2026</small></button>
    <button data-act="xlsx">Archive détaillée (Excel)<small>Toutes les saisies à plat : lots, ingrédients, brassage, fermentation, conditionnement</small></button>
    <button data-act="backup">Sauvegarde<small>Fichier .json complet, à garder ou à transférer</small></button>
    ${STANDALONE && S.mode === 'supa' ? '<button data-act="bk-open">Sauvegardes automatiques<small>journal par canal (Supabase, S3, Blomp), téléchargement, restauration</small></button>' : ''}
    ${STANDALONE && S.mode === 'supa' ? '<button data-act="audit-open">Historique des modifications<small>Qui a modifié quoi et quand</small></button>' : ''}
    <button data-act="import">Importer une sauvegarde<small>Fichier .json, ou PROD_2026.xlsm / Calendrier_2026.xlsx</small></button>
    ${STANDALONE && S.mode === 'supa' ? '<button data-act="users">Utilisateurs et rôles<small>Qui a accès, et à quoi</small></button>' : ''}` : ''}
    ${S.mode === 'supa' && S.user ? '<button data-act="logout">Se déconnecter<small>' + esc(S.user) + '</small></button>' : ''}
    ${STANDALONE ? '<button data-act="install">Installer l’application<small>Sur l’écran d’accueil ou le bureau</small></button>' : ''}`;
}


/* ====================================================================== rôles : assistant brasseur, brasseur, administrateur */
const ROLES = { assistant: 'Assistant brasseur', brasseur: 'Brasseur', admin: 'Administrateur' };
const ROLE_VIEWS = { assistant: ['accueil', 'brassage', 'lots', 'todo', 'planning'], brasseur: ['accueil', 'brassage', 'lots', 'todo', 'planning', 'commande-stock', 'stock'] };
const isAdmin = () => (S.role || 'admin') === 'admin';
const canView = v => isAdmin() || (ROLE_VIEWS[S.role] || ROLE_VIEWS.assistant).includes(v);
const canTeam = () => S.role !== 'assistant';
const canPlanEdit = () => canTeam() && window.innerWidth > 760;
function applyRole() {
  document.body.classList.toggle('nocost', !isAdmin());
  document.querySelectorAll('.tab[data-v]').forEach(b => { b.hidden = !canView(b.dataset.v); });
  if (!canView(S.view)) S.view = 'accueil';
}
async function loadUsers() {
  if (!S.sb) return; S.users = { busy: true }; render();
  const r = await S.sb.rpc('ibc_membres');
  S.users = { list: r.data || [], err: r.error ? r.error.message : '' }; render();
}
async function loadAudit() { if (!S.sb) return; S.audit = { busy: true }; render(); const r = await S.sb.rpc('ibc_audit_list', { p_limit: 100 }); S.audit = { list: r.data || [], err: r.error ? r.error.message : '' }; render(); }
function vAudit() { const a = S.audit || {}; return `<div class="sheet" role="dialog" aria-label="Historique des modifications"><div class="sheet-in" style="max-width:820px"><div class="row"><h3>Historique des modifications</h3><span class="spacer"></span><button class="x" data-act="sheet-close" aria-label="Fermer">×</button></div>${a.busy ? '<div class="note">Chargement…</div>' : a.err ? `<div class="warnbox">${esc(a.err)}</div>` : `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Élément</th></tr></thead><tbody>${(a.list || []).map(x => `<tr><td>${esc(new Date(x.created_at).toLocaleString('fr-FR'))}</td><td>${esc(x.actor_email || '—')}</td><td>${esc(x.action || '')}</td><td>${esc(x.path || '')}</td></tr>`).join('') || '<tr><td colspan="4">Aucune modification enregistrée.</td></tr>'}</tbody></table></div>`}<div class="note">L’historique identifie les changements. Il ne remplace pas une sauvegarde restaurable.</div></div></div>`; }
async function setUser(email, nom, role) {
  const r = await S.sb.rpc('ibc_membre_set', { p_email: email, p_nom: nom || '', p_role: role });
  if (r.error) { toast(r.error.message); loadUsers(); return false; } toast(`${email} : ${ROLES[role]}`); loadUsers(); return true;
}
function vUsers() {
  const u = S.users || {};
  return `<div class="sheet" role="dialog" aria-label="Utilisateurs et rôles"><div class="sheet-in" style="max-width:720px">
    <div class="row"><h3>Utilisateurs et rôles</h3><span class="spacer"></span><button class="x" data-act="sheet-close" aria-label="Fermer">×</button></div>
    <div class="tbl-wrap"><table><thead><tr><th>Rôle</th><th>Accès</th></tr></thead><tbody>
      <tr><td><b>Assistant brasseur</b></td><td>Accueil, Brassage, Lots, To-do, Planning · sans prix ni recettes · ne supprime pas de lot</td></tr>
      <tr><td><b>Brasseur</b></td><td>Tout sauf Coûts et Recettes · prix masqués · gère l’équipe dans To-do</td></tr>
      <tr><td><b>Administrateur</b></td><td>Tout, plus les utilisateurs, les sauvegardes et l’import</td></tr></tbody></table></div>
    ${u.busy ? '<div class="note">Chargement…</div>' : u.err ? `<div class="warnbox">${esc(u.err)}</div>` : ''}
    ${(u.list || []).length ? `<div class="tasks">${u.list.map(m => `<div class="task"><span class="tk"><b>${esc(m.nom || m.email)}</b><small>${esc(m.email)}</small></span>
      <span class="acts"><span class="in" style="width:auto"><select class="u-role" data-email="${esc(m.email)}" data-nom="${esc(m.nom || '')}" aria-label="Rôle de ${esc(m.email)}">${Object.entries(ROLES).map(([k, t]) => `<option value="${k}"${m.role === k ? ' selected' : ''}>${t}</option>`).join('')}</select></span>
      <button class="btn sm ghost" data-act="u-del" data-email="${esc(m.email)}"${m.email === (S.user || '').toLowerCase() ? ' disabled title="Ton propre compte"' : ''}>Retirer</button></span></div>`).join('')}</div>` : ''}
    <div class="sub">Ajouter une personne</div>
    <div class="fields"><label class="fld"><span class="l">Adresse e-mail</span><span class="in"><input id="u-email" type="email" autocomplete="off"></span></label>
      <label class="fld"><span class="l">Nom</span><span class="in"><input id="u-nom" autocomplete="off"></span></label>
      <label class="fld"><span class="l">Rôle</span><span class="in"><select id="u-role">${Object.entries(ROLES).map(([k, t]) => `<option value="${k}"${k === 'assistant' ? ' selected' : ''}>${t}</option>`).join('')}</select></span></label>
      <div class="fld" style="justify-content:flex-end"><button class="btn pri" data-act="u-add">Ajouter</button></div></div>
    <div class="note">Cette liste donne l’accès aux données. La personne se connecte avec un compte créé dans Supabase › Authentication › Users, à la même adresse (GUIDE, étape 4).</div>
  </div></div>`;
}
document.addEventListener('change', e => { const el = e.target; if (el.classList?.contains('u-role')) setUser(el.dataset.email, el.dataset.nom, el.value); });

/* ====================================================================== sauvegardes automatiques (version autonome) */
const ago = iso => { const h = (Date.now() - new Date(iso).getTime()) / 36e5; return h < 1 ? `il y a ${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `il y a ${Math.round(h)} h` : `il y a ${Math.round(h / 24)} jours`; };
const BK_CANAUX = [['supabase', 'Supabase'], ['s3', 'S3'], ['blomp', 'Blomp']];
/* résultat d'un canal pour une ligne du journal : true / false / null (non configuré). Les lignes d'avant le détail par canal reprennent supabase / cloud. */
function bkCanal(x, k) {
  if (x.canaux && Object.keys(x.canaux).length) return x.canaux[k] ? !!x.canaux[k].ok : null;
  return k === 'supabase' ? !!x.supabase : k === 's3' ? (x.cloud == null ? null : !!x.cloud) : null;
}
const bkBadge = v => v == null ? '<span class="badge">—</span>' : v ? '<span class="badge ok">ok</span>' : '<span class="badge bad">échec</span>';
const bkErreurs = x => BK_CANAUX.filter(([k]) => bkCanal(x, k) === false).map(([k, t]) => `${t} : ${x.canaux?.[k]?.err || x.erreur || 'échec'}`);
async function checkBackups() {
  if (!S.sb || S.mode !== 'supa') return;
  let r = await S.sb.from('sauvegardes_journal').select('le,fichier,supabase,cloud,erreur,canaux').order('id', { ascending: false }).limit(1);
  if (r.error) r = await S.sb.from('sauvegardes_journal').select('le,fichier,supabase,cloud,erreur').order('id', { ascending: false }).limit(1);   // colonne « canaux » pas encore créée (SQL 11)
  S.bkLast = r.error ? { missing: true } : (r.data?.[0] || { none: true }); if (S.view === 'accueil') render();
}
function vBackupAlert() {
  const b = S.bkLast; if (!b || b.missing || S.mode !== 'supa') return '';
  if (b.none) return `<div class="note">Sauvegardes automatiques pas encore actives (GUIDE, étape 9).</div>`;
  const old = Date.now() - new Date(b.le).getTime() > 13 * 36e5, ko = BK_CANAUX.filter(([k]) => bkCanal(b, k) === false).map(([, t]) => t);
  if (!old && !ko.length) return '';
  return `<div class="warnbox row"><span><b>Sauvegarde automatique :</b> ${ko.length ? 'échec sur ' + ko.join(', ') : 'la dernière a eu lieu ' + ago(b.le)} (${esc(fmtD(b.le.slice(0, 10)))}${bkErreurs(b).length ? ' · ' + esc(bkErreurs(b).join(' · ').slice(0, 160)) : ''}).</span><span class="spacer"></span><button class="btn sm" data-act="bk-open">Voir les sauvegardes</button></div>`;
}
async function loadBackups() {
  const sb = S.sb; if (!sb) { S.bk = { err: 'Disponible dans la version autonome reliée à Supabase.' }; render(); return; }
  S.bk = { busy: true }; render();
  const j = await sb.from('sauvegardes_journal').select('*').order('id', { ascending: false }).limit(60);
  const files = [];
  for (let k = 0; k < 3; k++) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); const dir = `${d.getFullYear()}/${pad(d.getMonth() + 1)}`;
    const r = await sb.storage.from('sauvegardes').list(dir, { limit: 1000, sortBy: { column: 'name', order: 'desc' } });
    for (const x of r.data || []) if (/\.json$/.test(x.name)) files.push({ path: `${dir}/${x.name}`, name: x.name, size: x.metadata?.size }); }
  S.bk = { journal: j.data || [], err: j.error ? j.error.message : '', files: files.sort((a, b) => b.name.localeCompare(a.name)) }; render();
}
async function getBackup(path, restore) {
  const r = await S.sb.storage.from('sauvegardes').download(path); if (r.error) { toast('Téléchargement impossible : ' + r.error.message); return; }
  const txt = await r.data.text();
  if (!restore) { saveFile(path.split('/').pop(), txt, 'Sauvegarde téléchargée'); return; }
  let d = null; try { d = JSON.parse(txt); } catch (e) { d = null; } if (!d?.lots) { toast('Fichier illisible'); return; }
  S.bkv = false; startImport(d, path.split('/').pop());
}
function vBackups() {
  const b = S.bk || {};
  return `<div class="sheet" role="dialog" aria-label="Sauvegardes automatiques"><div class="sheet-in" style="max-width:760px">
    <div class="row"><h3>Sauvegardes automatiques <small>tous les jours à 0 h et 12 h</small></h3><span class="spacer"></span><button class="x" data-act="sheet-close" aria-label="Fermer">×</button></div>
    ${b.busy ? '<div class="note">Chargement…</div>' : b.err ? `<div class="warnbox">${esc(b.err)}</div>` : ''}
    ${(b.journal || []).length ? `<div class="sub">Dernier succès par canal</div><div class="row" style="flex-wrap:wrap;gap:8px">${BK_CANAUX.map(([k, t]) => { const used = b.journal.some(x => bkCanal(x, k) !== null); if (!used) return `<span class="badge">${t} : non configuré</span>`;
        const last = b.journal.find(x => bkCanal(x, k) === true), cur = bkCanal(b.journal[0], k);
        return `<span class="badge ${cur === false ? 'bad' : last ? 'ok' : 'bad'}">${t} : ${last ? ago(last.le) : 'jamais réussi'}${cur === false ? ' · dernier essai en échec' : ''}</span>`; }).join('')}</div>
      <div class="sub">Journal (${Math.min(b.journal.length, 30)} dernières exécutions)</div><div class="tbl-wrap"><table><thead><tr><th>Date</th><th class="r">Taille</th>${BK_CANAUX.map(([, t]) => `<th>${t}</th>`).join('')}<th>Détail des échecs</th></tr></thead><tbody>
      ${b.journal.slice(0, 30).map(x => `<tr><td>${esc(new Date(x.le).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }))}</td><td class="num">${x.octets ? f(x.octets / 1024, 0) + ' ko' : '—'}</td>${BK_CANAUX.map(([k]) => `<td>${bkBadge(bkCanal(x, k))}</td>`).join('')}<td style="white-space:normal">${esc((bkErreurs(x).length ? bkErreurs(x).join(' · ') : (x.canaux ? '' : x.erreur || '')))}</td></tr>`).join('')}
    </tbody></table></div>` : (b.busy ? '' : '<div class="note">Aucune sauvegarde automatique pour l’instant (GUIDE, étape 9).</div>')}
    ${(b.files || []).length ? `<div class="sub">Fichiers des 3 derniers mois (gardés 90 jours)</div><div class="tasks">${b.files.slice(0, 40).map(x => `<div class="task"><span class="tk"><b>${esc(x.name.replace('production-ibc_', '').replace('.json', ''))}</b><small>${x.size ? f(x.size / 1024, 0) + ' ko' : ''}</small></span><span class="acts"><button class="btn sm" data-act="bk-dl" data-p="${esc(x.path)}">Télécharger</button><button class="btn sm" data-act="bk-rs" data-p="${esc(x.path)}">Restaurer…</button></span></div>`).join('')}</div>` : ''}
    <div class="note">« Restaurer » montre d’abord ce qui changerait, comme Menu ⋯ › Importer une sauvegarde. Rien n’est supprimé.</div>
  </div></div>`;
}
async function saveFile(name, data, okMsg) {
  try {
    const blob = data instanceof Blob ? data : new Blob([data]), u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000);
    status(okMsg, ''); return true;
  } catch (e) { status('Export impossible', 'err'); return false; }
}
function backup() {
  if (!S.got.lots) { status('Données pas encore chargées', 'err'); return; }
  saveFile(`production-ibc_sauvegarde_${TODAY}.json`, JSON.stringify({ app: 'production-ibc', v: 1, date: new Date().toISOString(), cat: S.cat, lots: S.lots, rec: S.rec, plan: S.plan, taches: S.taches }), 'Sauvegarde prête');
}
/* Import Excel (PROD_2026.xlsm / Calendrier_2026.xlsx) -> sauvegarde « production-ibc ».
   Port fidèle de make_json.py : mêmes lectures de cellules, mêmes arrondis, mêmes rapprochements de noms (difflib).
   Module autonome : XIMP.convert(files, opts) ; opts = { XLSX, cat0, today, merge:{lots,rec,plan}, existing:{lots,rec,plan} } */
const XIMP = (() => {
  'use strict';
  /* ---------------------------------------------------------------- utilitaires « à la Python » */
  /* round(x, nd) de Python : arrondi pair sur la valeur binaire exacte (toFixed arrondit les égalités exactes vers le haut) */
  function pyRound(x, nd) {
    if (!isFinite(x)) return x;
    const dv = new DataView(new ArrayBuffer(8)); dv.setFloat64(0, x);
    const hi = dv.getUint32(0), lo = dv.getUint32(4), sign = hi >>> 31 ? -1n : 1n, ex = (hi >>> 20) & 0x7ff;
    let m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo), e;
    if (ex === 0) e = -1074; else { m |= 1n << 52n; e = ex - 1075; }
    let tie = false;
    if (e < 0 && m !== 0n) { const n = m * 10n ** BigInt(nd) * 2n, d = 1n << BigInt(-e); tie = n % d === 0n && ((n / d) & 1n) === 1n; }
    if (!tie) return Number(x.toFixed(nd));
    const y = Math.abs(x) * 10 ** nd, f = Math.floor(y); let r = f % 2 === 0 ? f : f + 1;
    return Number(sign) * r / 10 ** nd;
  }
  const normS = s => String(s).normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase();
  const norm = s => normS(s).replace('colour', 'color').replace('dingemmans', 'dingemans').replace('keng', 'kent').replace(/[^a-z0-9]+/g, '');
  const slug = s => normS(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const NUMRE = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
  function num(v) {
    if (typeof v === 'boolean' || v === null || v === undefined) return null;
    if (typeof v === 'number') return v === v ? pyRound(v, 6) : null;
    if (typeof v === 'string') { const t = v.trim().replace(',', '.'); return NUMRE.test(t) ? pyRound(parseFloat(t), 6) : null; }
    return null;
  }
  const clean = x => x;                     // en JS 5.0 et 5 sont le même nombre
  const txt = v => { if (v === null || v === undefined) return null; if (typeof v === 'string') { const t = v.trim(); return t || null; } if (v instanceof Date) return dstr(v); if (typeof v === 'boolean') return v ? 'True' : 'False'; return String(v); };
  const p2 = n => String(n).padStart(2, '0');
  const iso = v => v instanceof Date && !isNaN(v) ? `${v.getUTCFullYear()}-${p2(v.getUTCMonth() + 1)}-${p2(v.getUTCDate())}` : null;
  const dstr = v => `${iso(v)} ${p2(v.getUTCHours())}:${p2(v.getUTCMinutes())}:${p2(v.getUTCSeconds())}`;   // str(datetime) de Python
  const nice = n => n.replace(/\s+/g, ' ').trim();
  const isUpper = s => /\p{Lu}/u.test(s) && !/\p{Ll}/u.test(s);
  const title = s => { let out = '', prevLetter = false; for (const ch of s) { const isL = /\p{L}/u.test(ch); out += isL ? (prevLetter ? ch.toLowerCase() : ch.toUpperCase()) : ch; prevLetter = isL; } return out; };
  const truthy = v => v !== null && v !== undefined && v !== 0 && v !== '';

  /* difflib.SequenceMatcher(None, a, b).ratio() — sans « junk » (chaînes courtes) */
  function ratio(a, b) {
    const la = a.length, lb = b.length; if (la + lb === 0) return 1;
    const b2j = new Map(); for (let j = 0; j < lb; j++) { const c = b[j]; if (!b2j.has(c)) b2j.set(c, []); b2j.get(c).push(j); }
    const longest = (alo, ahi, blo, bhi) => {
      let besti = alo, bestj = blo, bestsize = 0, j2len = new Map();
      for (let i = alo; i < ahi; i++) {
        const nj = new Map();
        for (const j of b2j.get(a[i]) || []) { if (j < blo) continue; if (j >= bhi) break; const k = (j2len.get(j - 1) || 0) + 1; nj.set(j, k); if (k > bestsize) { besti = i - k + 1; bestj = j - k + 1; bestsize = k; } }
        j2len = nj;
      }
      while (besti > alo && bestj > blo && a[besti - 1] === b[bestj - 1]) { besti--; bestj--; bestsize++; }
      while (besti + bestsize < ahi && bestj + bestsize < bhi && a[besti + bestsize] === b[bestj + bestsize]) bestsize++;
      return [besti, bestj, bestsize];
    };
    let matches = 0; const queue = [[0, la, 0, lb]];
    while (queue.length) {
      const [alo, ahi, blo, bhi] = queue.pop(), [i, j, k] = longest(alo, ahi, blo, bhi);
      if (k) { matches += k; if (alo < i && blo < j) queue.push([alo, i, blo, j]); if (i + k < ahi && j + k < bhi) queue.push([i + k, ahi, j + k, bhi]); }
    }
    return 2 * matches / (la + lb);
  }
  function closest(word, possibilities, cutoff) {      // difflib.get_close_matches(word, possibilities, 1, cutoff)
    let best = null;
    for (const x of possibilities) { const r = ratio(x, word); if (r >= cutoff && (!best || r > best[0] || (r === best[0] && x > best[1]))) best = [r, x]; }
    return best && best[1];
  }

  /* ---------------------------------------------------------------- catalogue par défaut (base vide) */
  const DEF = {"GRAINS": "Vienna - Best|0.776;Amber Malt - Crisp|1.098;Biscuit - Best|1.162;Brown Malt - Crisp|1.098;CaraAroma - Weyermann|1.1;Carafa 1 Special - Weyermann|1.15;Carafa 3 Special - Weyermann|1.15;Caramel Hell - Best|1.033;Caramunich Type 2 - Weyermann|1.015;Crystal 100 Malt - Crisp|1.08;Finest Maris Otter - Crisp|1.35;Flaked Torrefied Oats - Crisp|1.29;Flocons d'avoine - Brewpark|1.0172;Golden Naked Oats - Simpsons|1.676;Malt de blé - Best|0.782;Munich - Best|0.993;Naked Oat Malt - Crisp|1.83;Pils - A vos malts|0.5;Special X - Best|;Malt d'avoine - Best|1.7;Malt de blé - Crisp|1.6;Crystal 150 - Crisp|1.086;Crystal 400 - Crisp|1.086;Caramalt - Crisp|1.52;Black Malt|1.108;Chocolate - Crisp|1.098;Low Colour Chocolate - Crisp|1.108;Rye Malt - Crisp|0.948;Torrefied Wheat - Crisp|0.798;Caragold - Crisp|1.156;Chit Malt - Crisp|1.21;Maris Otter - Crisp|0.88;Dextrin Malt - Crisp|0.936;Spelt Malt - Best|1.526;Pilsen - Dingemans|0.654;Flocons de blé - Brewpark|0.668;Chit Malt - Best|0.832;Corn Flakes|0.954;Smoked Malt - Best|1.712;Rye Malt - Best|0.964;Crystal 240 - Crisp|1.1;Mroost 1400|0.988;Flocons d'orge|0.8184", "HOUBLONS": "Amarillo T90|30.56;Azacca T90|24.3;Cascade T90|27;Cashmere T90|24.58;Centennial T90|25.42;Chinook T90|28.98;Citra T90|30.66;Cryo Azacca|59.32;Cryo Centennial|57.77;Cryo Chinook|44.48;Cryo Citra|69.4;Cryo Ekuanot|54.39;Cryo Eldorado|59.38;Cryo Idaho 7|55.33;Cryo Loral|50.84;Cryo Mosaic|68.28;Cryo Simcoe|62.26;CTZ T90|23.5;Ekuanot T90|38.08;Eldorado T90|25.38;First Gold T90|;Fuggles T90|22.14;Galaxy T90|40;Hersbrucker T90|17.4;Huell Melon T90|14;Idaho 7 T90|30.15;Mistral T90|19;Mosaic T90|29.38;Motueka T90|33.29;Olicana T90|0;Simcoe T90|29.38;Tettnanger T90|19;HBC630 T90|32.76;Elixir T90|26;Wai-iti T90|30;Taiheke T90|28.8;Tardif de Bourgogne T90|32;Hyperboost Simcoe|2800;Nelson Sauvin T90|28;Vic Secret T90|32.52;Mosaic Spectrum|288;NZ Cascade T90|22;Columbus T90|20.9;Citra Prysma|270;Mosaic Prysma|250;Simcoe Cone|29.38;Citra Cone|30.66;Mosaic Cone|29.38;Monroe T90|28;Jester T90|19.14;Bramling Cross T90|23.5;East Kent Golding T90|21.86;Warrior T90|;Cascade Local T90|32;Comet Local T90|32;Spalter Select T90|32;Hersbrucker Local T90|32;Chinook Local T90|32;Erebus T90|29.5;Riwaka T90|30.5;Cryo Krush|57.72;Nectaron Hyperboost|2992.7;Strata Cryo|58.35;Strata T90|26.02", "LEVURES": "Abbaye - Lallemand|86.75;AY4 AEB|34;Banana Split|54;BRY-97 - Lallemand|64.75;CBC-1 - Lallemand|2.55;Diamond Lager - Lallemand|96;Farmhouse - Lallemand|107;Helveticus|113;Köln - Lallemand|90;Windsor - Lallemand|68;Philly Sour - Lallemand|106.25;Sanders WHC|39.9;Sanders Liquide WHC|57;Saturated Liquide WHC|53;Saturated WHC|47.9;US-05 - Fermentis|54.3;Verdant IPA - Lallemand|93.8;Voss Kveik|94.55;WHC Bond Yeast|42;WLP300 Hefeweizen 2L|286;Low Rider - WHC|68;Lactobacillus Helveticus - WHC|70.8;Brux Like 3 - White Labs|101;Belgian Saison II - White Labs|101;Pomona - Lallemand|109;London Fog|179;Belle Saison - Lallemand|76;Novalager - Lallemand|112.5;Old English - WHC|42;Essential 05 Wheat Ale|40.9;Haze Heaven|65;W-68 - Fermentis|61.7;Munich Heritage - AEB|58.5", "AUTRES": "Café|22.425;Coriandre (graines)|12.11;Sel (Guérande)|1.5;Goyave - Purée|5.99;Griotte|5.7;Citron vert - Purée|4.4;Rhubarbe|5.41;Citron|4.76;Pomelo|6.9;Clémentine|6.8;Framboise - Purée|8.64;Pêche - Purée|4.6;Mangue - Purée|6.6;Passion - Purée|7.67;Sucre|1.5552;Bois de genévrier|20;Sapin|80;Basilic|210;Maltodextrine|1.792;Fruits rouges - Purée|6.21;Cassis (fruits)|11.34;Mirabelle (fruits)|3;Cacao|33;Orange|23.05;Ananas|6.56;Coco|6.93;Vanille (gousse)|1.12;Abricot - Purée|4.76"};
  const lst = s => s.split(';').map(x => { const [a, b] = x.split('|'); return [a, num(b)]; });
  function hop(n, p) {
    const t = n.startsWith('Cryo') || n.includes('Cryo') ? 'Cryo' : n.includes('Hyperboost') ? 'Hyperboost' : /Spectrum|Prysma/.test(n) ? 'Concentré' : n.includes('Cone') ? 'Cône' : 'T90';
    return { f: t === 'Cryo' ? 1.7 : t === 'Hyperboost' ? 60 : t === 'Concentré' ? null : 1, n, p, type: t };
  }
  function defaultCat() {
    return {
      autres: lst(DEF.AUTRES).map(([n, p]) => ({ n, p, u: '' })), grains: lst(DEF.GRAINS).map(([n, p]) => ({ n, p })),
      houblons: lst(DEF.HOUBLONS).map(([n, p]) => hop(n, p)), levures: lst(DEF.LEVURES).map(([n, p]) => ({ n, p })),
      cuves: [], equipe: [
        { abs: [], coul: '#A4561A', h: 35, id: 'thomas', jours: [0, 1, 2, 3, 4], nom: 'Thomas' },
        { abs: [], coul: '#2F6FB0', h: 35, id: 'erwan', jours: [0, 1, 2, 3, 4], nom: 'Erwan' }],
      formats: [
        { etiq: 0, fam: 'fut', k: 'inox30', label: 'Fût inox 30 L', per: 1, pu: 7, vol: 30 }, { etiq: 0, fam: 'fut', k: 'inox25', label: 'Fût inox 25 L', per: 1, pu: 7, vol: 25 },
        { etiq: 0, fam: 'fut', k: 'inox20', label: 'Fût inox 20 L', per: 1, pu: 7, vol: 20 }, { etiq: 0, fam: 'fut', k: 'inox15', label: 'Fût inox 15 L', per: 1, pu: 7, vol: 15 },
        { etiq: 1, fam: 'fut', k: 'pla30', label: 'Fût plastique 30 L', per: 1, pu: 14, vol: 30 }, { etiq: 1, fam: 'fut', k: 'pla20', label: 'Fût plastique 20 L', per: 1, pu: 11.82, vol: 20 },
        { etiq: 1, fam: 'fut', k: 'pla12', label: 'Fût plastique 12 L', per: 1, pu: 11.25, vol: 12 }, { etiq: 1, fam: 'cdt', k: 'can33', label: 'Canettes 33 cl (cartons de 24)', per: 24, pu: 0.18, vol: 0.33 },
        { etiq: 1, fam: 'cdt', k: 'can44', label: 'Canettes 44 cl (cartons de 24)', per: 24, pu: 0.22, vol: 0.44 }, { etiq: 1, fam: 'cdt', k: 'btl375', label: 'Bouteilles 37,5 cl (cartons de 12)', per: 12, pu: 0.65, vol: 0.375 },
        { etiq: 1, fam: 'cdt', k: 'btl75', label: 'Bouteilles 75 cl (cartons de 6)', per: 6, pu: 0.65, vol: 0.75 }, { etiq: 0, fam: 'vrac', k: 'vrac', label: 'Vrac (litres)', per: 1, pu: 0, vol: 1 }],
      params: { accise: 4.12, etiq: 0.15, margeCdtRouge: 0.25, margeCdtVert: 0.4, margeFutRouge: 0.3, margeFutVert: 0.5, pertes: 100 },
    };
  }

  /* ---------------------------------------------------------------- lecture de cellules (openpyxl data_only) */
  const cellV = (X, ws, r, c) => {                              // r, c : base 1
    const x = ws[X.utils.encode_cell({ r: r - 1, c: c - 1 })]; if (!x) return null;
    if (x.t === 'e') return x.w ?? '#ERR';
    if (x.v === undefined) return null;
    if (x.t === 'n' && x.z && X.SSF.is_date(x.z)) return new Date(Date.UTC(1899, 11, 30) + Math.round(x.v * 864e5));
    return x.v;
  };
  const ACIDE = { phospho: 'Phosphorique', lactique: 'Lactique', sulfurique: 'Sulfurique' };
  const LAB = { can33cl: 'can33', can44cl: 'can44', 'btle37,5cl': 'btl375', 'btle75cl': 'btl75', fut30l: 'pla30', fut20l: 'pla20', fut12l: 'pla12', fut30linox: 'inox30', fut20linox: 'inox20', fut25linox: 'inox25', fut15linox: 'inox15' };
  const SKIP = new Set(['HOUBLON', 'LEVURE', 'AUTRES', 'GRAINS', 'Table 1 (2)', 'EAU', 'IXX']);

  const kindOf = wb => { const n = wb.SheetNames; return n.includes('GRAINS') && n.includes('HOUBLON') ? 'prod' : n.includes('Feuil2') ? 'cal' : null; };

  /* ---------------------------------------------------------------- PROD_2026 : catalogue + fiches + recettes */
  function readProd(X, wb, cat, today, rep) {
    const wsOf = n => wb.Sheets[n];
    function refresh(list, sheet, pairs, mk, label) {
      const ws = wsOf(sheet); if (!ws || !ws['!ref']) return;
      const rg = X.utils.decode_range(ws['!ref']), idx = new Map(); for (const c of list) idx.set(norm(c.n), c);
      let upd = 0, add = 0;
      for (let r = rg.s.r; r <= rg.e.r; r++) for (const [a, b] of pairs) {
        const va = cellV(X, ws, r + 1, a + 1); if (typeof va !== 'string') continue;
        const n = va.trim(), p = num(cellV(X, ws, r + 1, b + 1)); if (!n || /^(alternative|column)/i.test(n)) continue;
        const k = norm(n), cur = idx.get(k);
        if (cur) { if (p !== null && cur.p !== p) { cur.p = p; upd++; } }
        else if (p !== null) { const c = mk(n, p); list.push(c); idx.set(k, c); add++; }
      }
      rep.prix[label] = { maj: upd, ajoutes: add };
    }
    refresh(cat.grains, 'GRAINS', [[0, 1]], (n, p) => ({ n: nice(n), p }), 'grains');
    refresh(cat.houblons, 'HOUBLON', [[0, 1]], (n, p) => hop(nice(n).replace(/\s*-\s*T90/g, ' T90'), p), 'houblons');
    refresh(cat.levures, 'LEVURE', [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9]], (n, p) => ({ n: isUpper(nice(n)) ? title(nice(n)) : nice(n), p }), 'levures');
    refresh(cat.autres, 'AUTRES', [[0, 1]], (n, p) => ({ n: nice(n), p, u: '' }), 'autres');

    const KNOWN = {}; for (const [k, L] of [['g', cat.grains], ['h', cat.houblons], ['l', cat.levures], ['a', cat.autres]]) { KNOWN[k] = new Map(); for (const c of L) KNOWN[k].set(norm(c.n), c.n); }
    const canon = (n0, kind) => {
      const n = nice(String(n0)), k = norm(n), d = KNOWN[kind];
      if (d.has(k)) return d.get(k);
      const m = closest(k, [...d.keys()], 0.86); if (m) return d.get(m);
      (rep.horsCatalogue[kind] ||= new Set()).add(n); return n;
    };

    function parseFiche(ws, sheet) {
      const C = (r, c) => cellV(X, ws, r, c), N = (r, c) => num(C(r, c));
      const recette = txt(C(3, 14)), alc = N(3, 18), date = iso(C(4, 14)), lotcode = txt(C(4, 18));
      const items = (r0, r1, k, kind, withT) => {
        const out = [];
        for (let r = r0; r <= r1; r++) {
          const n = txt(C(r, 3 + 7 * k)), q = N(r, 7 + 7 * k); if (!n || q === null || q === 0) continue;
          const e = { n: canon(n, kind), q: clean(q) }, pu = N(r, 8 + 7 * k); e.pu = pu !== null ? clean(pu) : null; if (withT) e.t = null; out.push(e);
        }
        return out;
      };
      const batches = [];
      for (let k = 0; k < 4; k++) {
        const grains = items(25, 39, k, 'g'); if (!grains.length && k) continue;
        const b = { grains: grains.map(g => ({ n: g.n, pu: g.pu, q: g.q })) };
        b.boil = items(43, 48, k, 'h', true); b.wp = items(50, 55, k, 'h', true);
        const procHops = (nc, tc, qc) => { const res = []; for (let r = 110; r <= 122; r++) { const n = txt(C(r, nc)), q = N(r, qc); if (n && truthy(q)) res.push([norm(canon(n, 'h')), N(r, tc)]); } return res; };
        for (const [L, nc, tc, qc] of [[b.boil, 3, 5 + 2 * k, 6 + 2 * k], [b.wp, 14, 16 + 2 * k, 17 + 2 * k]]) {
          const pr = procHops(nc, tc, qc);
          for (const h of L) for (let i = 0; i < pr.length; i++) if (pr[i][0] === norm(h.n)) { h.t = pr[i][1] !== null ? clean(pr[i][1]) : null; pr.splice(i, 1); break; }
        }
        const agg = L => { const res = new Map(); for (const h of L) { if (res.has(h.n)) res.get(h.n).q = clean(pyRound(res.get(h.n).q + h.q, 4)); else res.set(h.n, { ...h }); } return [...res.values()]; };
        b.boil = agg(b.boil); b.wp = agg(b.wp); b.autres = items(76, 90, k, 'a');
        const o = 7 * k, acid = txt(C(17, 7 + o)), r1 = v => v === null ? null : clean(pyRound(v, 1)), nn = (r, c) => { const v = N(r, c); return v !== null ? clean(v) : null; };
        b.eau = {
          acide: acid ? (ACIDE[acid.toLowerCase()] ?? acid) : null, acideMl: nn(17, 8 + o), osm: nn(15, 7 + o),
          profil: { Ca: r1(N(12, 5 + o)), Cl: r1(N(12, 3 + o)), HCO3: r1(N(12, 8 + o)), Mg: r1(N(12, 6 + o)), Na: r1(N(12, 7 + o)), SO4: r1(N(12, 4 + o)) },
          sels: { CaCl2: nn(15, 4 + o), CaSO4: nn(17, 4 + o), MgSO4: nn(14, 4 + o), NaCl: nn(16, 4 + o) }, th: nn(14, 7 + o), vol: nn(14, 8 + o) };
        const pr_ = {}, put = (key, v) => { if (v !== null) pr_[key] = clean(v); };
        put('mash_t_eau', N(95, 5 + k)); put('mash_vol', N(96, 5 + k)); put('enzymes', N(98, 5 + k)); put('mash_ph', N(99, 5 + k)); put('mash_t', N(100, 5 + k)); put('mash_dur', N(101, 5 + k));
        put('sp_t', N(95, 12 + k)); put('sp_vol', N(96, 12 + k)); put('fr_d', N(97, 12 + k)); put('fr_ph', N(98, 12 + k)); put('sp_acide', N(99, 12 + k));
        put('lr_d', N(100, 12 + k)); put('lr_ph', N(101, 12 + k)); put('eau_hors', N(102, 12 + k)); put('transfert', N(103, 12 + k));
        put('pb_ph', N(95, 21 + k)); put('pb_acide', N(96, 21 + k)); put('pb_vol', N(97, 21 + k)); put('pb_d', N(98, 21 + k));
        put('boil_dur', N(94, 29 + k)); put('resistance', N(95, 29 + k)); put('protafloc', N(99, 29 + k)); put('sevomyces', N(100, 29 + k)); put('hs_min', N(101, 29 + k)); put('hs_t', N(102, 29 + k));
        for (const z of ['pb_ph', 'pb_acide', 'enzymes', 'mash_vol', 'protafloc', 'sevomyces']) if (pr_[z] === 0) delete pr_[z];
        b.proc = pr_; b.di = truthy(N(126 + k, 9)) ? clean(N(126 + k, 9)) : null; b.ajout = (() => { const q = [[136, 28], [134, 27]].find(([r, c]) => String(C(r, c) ?? '').trim() === 'Quantité'); const v = q ? N(q[0], q[1] + 2 + k) : null; return truthy(v) ? clean(v) : null; })(); b.pertes = null; b.vfv = null; batches.push(b);
      }
      const dh = []; for (let r = 57; r <= 65; r++) { const n = txt(C(r, 3)), q = N(r, 7); if (n && truthy(q)) dh.push({ j: null, n: canon(n, 'h'), pu: N(r, 8) !== null ? clean(N(r, 8)) : null, q: clean(q) }); }
      const levures = []; for (let r = 69; r <= 72; r++) { const n = txt(C(r, 3)), q = N(r, 7); if (n && truthy(q)) levures.push({ gen: '', n: canon(n, 'l'), pu: N(r, 8) !== null ? clean(N(r, 8)) : null, q: clean(q) }); }
      const ferm = [];
      for (let r = 126; r <= 140; r++) {
        const d = iso(C(r, 3)), note = txt(C(r, 5)), ph = N(r, 10), dens = N(r, 11), t = N(r, 20);
        if (d || note || ph !== null || dens !== null) ferm.push({ d, dens: dens !== null ? clean(dens) : null, note: note || '', ph: ph !== null ? clean(ph) : null, t: t !== null ? clean(t) : null });
      }
      const q = {};
      for (const [key, r, c] of [['inox30', 147, 5], ['pla30', 147, 6], ['inox20', 148, 5], ['pla20', 148, 6], ['inox15', 149, 5], ['pla12', 149, 6], ['can33', 150, 5], ['can44', 151, 5], ['btl375', 152, 5], ['btl75', 153, 5]]) { const v = N(r, c); if (truthy(v)) q[key] = clean(v); }
      const pv = {};
      for (let r = 146; r <= 155; r++) { const lab = txt(C(r, 27)), v = N(r, 30); if (lab && truthy(v)) { const k = LAB[lab.toLowerCase().replace(/\s+/g, '')]; if (k) pv[k] = clean(v); } }
      let notes = '';
      if (lotcode && norm(lotcode) !== norm(sheet)) notes = `Ancien champ « LOT » de la fiche : ${lotcode} (hérité d'une fiche copiée). Le lot est désormais le nom de l'onglet.`;
      const statut = Object.keys(q).length ? 'Terminé' : date && date > today ? 'Planifié' : 'En fermentation';
      return { alc: alc !== null ? clean(alc) : null, batches, brasseur: '', cond: { date: null, q }, coutHerite: null, cuve: '', date, dh, ferm, levures, lot: sheet, nb: batches.length, notes, pv, qual: (() => { const a = N(130, 22) ?? N(129, 22); return a !== null && a > 0 && a < 20 ? { abv: clean(a) } : {}; })(), recette: recette || sheet, src: 'PROD_2026', statut, style: '' };
    }

    const lots = {};
    for (const sheet of wb.SheetNames) {
      if (SKIP.has(sheet) || sheet.startsWith('Feuil')) continue;
      const lot = parseFiche(wsOf(sheet), sheet);
      if (lot) lots[sheet.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase()] = lot;
    }
    /* recettes : une par nom de bière, d'après le lot le plus récent */
    const rec = {}, by = new Map();
    for (const [lid, l] of Object.entries(lots)) if (l.batches[0].grains.length) { const s = slug(l.recette); if (!by.has(s)) by.set(s, []); by.get(s).push([l.date || '', lid, l]); }
    for (const [rid, arr] of by) {
      arr.sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0);
      const [, lid, l] = arr[arr.length - 1], b = l.batches[0], nb = Math.max(1, l.nb);
      const strip = L => L.map(e => { const o = {}; for (const k of ['n', 'q', 't', 'j']) if (k in e && e[k] !== null) o[k] = e[k]; return o; });
      const r = {
        alc: l.alc, autres: strip(b.autres), boil: strip(b.boil), dh: l.dh.map(e => ({ n: e.n, q: clean(pyRound(e.q / nb, 3)) })), grains: strip(b.grains),
        levures: l.levures.map(e => ({ n: e.n, q: clean(pyRound(e.q / nb, 3)) })), nom: l.recette, source: lid, volBatch: truthy(b.proc.pb_vol) ? b.proc.pb_vol : 2400, wp: strip(b.wp) };
      const cible = {}; if (truthy(b.proc.pb_d)) cible.og = b.proc.pb_d; if (truthy(b.proc.mash_t)) cible.mash_t = b.proc.mash_t;
      if (Object.keys(cible).length) r.cible = cible;
      rec[rid] = r;
    }
    return { lots, rec };
  }

  /* ---------------------------------------------------------------- Calendrier_2026 : Feuil2 */
  function readCal(X, wb) {
    const ws = wb.Sheets.Feuil2; if (!ws) return { plan: {}, cuves: [] };
    const NR = 120, NC = 420, rows = [];
    for (let r = 1; r <= NR; r++) { const row = []; for (let c = 1; c <= NC; c++) row.push(cellV(X, ws, r, c)); rows.push(row); }
    const dates = {}; rows[0].forEach((v, j) => { const d = iso(v); if (d) dates[j] = d; });
    const plan = {}, cuves = []; let order = 0;
    rows.forEach((row, i) => {
      const lab = row[0], m = typeof lab === 'string' && /^\s*(F\d+)\s*-\s*(\d+)\s*hL(.*)$/i.exec(lab); if (!m) return;
      const cid = m[1], cap = parseInt(m[2], 10), rest = m[3], nxt = rows[i + 1] || [], jours = {};
      for (const [j, d] of Object.entries(dates)) {
        const c = row[j], n = nxt[j];
        const codes = typeof c === 'string' ? c.trim().split(/[\s/]+/).filter(Boolean) : c !== null && c !== undefined ? [String(c)] : [];
        const note = typeof n === 'string' ? n.trim() : n === null || n === undefined ? '' : String(n);
        if (codes.length || note) jours[d] = { codes, note };
      }
      plan[cid] = { cap, cuve: cid, jours, lots: {}, ordre: order, recettes: {}, sr: /\bsr/i.test(rest) };
      cuves.push({ cap, id: cid }); order++;
    });
    return { plan, cuves };
  }

  /* ---------------------------------------------------------------- fusion avec l'existant (aucune donnée saisie dans l'appli n'est perdue) */
  const empty = v => v === null || v === undefined || v === '' || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) || (Array.isArray(v) && !v.length);
  function mergeLot(old, nw) {
    const o = { ...nw };
    for (const k of Object.keys(old)) if (empty(nw[k]) && !empty(old[k])) o[k] = old[k];
    o.statut = old.statut || nw.statut; o.notes = old.notes || nw.notes;
    o.cond = { ...(old.cond || {}), ...nw.cond, date: nw.cond?.date || old.cond?.date || null, q: Object.keys(nw.cond?.q || {}).length ? nw.cond.q : (old.cond?.q || {}) };
    o.qual = { ...(old.qual || {}), ...(nw.qual || {}) };
    return o;
  }

  /* ---------------------------------------------------------------- point d'entrée */
  function convert(files, opts) {
    const { XLSX: X, today, existing = {}, merge = true } = opts, rep = { fichiers: [], prix: {}, horsCatalogue: {}, lots: 0, lotsMaj: 0, recettes: 0, recettesGardees: 0, cuves: 0, jours: 0, ignores: [] };
    const base = opts.cat0 && Object.keys(opts.cat0).length ? JSON.parse(JSON.stringify(opts.cat0)) : defaultCat();
    for (const k of ['grains', 'houblons', 'levures', 'autres', 'cuves', 'equipe', 'formats']) if (!Array.isArray(base[k])) base[k] = defaultCat()[k];
    if (!base.params) base.params = defaultCat().params;
    let lots = {}, rec = {}, plan = {}, cuves = null;
    for (const f of files) {
      const wb = X.read(f.data, { type: 'array', cellNF: true, sheetRows: 200 }), kind = kindOf(wb);
      if (kind === 'prod') { const r = readProd(X, wb, base, today, rep); Object.assign(lots, r.lots); Object.assign(rec, r.rec); rep.fichiers.push(`${f.name} : fiches de brassage (${Object.keys(r.lots).length})`); }
      else if (kind === 'cal') { const r = readCal(X, wb); Object.assign(plan, r.plan); cuves = r.cuves; rep.fichiers.push(`${f.name} : planning (${r.cuves.length} cuves)`); }
      else rep.ignores.push(f.name);
    }
    if (cuves) base.cuves = cuves;
    rep.lots = Object.keys(lots).length; rep.cuves = Object.keys(plan).length; rep.jours = Object.values(plan).reduce((a, p) => a + Object.keys(p.jours).length, 0);
    if (merge) {
      for (const [id, l] of Object.entries(lots)) if (existing.lots?.[id]) { lots[id] = mergeLot(existing.lots[id], l); rep.lotsMaj++; }
      for (const id of Object.keys(rec)) if (existing.rec?.[id]) { rec[id] = existing.rec[id]; rep.recettesGardees++; }
      for (const [id, p] of Object.entries(plan)) if (existing.plan?.[id]) plan[id] = { ...p, lots: existing.plan[id].lots || {}, recettes: existing.plan[id].recettes || {} };
    }
    rep.recettes = Object.keys(rec).length;
    for (const k of Object.keys(rep.horsCatalogue)) rep.horsCatalogue[k] = [...rep.horsCatalogue[k]];
    return { backup: { app: 'production-ibc', v: 1, date: new Date().toISOString(), cat: base, lots, rec, plan, taches: {} }, report: rep };
  }
  return { convert, kindOf, _t: { pyRound, ratio, closest, norm, title } };
})();
if (typeof module !== 'undefined') module.exports = XIMP;

$('#impfile').addEventListener('change', async e => {
  const files = [...(e.target.files || [])]; e.target.value = ''; if (!files.length) return;
  const isX = f => /\.(xlsx|xlsm)$/i.test(f.name);
  if (files.some(isX)) {
    const xs = files.filter(isX); if (xs.length < files.length) { toast('Mélange JSON et Excel : choisis l’un ou l’autre'); return; }
    status('Lecture des classeurs Excel…', 'pending');
    try {
      const X = await loadXlsx(), data = await Promise.all(xs.map(async f => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })));
      const r = XIMP.convert(data, { XLSX: X, today: TODAY, cat0: S.cat, existing: { lots: S.lots, rec: S.rec, plan: S.plan } });
      if (!r.report.lots && !r.report.cuves) { status('', ''); toast('Aucune fiche de brassage ni planning reconnu dans ce classeur'); return; }
      status('', ''); startImport(r.backup, xs.map(f => f.name).join(' + '), r.report);
    } catch (err) { status('Lecture Excel impossible', 'err'); toast('Classeur illisible : ' + (err && err.message || err)); }
    return;
  }
  const file = files[0]; let d = null; try { d = JSON.parse(await file.text()); } catch (err) { d = null; }
  startImport(d, file.name);
});
function startImport(d, name, rep) {
  const file = { name };
  const okObj = x => x && typeof x === 'object' && !Array.isArray(x);
  if (!okObj(d) || !okObj(d.lots) || !Object.values(d.lots).every(l => okObj(l) && Array.isArray(l.batches))) { toast('Ce fichier n’est pas une sauvegarde Production IBC'); return; }
  if (Object.keys(d.lots).length > 10000 || Object.keys(d.plan || {}).length > 1000 || Object.keys(d.taches || {}).length > 50000) { toast('Sauvegarde trop volumineuse : import bloqué'); return; }
  const docs = toDocs({ cat: okObj(d.cat) ? d.cat : null, lots: d.lots, rec: okObj(d.rec) ? d.rec : {}, plan: okObj(d.plan) ? d.plan : {}, taches: okObj(d.taches) ? d.taches : {} });
  const diff = Object.entries(docs).filter(([p, o]) => { const [c, id] = p.split('/'); const cur = p === 'config/catalogue' ? S.cat : objOf(KIND[c], id); return !cur || stable(cur) !== stable(o); });
  S.imp = { name: file.name, date: d.date || '', total: Object.keys(docs).length, diff, rep }; render();
}
function vImportRep(r) {
  const hc = Object.entries(r.horsCatalogue || {}).map(([k, a]) => `${({ g: 'grains', h: 'houblons', l: 'levures', a: 'autres' })[k]} : ${a.map(esc).join(', ')}`);
  const px = Object.entries(r.prix || {}).filter(([, v]) => v.maj || v.ajoutes).map(([k, v]) => `${k} : ${v.maj} prix mis à jour, ${v.ajoutes} ajouté(s)`);
  return `<div class="muted">Lu depuis Excel : ${r.lots} fiche(s) de brassage${r.lotsMaj ? ` (dont ${r.lotsMaj} déjà présentes, fusionnées sans écraser ta saisie)` : ''}, ${r.recettes} recette(s)${r.recettesGardees ? ` (${r.recettesGardees} déjà existantes, conservées)` : ''}, ${r.cuves} cuve(s) et ${r.jours} jour(s) de planning.</div>
    ${px.length ? `<div class="muted">Catalogue — ${px.map(esc).join(' · ')}</div>` : ''}
    ${hc.length ? `<div class="warnbox">Hors catalogue (gardés tels quels) — ${hc.join(' · ')}</div>` : ''}`;
}
function vImport() {
  const i = S.imp, n = k => i.diff.filter(([p]) => p.startsWith(k)).length;
  return `<div class="sheet" role="dialog" aria-label="Importer une sauvegarde"><div class="sheet-in">
    <div class="row"><h3>Importer une sauvegarde</h3><span class="spacer"></span><button class="x" data-act="sheet-close" aria-label="Fermer">×</button></div>
    <div>${esc(i.name)}${i.date ? ' · du ' + esc(fmtD(i.date.slice(0, 10))) : ''}</div>
    ${i.rep ? vImportRep(i.rep) : ''}
    ${i.diff.length ? `<div class="warnbox">${i.diff.length} élément${i.diff.length > 1 ? 's' : ''} différent${i.diff.length > 1 ? 's' : ''} de ce qui est ici : ${n('lots/')} lot(s), ${n('recettes/')} recette(s), ${n('plan/')} cuve(s) du planning${n('taches/') ? ', ' + n('taches/') + ' tâche(s)' : ''}${n('config/') ? ', prix et paramètres' : ''}. Ils remplaceront la version présente${S.mode === 'cloud' || S.mode === 'supa' ? ' pour tous les utilisateurs' : ' sur cet appareil'}. Rien n’est supprimé.</div>` : `<div class="note">Tout le contenu du fichier est déjà identique ici : rien à importer.</div>`}
    <div class="row"><span class="spacer"></span><button class="btn ghost" data-act="sheet-close">Annuler</button>${i.diff.length ? '<button class="btn pri" data-act="imp-ok">Importer</button>' : ''}</div>
  </div></div>`;
}
function impProg(i, total, fin) { /* barre de chargement de l'import, en haut à gauche, hors du cycle render() */
  let el = document.getElementById('impprog');
  if (fin) { if (el) { el.classList.add('fin'); setTimeout(() => el.remove(), 900); } return; }
  if (!el) { el = document.createElement('div'); el.id = 'impprog'; el.setAttribute('role', 'progressbar'); el.setAttribute('aria-label', 'Import en cours'); el.innerHTML = '<i></i><span></span>'; document.body.appendChild(el); }
  const pct = total ? Math.round(100 * i / total) : 0;
  el.firstChild.style.width = pct + '%'; el.lastChild.textContent = 'Import ' + i + ' / ' + total + ' · ' + pct + ' %'; el.setAttribute('aria-valuenow', pct);
}
async function applyImport() {
  const diff = S.imp?.diff || []; S.imp = null; render(); if (!Store) return;
  if (!diff.length || !window.confirm(`Importer ${diff.length} élément(s) et les rendre visibles pour toute l’équipe ?`)) return;
  let n = 0, fait = 0; const fails = []; status('Import en cours…', 'pending'); impProg(0, diff.length);
  for (const [p, o] of diff) {
    impProg(fait, diff.length); fait++;
    const [c, id] = p.split('/'), kind = p === 'config/catalogue' ? 'cat' : KIND[c], key = kind === 'cat' ? '' : id;
    try { await Store.set(kind, key, clone(o)); } catch (e) { fails.push(p + ' : ' + (e && (e.message || e.details || e.hint) || e)); continue; }
    if (kind === 'cat') S.cat = o; else ({ lot: S.lots, rec: S.rec, plan: S.plan, tache: S.taches })[kind][id] = o;
    SIG[p] = stable(o); n++;
  }
  impProg(diff.length, diff.length); impProg(0, 0, true);
  indexCat(); render(); if (n === diff.length) status('Enregistré', ''); else { status('Import incomplet : ' + n + ' / ' + diff.length + ' importés', 'err'); window.alert('Import incomplet : ' + n + ' élément(s) sur ' + diff.length + '.\n\n' + fails.length + ' refusé(s) par la base. Premières erreurs :\n' + fails.slice(0, 5).join('\n')); }
  auditEvent('backup_import', 'backup', { elements: n });
  toast(`${n} élément${n > 1 ? 's' : ''} importé${n > 1 ? 's' : ''}`);
}
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
window.addEventListener('appinstalled', () => { deferredInstall = null; S.inst = false; render(); toast('Application installée'); });
function vInstall() {
  const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, file = location.protocol === 'file:';
  return `<div class="sheet" role="dialog" aria-label="Installer l’application"><div class="sheet-in">
    <div class="row"><h3>Installer l’application</h3><span class="spacer"></span><button class="x" data-act="sheet-close" aria-label="Fermer">×</button></div>
    ${installed ? '<div>L’application est déjà installée sur cet appareil.</div>' : deferredInstall ? '<div>Elle s’ouvrira dans sa propre fenêtre et fonctionnera sans connexion.</div><div class="row"><span class="spacer"></span><button class="btn pri" data-act="inst-go">Installer</button></div>' : `
    ${file ? '<div class="warnbox">L’application est ouverte depuis un fichier : pour l’installer sur un téléphone ou une tablette, le dossier doit être en ligne à une adresse https.</div>' : ''}
    <ol><li><b>Android (Chrome)</b> : menu ⋮ puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</li>
    <li><b>iPhone, iPad (Safari)</b> : bouton Partager puis « Sur l’écran d’accueil ».</li>
    <li><b>PC ou Mac (Chrome, Edge)</b> : icône d’installation à droite de la barre d’adresse.</li></ol>`}
  </div></div>`;
}
