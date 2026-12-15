/* Production IBC · 03-stockage-synchro.js — Stockage sur l’appareil, synchro Supabase, fusion des modifications */
'use strict';
/* ====================================================================== stockage (en ligne partagé, ou sur l'appareil) */
const Q = {}, SIG = {};
const STANDALONE = !!window.__STANDALONE__;
const COL = { lot: 'lots', plan: 'plan', rec: 'recettes', tache: 'taches' };
const KIND = { lots: 'lot', plan: 'plan', recettes: 'rec', taches: 'tache' };
const pathOf = (kind, id) => kind === 'cat' ? 'config/catalogue' : COL[kind] + '/' + id;
/* signature d'un élément : clés triées, champs vides (null) ignorés, pour comparer ce qui vient de la base et ce qui est ici */
const stable = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, x) => { if (v[x] !== null && v[x] !== undefined) a[x] = v[x]; return a; }, {}) : v);
const objOf = (kind, id) => kind === 'cat' ? S.cat : kind === 'lot' ? S.lots[id] : kind === 'plan' ? S.plan[id] : kind === 'tache' ? S.taches[id] : S.rec[id];
function status(t, cls = '') { const el = $('#save'); el.className = 'save ' + cls; el.querySelector('span').textContent = t; }
let Store = null, durMemo = null;
function cloudStore(db) {
  const ref = (kind, id) => kind === 'cat' ? db.doc('config/catalogue') : db.collection(COL[kind]).doc(id);
  return { set: (k, id, o) => ref(k, id).set(o), del: (k, id) => ref(k, id).delete() };
}
/* --- cache sur l'appareil (IndexedDB) : données + file d'attente des envois hors ligne */
function idb(name = 'ibc-production') {
  return new Promise((ok, ko) => {
    let r; try { r = indexedDB.open(name, 2); } catch (e) { ko(e); return; }
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs'); if (!d.objectStoreNames.contains('outbox')) d.createObjectStore('outbox'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); r.onblocked = () => ko(new Error('blocked'));
  });
}
function kv(h, store) {
  const tx = fn => new Promise((ok, ko) => { const t = h.transaction(store, 'readwrite'); fn(t.objectStore(store)); t.oncomplete = () => ok(); t.onerror = t.onabort = () => ko(t.error); });
  return {
    put: (p, o) => tx(s => { s.put(o, p); }), del: p => tx(s => { s.delete(p); }), clear: () => tx(s => { s.clear(); }),
    putAll: docs => tx(s => { for (const [p, o] of Object.entries(docs)) s.put(o, p); }),
    all: () => new Promise((ok, ko) => { const out = {}, c = h.transaction(store).objectStore(store).openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } else ok(out); }; c.onerror = () => ko(c.error); }),
  };
}
const memKv = () => { const m = {}; return { put: async (p, o) => { m[p] = o; }, del: async p => { delete m[p]; }, clear: async () => { for (const k in m) delete m[k]; }, putAll: async d => Object.assign(m, d), all: async () => ({ ...m }) }; };
function localStore(c) { return { set: (k, id, o) => c.put(pathOf(k, id), o), del: (k, id) => c.del(pathOf(k, id)) }; }

/* --- base partagée Supabase (table public.docs : path, kind, data) */
const OUT = new Map();
const kindOf = p => p === 'config/catalogue' ? ['cat', ''] : [KIND[p.split('/')[0]], p.slice(p.indexOf('/') + 1)];
const netErr = e => !e || !e.code || /fetch|network|timeout|load failed/i.test(e.message || '') || e.status === 0;
function ingestOne(p, o) { const [c, id] = [p.split('/')[0], p.slice(p.indexOf('/') + 1)]; if (p === 'config/catalogue') { S.cat = o; indexCat(); } else if (c === 'lots') S.lots[id] = o; else if (c === 'recettes') S.rec[id] = o; else if (c === 'plan') S.plan[id] = o; else if (c === 'taches') S.taches[id] = o; }
function removeOne(p) { const [c, id] = [p.split('/')[0], p.slice(p.indexOf('/') + 1)]; if (c === 'lots') delete S.lots[id]; else if (c === 'recettes') delete S.rec[id]; else if (c === 'plan') delete S.plan[id]; else if (c === 'taches') delete S.taches[id]; delete SIG[p]; }
const pendingPath = p => { const [k, id] = kindOf(p); return OUT.has(p) || isLocal(k, id); };
function outStatus() { const n = OUT.size; if (n) status(navigator.onLine === false ? `Hors ligne : ${n} modification${n > 1 ? 's' : ''} en attente` : `${n} modification${n > 1 ? 's' : ''} à envoyer…`, 'pending'); else status('À jour', ''); }
/* --- fusion à trois voies : base (dernière version synchronisée), local (ma version), distant (version actuelle de la base).
   Objets : champ par champ. Listes de même longueur : élément par élément. Sinon : ajouts et retraits des deux côtés réunis.
   Même champ modifié différemment des deux côtés : ma valeur est gardée (compté dans st.n). */
