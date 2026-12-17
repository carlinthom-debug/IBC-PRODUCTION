#!/usr/bin/env python3
"""Robot de non-régression de Production IBC.

Usage :
    python3 outils/robot.py SAUVEGARDE.json [--ref outils/reference.json] [--maj-ref]

SAUVEGARDE.json : une sauvegarde exportée depuis l'appli (Menu ⋯ › Exporter une sauvegarde).
Elle n'est jamais copiée dans le dépôt (données de la brasserie).

Ce que fait le robot, sur une copie locale de l'appli (sans Supabase, sans réseau) :
  1. Instantané : calculs de chaque lot et recette + HTML de chaque écran, comparés à la référence.
  2. Clics : chaque bouton de chaque écran (bureau et atelier), en relevant toute erreur JavaScript.
  3. Saisie : du texte (dont du texte piège) tapé dans chaque champ de chaque écran et dans la recherche.
  4. tests.html : les vérifications de formules.
  Et sur 4 largeurs d'écran (360, 390, 768, 1 366 px) : aucun texte ne doit en chevaucher un autre.
  5. Lecture des bons de livraison : PDF générés (tableau, sans tableau, 2 pages, facture, anglais).
La politique de sécurité du contenu (CSP) de _headers est appliquée pendant tous les tests :
une violation est comptée comme une erreur.

Prérequis : pip install playwright reportlab ; playwright install chromium
"""
import argparse, functools, http.server, json, os, re, socketserver, sys, tempfile, threading

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument('donnees'); ap.add_argument('--ref', default=os.path.join(RACINE, 'outils', 'reference.json'))
ap.add_argument('--maj-ref', action='store_true', help='enregistre l’instantané comme nouvelle référence')
ap.add_argument('--seulement', help='ne parcourir que ces écrans (séparés par des virgules)')
ap.add_argument('--chrome', default=os.environ.get('CHROME'), help='chemin d’un Chrome à utiliser (facultatif)')
A = ap.parse_args()
D = json.load(open(A.donnees, encoding='utf8'))

# ---------------------------------------------------------------- serveur local de l'appli
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=RACINE)); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}'

def csp_du_depot():
    t = open(os.path.join(RACINE, '_headers'), encoding='utf8').read()
    m = re.search(r'Content-Security-Policy:\s*(.+)', t); return m.group(1).strip() if m else None
CSP = csp_du_depot()

from playwright.sync_api import sync_playwright
INIT = ("window.__ev = s => (0, eval)(s); window.open = () => null; window.print = () => null; try { localStorage.setItem('ibc-atelier', '0') } catch (e) {}"
        "document.addEventListener('securitypolicyviolation', e => console.error('CSP-VIOL ' + e.violatedDirective + ' ' + (e.sourceFile || '') + ':' + e.lineNumber + ' ' + JSON.stringify(e.sample || '')));")
LOAD = """(d) => __ev(`(() => { window.cfgIssue = () => ''; S.cat = ${JSON.stringify(d.cat)}; indexCat(); S.lots = ${JSON.stringify(d.lots)}; S.rec = ${JSON.stringify(d.rec)};
  S.plan = ${JSON.stringify(d.plan)}; S.taches = ${JSON.stringify(d.taches || {})}; S.got = { cat: true, lots: true, rec: true, plan: true, tache: true }; S.role = 'admin'; render(); })()`)"""
erreurs = {}
def note(cat, msg): erreurs.setdefault(cat, []).append(msg)