const BASE = {};
const present = v => v !== undefined && v !== null;
function merge3(b, a, r, st) {
  const sb = stable(b), sa = stable(a), sr = stable(r);
  if (sa === sr) return a;
  if (sb === sa) return r;
  if (sb === sr) return a;
  const isO = x => x && typeof x === 'object' && !Array.isArray(x);
  if (isO(a) && isO(r) && (isO(b) || !present(b))) {
    const B = isO(b) ? b : {}, out = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(r), ...Object.keys(B)])) {
      const inA = present(a[k]), inR = present(r[k]), inB = present(B[k]);
      if (inA && inR) out[k] = merge3(B[k], a[k], r[k], st);
      else if (inA) { if (!inB || stable(B[k]) !== stable(a[k])) out[k] = a[k]; }
      else if (inR) { if (!inB || stable(B[k]) !== stable(r[k])) out[k] = r[k]; }
    }
    return out;
  }
  if (Array.isArray(a) && Array.isArray(r)) {
    const Bn = Array.isArray(b) ? b : [];
    if (Bn.length === a.length && a.length === r.length) return a.map((x, i) => merge3(Bn[i], x, r[i], st));
    const ks = x => stable(x), bs = new Set(Bn.map(ks)), as = new Set(a.map(ks)), rs = new Set(r.map(ks)), used = new Set(), res = [];
    const add = x => { const k = ks(x); if (!used.has(k)) { used.add(k); res.push(x); } };
    for (const x of r) { const k = ks(x); if (as.has(k) || !bs.has(k)) add(x); }
    for (const x of a) { const k = ks(x); if (rs.has(k) || !bs.has(k)) add(x); }
    return res;
  }
  st.n++; return a;
}
const docLabel = (p, o) => { const [k, id] = kindOf(p); return k === 'lot' ? 'le lot ' + (o?.lot || id) : k === 'rec' ? 'la recette ' + (o?.nom || id) : k === 'plan' ? 'le planning ' + id : k === 'tache' ? 'la tâche ' + (o?.titre || '') : 'les réglages'; };
/* une fusion vient d'être envoyée à la base : je la reprends chez moi, sans perdre ce que je viens de saisir entre-temps */
function onMerged(p, sent, merged, n) {
  const [k, id] = kindOf(p); if (!k) return;
  const cur = objOf(k, id); let fin = merged, again = false;
  if (cur && stable(cur) !== stable(sent)) { fin = merge3(sent, cur, merged, { n: 0 }); again = true; }
  ingestOne(p, clone(fin)); SIG[p] = stable(fin); S.cache.put(p, fin).catch(() => {});
  if (again) queue(k, id);
  toast(`Fusionné avec les modifications d’un collègue sur ${docLabel(p, fin)}` + (n ? ` · ${n} champ${n > 1 ? 's' : ''} modifié${n > 1 ? 's' : ''} des deux côtés : ta valeur est gardée` : ''));
  maybeRender();
}
let flushing = false, flushAgain = false;
function supaStore(sb, cache, out) {
  const send = async (p, entry) => {
    /* base en tables : la fonction ibc_ecrire découpe l'élément dans les tables, ibc_supprimer le retire */
    let data = entry.data; entry.merged = null;
    if (entry.op !== 'del' && entry.base) {
      /* quelqu'un a-t-il modifié le même élément depuis ma dernière synchronisation ? alors je fusionne au lieu d'écraser */
      const cur = await sb.from('ibc_docs').select('data').eq('path', p).maybeSingle();
      if (cur.error && netErr(cur.error)) return 'net';
      if (!cur.error && cur.data && stable(cur.data.data) !== stable(entry.base)) {
        const st = { n: 0 }; data = merge3(entry.base, entry.data, cur.data.data, st); entry.merged = { data, n: st.n };
      }
    }
    const r = entry.op === 'del' ? await sb.rpc('ibc_supprimer', { p_path: p }) : await sb.rpc('ibc_ecrire', { p_path: p, p_data: data });
    if (r.error) { if (netErr(r.error)) return 'net'; const e = new Error(r.error.message); e.code = r.error.code === '42501' ? 'invalid_argument' : r.error.code; throw e; }
    if (entry.op === 'del') delete BASE[p]; else BASE[p] = clone(data);
    if (entry.merged) onMerged(p, entry.data, entry.merged.data, entry.merged.n);
    return 'ok';
  };
  const go = async (p, entry) => {
    OUT.set(p, entry); await out.put(p, entry).catch(() => {});
    let res; try { res = await send(p, entry); } catch (e) { if (OUT.get(p) === entry) { OUT.delete(p); await out.del(p).catch(() => {}); } throw e; }
    if (res === 'ok') { if (OUT.get(p) === entry) { OUT.delete(p); await out.del(p).catch(() => {}); } }
    outStatus();
  };
  return {
    set: async (k, id, o) => { const p = pathOf(k, id); await cache.put(p, o).catch(() => {}); const prev = OUT.get(p); await go(p, { op: 'set', data: o, base: prev ? prev.base : (BASE[p] ? clone(BASE[p]) : null) }); },
    del: async (k, id) => { const p = pathOf(k, id); await cache.del(p).catch(() => {}); await go(p, { op: 'del' }); },
    flushOut: async () => {
      if (flushing) { flushAgain = true; return; } flushing = true; /* une seule boucle d'envoi à la fois */
      try {
      for (const [p, entry] of [...OUT]) {
        let res; try { res = await send(p, entry); } catch (e) { OUT.delete(p); await out.del(p).catch(() => {}); status('Une modification a été refusée par la base', 'err'); continue; }
        if (res === 'net') break;
        if (OUT.get(p) === entry) { OUT.delete(p); await out.del(p).catch(() => {}); }
      }
      outStatus();
      } finally { flushing = false; if (flushAgain) { flushAgain = false; setTimeout(() => Store.flushOut(), 300); } }
    },
  };
}
async function supaPull(sb, cache) {
  /* lecture par pages de 1 000 (limite de Supabase) */
  const r = { data: [], error: null };
  for (let from = 0; ; from += 1000) { const pg = await sb.from('ibc_docs').select('path,data').order('path').range(from, from + 999); if (pg.error) { r.error = pg.error; break; } r.data.push(...(pg.data || [])); if (!pg.data || pg.data.length < 1000) break; }
  if (r.error) { status(netErr(r.error) ? 'Hors ligne : données de cet appareil' : 'Accès refusé : ce compte n’est pas autorisé', 'err'); return false; }
  if (!r.data.length) { const m = await sb.rpc('est_membre'); if (m.data === false) { status('Accès refusé : ' + (S.user || 'ce compte') + ' n’est pas dans la liste des membres (GUIDE, étape 2)', 'err'); S.denied = true; return false; } }
  const seen = new Set(); let ch = false; const put = {};
  for (const { path: p, data } of r.data || []) {
    seen.add(p); if (pendingPath(p)) continue;
    const [k, id] = kindOf(p); if (!k) continue;
    BASE[p] = clone(data);
    if (take(k, id, data)) { ingestOne(p, clone(data)); put[p] = data; ch = true; }
  }
  for (const p of Object.keys(SIG)) if (!seen.has(p) && !pendingPath(p)) { removeOne(p); cache.del(p).catch(() => {}); ch = true; }
  if (Object.keys(put).length) cache.putAll(put).catch(() => {});
  S.got = { cat: true, lots: true, rec: true, plan: true, tache: true };
  if (!S.cat) S.cat = null;
  return ch;
}
let supaChan = null;
async function supaStart() {
  const sb = S.sb, { data } = await sb.auth.getSession(), session = data?.session;
  if (!session) { S.login = S.login || {}; render(); status('Connexion requise', 'err'); return; }
  S.user = session.user?.email || ''; S.login = null;
  Store = supaStore(sb, S.cache, S.outbox);
  status('Synchronisation…', 'pending');
  /* rôle de la personne (assistant, brasseur, admin) ; ancienne base sans rôles = admin */
  S.role = 'assistant'; try { const rr = await sb.rpc('ibc_mon_role'); if (!rr.error && !rr.data) { S.denied = true; status('Accès retiré : ce compte n’est plus membre', 'err'); await sb.auth.signOut().catch(() => {}); return; } S.role = rr.error ? (/PGRST202|does not exist|Could not find/i.test(rr.error.message + rr.error.code) ? 'admin' : 'assistant') : rr.data; } catch (e) { S.role = 'assistant'; }
  await supaPull(sb, S.cache); render();
  if (S.denied) return;
  checkBackups().catch(() => {});
  if (!supaChan) {
    /* temps réel : chaque enregistrement ajoute une ligne au journal ; on recharge l'élément concerné */
    const reload = async p => {
      if (pendingPath(p)) return; const r = await sb.from('ibc_docs').select('data').eq('path', p).maybeSingle(); if (r.error || pendingPath(p)) return;
      if (!r.data) { if (!(p in SIG)) return; removeOne(p); S.cache.del(p).catch(() => {}); maybeRender(); return; }
      const [k, id] = kindOf(p); if (!k) return; BASE[p] = clone(r.data.data); if (!take(k, id, r.data.data)) return;
      ingestOne(p, clone(r.data.data)); S.cache.put(p, r.data.data).catch(() => {}); maybeRender();
    };
    supaChan = sb.channel('ibc-journal').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ibc_journal' }, pl => {
      const p = pl.new?.path; if (!p || pendingPath(p)) return;
      if (pl.new.op === 'del') { if (!(p in SIG)) return; removeOne(p); S.cache.del(p).catch(() => {}); maybeRender(); return; }
      reload(p);
    }).subscribe(st => {
      if (st === 'SUBSCRIBED') { supaPull(sb, S.cache).then(c => { if (c) maybeRender(); }); Store.flushOut(); }
      else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') status('Temps réel coupé : nouvel essai…', 'pending');
    });
    window.addEventListener('online', () => { Store.flushOut(); supaPull(sb, S.cache).then(c => { if (c) maybeRender(); }); });
    window.addEventListener('offline', outStatus);
    setInterval(() => { if (OUT.size) Store.flushOut(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') supaPull(sb, S.cache).then(c => { if (c) maybeRender(); }); });
  }
  await Store.flushOut();
}
async function supaLogin(email, pw) {
  S.login = { email, busy: true }; render();
  const { error } = await S.sb.auth.signInWithPassword({ email, password: pw });
  if (error) { S.login = { email, err: /invalid/i.test(error.message) ? 'Adresse ou mot de passe incorrect.' : netErr(error) ? 'Pas de connexion internet.' : error.message }; render(); return; }
  await supaStart();
}
async function supaLogout() {
  if (OUT.size) { toast(`${OUT.size} modification(s) pas encore envoyée(s) : reconnecte-toi au réseau avant de te déconnecter`); return; }
  await S.sb.auth.signOut().catch(() => {});
  await S.cache.clear().catch(() => {});
  S.lots = {}; S.rec = {}; S.plan = {}; S.taches = {}; S.cat = null; for (const k in SIG) delete SIG[k]; for (const k in BASE) delete BASE[k]; S.user = ''; S.login = {}; render(); status('Déconnecté', '');
}
function vLogin() {
  const l = S.login || {};
  return `<section class="card" style="max-width:420px;margin:8vh auto 0;width:100%"><h2>Connexion</h2>
    <div class="note">Production IBC · données partagées de la brasserie</div>
    <label class="fld"><span class="l">Adresse e-mail</span><span class="in"><input id="lg-email" type="email" autocomplete="username" value="${esc(l.email || '')}" enterkeyhint="next"></span></label>
    <label class="fld"><span class="l">Mot de passe</span><span class="in"><input id="lg-pw" type="password" autocomplete="current-password" enterkeyhint="go"></span></label>
    ${l.err ? `<div class="warnbox">${esc(l.err)}</div>` : ''}
    <button class="btn pri" data-act="login"${l.busy ? ' disabled' : ''} style="justify-content:center">${l.busy ? 'Connexion…' : 'Se connecter'}</button>
    <div class="note">Compte créé par l’administrateur de la brasserie (voir GUIDE). Mot de passe oublié : demande-lui de le réinitialiser.</div></section>`;
}
function loadScript(src) { return new Promise((ok, ko) => { const sc = document.createElement('script'); sc.src = src; sc.onload = () => ok(); sc.onerror = () => { sc.remove(); ko(new Error('script')); }; document.head.appendChild(sc); }); }
const toDocs = sd => { const d = {}; if (sd.cat) d['config/catalogue'] = sd.cat; for (const [k, c] of [['lots', 'lots'], ['rec', 'recettes'], ['plan', 'plan'], ['taches', 'taches']]) for (const [id, o] of Object.entries(sd[k] || {})) d[c + '/' + id] = o; return d; };
function ingest(docs) {
  for (const [p, o] of Object.entries(docs)) {
    const [c, id] = p.split('/');
    if (p === 'config/catalogue') S.cat = o; else if (c === 'lots') S.lots[id] = o; else if (c === 'recettes') S.rec[id] = o; else if (c === 'plan') S.plan[id] = o; else if (c === 'taches') S.taches[id] = o;
  }
}
function queue(kind, id = '') {
  durMemo = null;
  const k = kind + '|' + id, q = Q[k] || (Q[k] = {});
  q.dirty = true; clearTimeout(q.t); q.t = setTimeout(() => flush(kind, id), 600); status('Enregistrement…', 'pending');
}
async function flush(kind, id) {
  const k = kind + '|' + id, q = Q[k]; if (!q) return;
  if (q.busy) { q.again = true; return; }
  if (!Store) { status('Stockage indisponible : rien n’est enregistré', 'err'); return; }
  const o = objOf(kind, id); if (!o) { q.dirty = false; return; }
  q.busy = true; q.dirty = false;
  try { const c = clone(o), path = pathOf(kind, id); SIG[path] = stable(c); await Store.set(kind, id, c); auditEvent('update', path, { kind, id }); if (S.mode !== 'supa') status(S.volatile ? 'Stockage bloqué : saisies non conservées' : 'Enregistré', S.volatile ? 'err' : ''); }
  catch (e) { status(e?.code === 'quota_exceeded' ? 'Stockage plein : supprime d’anciens éléments' : e?.code === 'invalid_argument' ? 'Lecture seule : tu ne peux pas modifier' : 'Échec de l’enregistrement, réessaie', 'err'); }
  q.busy = false;
  if (q.again || q.dirty) { q.again = false; flush(kind, id); }
}
async function delDoc(kind, id) { try { const path = pathOf(kind, id); await Store.del(kind, id); delete SIG[path]; auditEvent('delete', path, { kind, id }); status('Supprimé', ''); } catch (e) { status('Échec de la suppression', 'err'); } }
function auditEvent(action, path, meta = {}) { if (!S.sb || S.mode !== 'supa' || !S.user) return; try { Promise.resolve(S.sb.rpc('ibc_audit_append', { p_action: action, p_path: path || '', p_meta: meta })).catch(() => {}); } catch (e) { /* l'historique ne bloque jamais une saisie */ } }
const isLocal = (kind, id) => { const q = Q[kind + '|' + id]; return !!(q && (q.busy || q.dirty)); };
const take = (kind, id, data) => { const p = pathOf(kind, id), s = stable(data); if (SIG[p] === s) return false; SIG[p] = s; return true; };

let pendingRender = false;
const typing = () => { const a = document.activeElement; return !!(a && app.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)); };
function maybeRender() { if (typing()) { pendingRender = true; return; } render(); }
app.addEventListener('focusout', () => setTimeout(() => { if (pendingRender && !typing()) { pendingRender = false; render(); } }, 50));