with sync_playwright() as p:
    b = p.chromium.launch(**({'executable_path': A.chrome} if A.chrome else {}), args=['--no-sandbox'])

    def page(w=1300, h=900, charger=True):
        ctx = b.new_context(viewport={'width': w, 'height': h}, accept_downloads=False); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e).split('\n')[0]))
        pg.on('console', lambda m: ('CSP-VIOL' in m.text) and errs.append(m.text[:240]))
        pg.on('dialog', lambda dl: dl.dismiss())
        pg.add_init_script(INIT)
        pg.route('**/config.js', lambda r: r.fulfill(body='window.IBC_CONFIG={}', content_type='application/javascript'))
        pg.route('**/sw.js', lambda r: r.abort())
        pg.route(lambda u: not u.startswith(URL), lambda r: r.abort())          # aucun appel extérieur pendant les tests
        if CSP:
            def avec_csp(route):
                r = route.fetch(); hd = dict(r.headers); hd['content-security-policy'] = CSP; route.fulfill(response=r, headers=hd)
            pg.route('**/index.html*', avec_csp)
        pg.goto(URL + '/index.html'); pg.wait_for_timeout(800)
        if charger: pg.evaluate(LOAD, D); pg.wait_for_timeout(200)
        ev = lambda js: pg.evaluate('(j) => __ev(j)', js)
        return ctx, pg, errs, ev

    # écrans à parcourir (premier lot et première recette des données)
    ctx, pg, errs, ev = page()
    lot0 = ev("Object.keys(S.lots).sort().slice(-1)[0] || ''"); rec0 = ev("Object.keys(S.rec)[0] || ''")
    VUES = json.loads(ev('JSON.stringify(VIEWS)'))
    ctx.close()
    ETATS = [(v, f"go('{v}')") for v in VUES] + [
        ('recette', f"S.rsel={json.dumps(rec0)};S.recOpen=true;go('recettes')"),
        ('brassage-lot', f"go('brassage',{{cur:{json.dumps(lot0)},batch:0}})"),
        ('lot', f"go('lots',{{sel:{json.dumps(lot0)},lotOpen:true}})"),
        ('stock-bl', "go('stock');S.stk={kind:'bl',d:TODAY,lignes:[],msg:'',raw:''};render()"),
        ('menu', "go('accueil');S.menu=true;renderMenu()"),
        ('at-jour', "S.atelier=true;S.atTab='jour';render()"), ('at-mesure', "S.atelier=true;S.atTab='mesure';render()"),
        ('at-cuves', "S.atelier=true;S.atTab='cuves';render()"), ('at-brass', "S.atelier=true;S.atTab='brass';render()")]

    if A.seulement: ETATS = [e for e in ETATS if e[0] in A.seulement.split(',')]
    # 1. instantané
    ctx, pg, errs, ev = page()
    snap = {'calc': json.loads(ev('JSON.stringify(Object.fromEntries(Object.entries(S.lots).map(([k,l])=>[k,calc(l)])))')),
            'rec': json.loads(ev('JSON.stringify(Object.fromEntries(Object.entries(S.rec).map(([k,r])=>[k,{c:recCalc(r),a:recAutoVals(r),e:eauAttendue(r)}])))')),
            'vues': {}}
    for v in VUES:
        ev(f"go('{v}')"); pg.wait_for_timeout(250)
        snap['vues'][v] = re.sub(r'\?v=[\w-]+', '', pg.inner_html('#app'))
    for e in errs: note('instantané', e)
    ctx.close()
    if A.maj_ref or not os.path.exists(A.ref):
        json.dump(snap, open(A.ref, 'w', encoding='utf8'), ensure_ascii=False); print('référence enregistrée :', A.ref)
    else:
        ref = json.load(open(A.ref, encoding='utf8'))
        if ref['calc'] != snap['calc']: note('instantané', 'calculs des lots différents de la référence : ' + ', '.join(k for k in snap['calc'] if ref['calc'].get(k) != snap['calc'][k])[:300])
        if ref['rec'] != snap['rec']: note('instantané', 'calculs des recettes différents : ' + ', '.join(k for k in snap['rec'] if ref['rec'].get(k) != snap['rec'][k])[:300])
        diff = [v for v in snap['vues'] if ref['vues'].get(v) != snap['vues'][v]]
        if diff: print('⚠ écrans dont le HTML a changé (normal si tu les as modifiés) :', ', '.join(diff))

    # 2. clics et 3. saisie
    SKIP = re.compile(r'^(del|rm|imp|exp|t-del|okc|reset|import|restore|logout|export|xlsx|archive|print|qr|bk-now|push|notif|big|menu)')
    PIEGES = ['I042', '12,5', '<img src=x onerror=alert(1)>', "l'été \"x\"", '-3', '']
    clics = saisies = 0
    for nom, js in ETATS:
        ctx, pg, errs, ev = page(390 if nom.startswith('at-') else 1300)
        ev(js); pg.wait_for_timeout(250)
        for e in errs: note(nom, 'ouverture : ' + e)
        errs.clear()
        sigs = pg.evaluate("""() => [...new Set([...document.querySelectorAll('#app [data-act],#app [data-at],#sheet [data-act],#menu [data-act]')]
            .filter(e => !e.disabled && e.offsetParent).map(e => (e.dataset.act || e.dataset.at) + '|' + (e.dataset.v || e.dataset.k || e.dataset.id || e.dataset.t || '')))]""")
        for s in sigs[:60]:
            if SKIP.match(s.split('|')[0]): continue
            ev(js + ';S.confirm=null'); pg.wait_for_timeout(80)
            ok = pg.evaluate("""(s) => { const [a, v] = s.split('|'); for (const e of document.querySelectorAll('[data-act],[data-at]')) if (!e.disabled && e.offsetParent && (e.dataset.act || e.dataset.at) === a && (e.dataset.v || e.dataset.k || e.dataset.id || e.dataset.t || '') === v) { e.setAttribute('data-robot', '1'); return true; } return false; }""", s)
            if not ok: continue
            try: pg.click('[data-robot="1"]', timeout=1200, force=True); clics += 1
            except Exception: pass
            pg.wait_for_timeout(100)
            for e in dict.fromkeys(errs): note(nom, f'clic {s} : {e}')
            errs.clear()
        # saisie dans chaque champ texte ou nombre visible
        ev(js); pg.wait_for_timeout(150)
        n = pg.evaluate("() => { let i = 0; for (const e of document.querySelectorAll('#app input:not([type=file]):not([type=checkbox]):not([type=radio]):not([type=date]), #app textarea, #sheet input:not([type=file]):not([type=checkbox]):not([type=date]), #sheet textarea')) if (e.offsetParent && !e.disabled && !e.readOnly) e.setAttribute('data-saisie', i++); return i; }")
        for i in range(min(n, 25)):
            for t in PIEGES[:3]:
                try:
                    pg.fill(f'[data-saisie="{i}"]', t, timeout=800); pg.dispatch_event(f'[data-saisie="{i}"]', 'change', timeout=500); saisies += 1
                except Exception: break
            pg.wait_for_timeout(40)
        for e in dict.fromkeys(errs): note(nom, 'saisie : ' + e)
        errs.clear(); ctx.close()
    # 2 bis. textes qui se chevauchent (téléphone, tablette, ordinateur) : outils/chevauchements.js
    CHEV = open(os.path.join(RACINE, 'outils', 'chevauchements.js'), encoding='utf8').read()
    for (w, h) in [(360, 740), (390, 844), (768, 1024), (1366, 768)]:
        ctx, pg, errs, ev = page(w, h)
        for nom, js in ETATS + [('recherche', "go('accueil');searchOpen();const q=document.querySelector('#srch-q');q.value='i0';q.dispatchEvent(new Event('input',{bubbles:true}))")]:
            if nom.startswith('at-') and w > 800: continue
            try: ev("S.menu=false;S.edit=null;S.addBrew=null;S.fermSheet=null;S.stk=null;S.atelier=false;" + js)
            except Exception: continue
            pg.wait_for_timeout(250)
            r = pg.evaluate(CHEV)
            for c in r['collisions'][:3]: note('chevauchements', f"{nom} @{w}px : « {c['a']} » sur « {c['b']} »")
            for s2 in r['spill'][:2]: note('chevauchements', f'{nom} @{w}px : texte qui déborde {s2}')
        ctx.close()
    # recherche : tapée lettre par lettre
    ctx, pg, errs, ev = page()
    for q in ['roller', 'I0', 'F4', 'malt', '<b>', 'zzz', 'é']:
        pg.keyboard.press('Escape'); pg.keyboard.press('/'); pg.wait_for_timeout(100)
        try: pg.type('#srch-q', q, delay=15); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); saisies += 1
        except Exception as e: note('recherche', f'« {q} » : champ introuvable ({str(e)[:60]})')
        pg.wait_for_timeout(120)
    for e in dict.fromkeys(errs): note('recherche', e)
    ctx.close()

    # 4. tests.html
    ctx = b.new_context(); pg = ctx.new_page()
    pg.route('**/config.js', lambda r: r.fulfill(body='window.IBC_CONFIG={}', content_type='application/javascript'))
    pg.goto(URL + '/tests.html'); pg.wait_for_timeout(1500)
    out = pg.evaluate('() => window.__testsResult ? window.__testsResult.out : null') or []
    for x in out:
        if not x['ok']: note('tests.html', f"{x['groupe']} · {x['nom']} : {x['detail']}")
    ctx.close()

    # 5. lecture des bons de livraison (PDF générés)
    try:
        sys.path.insert(0, os.path.join(RACINE, 'outils')); import documents_test
        dossier = tempfile.mkdtemp(); verite = documents_test.generer(dossier)
        ctx, pg, errs, ev = page()
        pg.evaluate("(c) => __ev(`S.cat = ${JSON.stringify(Object.fromEntries(Object.entries(c).map(([k, l]) => [k, l.map(n => ({ n }))])))}; S.taches = {}; indexCat && indexCat()`)", documents_test.CATALOGUE)
        bons = tot = 0
        for fn, t in verite.items():
            data = open(os.path.join(dossier, fn), 'rb').read()
            r = pg.evaluate("""async ([b64, fn, kind]) => { const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const f = new File([bin], fn, { type: 'application/pdf' });
                const rows = await docFromPdf(f); return docParse(rows, kind); }""", [__import__('base64').b64encode(data).decode(), fn, t['kind']])
            for k in ['fourn', 'd', 'ref']:
                tot += 1; bons += (r[k] or '').lower() == t[k].lower()
                if (r[k] or '').lower() != t[k].lower(): note('documents', f'{fn} {k} : {r[k]!r} au lieu de {t[k]!r}')
            if len(r['lignes']) != len(t['lignes']): note('documents', f"{fn} : {len(r['lignes'])} lignes au lieu de {len(t['lignes'])}")
            for e, l in zip(t['lignes'], r['lignes']):
                for k, v in e.items():
                    tot += 1; good = (l.get(k) == v) if k != 'n' else (v is None and not l['ok']) or l['n'] == v; bons += good
                    if not good: note('documents', f"{fn} ligne {l.get('src')} {k} : {l.get(k)!r} au lieu de {v!r}")
        for e in errs: note('documents', e)
        print(f'documents : {bons}/{tot} valeurs retrouvées'); ctx.close()
    except ImportError as e:
        print('documents : test sauté (', e, ')')
    b.close()

print(f'clics : {clics} · saisies : {saisies} · tests.html : {sum(x["ok"] for x in out)}/{len(out)}')
if erreurs:
    print('\n✘ PROBLÈMES TROUVÉS'); print(json.dumps(erreurs, ensure_ascii=False, indent=1)); sys.exit(1)
print('✔ Aucun problème trouvé')