async function boot() {
  readHash(); render();
  if (STANDALONE) {
    const cfg = window.IBC_CONFIG || {};
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('./sw.js').catch(() => {});
    try { navigator.storage?.persist?.(); } catch (e) { /* facultatif */ }
    if (cfg.supabaseUrl && cfg.supabaseKey && window.supabase?.createClient) {
      S.mode = 'supa';
      let h = null; try { h = await idb('ibc-production-sync'); } catch (e) { h = null; }
      S.cache = h ? kv(h, 'docs') : memKv(); S.outbox = h ? kv(h, 'outbox') : memKv();
      let docs = {}, out = {}; try { docs = await S.cache.all(); out = await S.outbox.all(); } catch (e) { /* cache vide */ }
      for (const [p, e] of Object.entries(out)) OUT.set(p, e);
      for (const [p, o] of Object.entries(docs)) if (!OUT.has(p)) BASE[p] = clone(o); /* démarrage sans réseau : le cache = dernière version synchronisée */
      if (Object.keys(docs).length) { ingest(docs); for (const [p, o] of Object.entries(docs)) SIG[p] = stable(o); S.got = { cat: true, lots: true, rec: true, plan: true }; indexCat(); render(); }
      S.sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
      await supaStart(); return;
    }
    S.mode = 'local';
    let c; try { c = kv(await idb(), 'docs'); } catch (e) { c = memKv(); S.volatile = true; }
    Store = localStore(c);
    let docs = {}; try { docs = await c.all(); } catch (e) { docs = {}; }
    ingest(docs); S.got = { cat: true, lots: true, rec: true, plan: true }; indexCat();
    status(S.volatile ? 'Stockage bloqué : saisies non conservées' : cfgIssue() ? 'Supabase non relié' : 'Sur cet appareil', S.volatile || cfgIssue() ? 'err' : '');
    render(); return;
  }
  S.mode = 'cloud';
  let db = null;
  try { db = await window.claude?.use?.('db'); } catch (e) { db = null; }
  try { S.dl = await window.claude?.use?.('downloads'); } catch (e) { S.dl = null; }
  if (!db) { S.noDb = true; status('Base indisponible', 'err'); render(); return; }
  S.db = db; Store = cloudStore(db);
  const timer = setTimeout(() => { if (!S.got.lots) status('Données injoignables pour l’instant', 'err'); }, 10000);
  const onErr = e => { status(e?.code === 'revoked' ? 'Accès retiré' : 'Connexion perdue', 'err'); };
  const coll = (kind, bag) => s => {
    let ch = !S.got[kind === 'lot' ? 'lots' : kind];
    const ids = new Set();
    for (const d of s.docs) { ids.add(d.id); if (isLocal(kind, d.id)) continue; const data = d.data(); if (take(kind, d.id, data)) { bag()[d.id] = clone(data); ch = true; } }
    for (const id of Object.keys(bag())) if (!ids.has(id) && !isLocal(kind, id)) { delete bag()[id]; delete SIG[pathOf(kind, id)]; ch = true; }
    S.got[kind === 'lot' ? 'lots' : kind] = true;
    if (kind === 'lot' && !s.metadata?.fromCache) { clearTimeout(timer); if (!Object.values(Q).some(q => q.busy || q.dirty)) status('À jour', ''); }
    if (ch) maybeRender();
  };
  db.doc('config/catalogue').onSnapshot(s => {
    if (isLocal('cat', '')) return;
    const d = s.exists ? clone(s.data()) : null, first = !S.got.cat; S.got.cat = true;
    if (!take('cat', '', d) && !first) return;
    S.cat = d; indexCat(); maybeRender();
  }, onErr);
  db.collection('lots').onSnapshot(coll('lot', () => S.lots), onErr);
  db.collection('recettes').onSnapshot(coll('rec', () => S.rec), onErr);
  db.collection('plan').onSnapshot(coll('plan', () => S.plan), onErr);
  db.collection('taches').onSnapshot(coll('tache', () => S.taches), onErr);
}
