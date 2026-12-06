"""Smoke test en navegador real (Playwright + Chromium).

Verifica arranque sin errores, PWA (manifest, íconos, SW), accesibilidad de modales
(role, foco, trampa de Tab, Escape) y carga diferida de paneles. Simula la sesión de
Supabase con localStorage y mockea su API, así que no necesita credenciales.

    cd frontend
    VITE_SUPABASE_URL=http://127.0.0.1:9 VITE_SUPABASE_PUBLISHABLE_KEY=k \
      npx vite build --outDir /tmp/dist-smoke
    npx vite preview --outDir /tmp/dist-smoke --port 4173 &
    pip install playwright && playwright install chromium
    python scripts/smoke.py
"""
import re, json, time, sys
from playwright.sync_api import sync_playwright
BASE='http://localhost:4173'
def run():
  with sync_playwright() as p:
    b=p.chromium.launch()
    # ───────── A: sin sesión ─────────
    ctx=b.new_context(viewport={'width':1280,'height':800}, service_workers='allow')
    page=ctx.new_page(); errs=[]
    page.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)[:200]))
    page.on('console', lambda m: errs.append('CONSOLE '+m.text[:200]) if m.type=='error' and '127.0.0.1' not in m.text and 'ERR_' not in m.text and 'Failed to load resource' not in m.text else None)
    ctx.route(re.compile(r'127\.0\.0\.1:9'), lambda r: r.abort())
    page.goto(BASE, wait_until='networkidle'); page.wait_for_timeout(1500)
    print('A título:', page.title())
    print('A theme-color:', page.get_attribute('meta[name=theme-color]','content'))
    print('A fuente Inter cargada:', page.evaluate("document.fonts.ready.then(()=>document.fonts.check('16px Inter'))"))
    man=page.evaluate("fetch('/manifest.webmanifest').then(r=>r.json())")
    codes=[page.evaluate("u=>fetch(u).then(r=>r.status)", '/'+i['src']) for i in man['icons']]
    print('A manifest orientation:', man['orientation'], '· íconos http:', codes, '· apple-touch:', page.evaluate("fetch('/apple-touch-icon.png').then(r=>r.status)"))
    sw=page.evaluate("navigator.serviceWorker.getRegistration().then(r=>!!r)"); print('A service worker registrado:', sw)
    unnamed=page.evaluate("""[...document.querySelectorAll('button')].filter(b=>!(b.innerText||'').trim() && !b.getAttribute('aria-label') && !b.title).length""")
    print('A botones sin nombre accesible (pantalla de login):', unnamed)
    page.evaluate("window.dispatchEvent(new Event('vite:preloadError'))"); page.wait_for_timeout(300)
    t=page.query_selector('.pd-toast[role=alert]'); print('A toast de chunk perdido:', bool(t), '|', t.inner_text().replace('\n',' ')[:80] if t else '')
    page.screenshot(path='/tmp/shot-a.png'); print('A errores:', errs or 'ninguno'); ctx.close()
    # ───────── B: con sesión simulada ─────────
    ctx=b.new_context(viewport={'width':1280,'height':800})
    exp=int(time.time())+3600
    sess={'access_token':'x.y.z','refresh_token':'r','expires_at':exp,'expires_in':3600,'token_type':'bearer','user':{'id':'u-test','email':'t@t.com','aud':'authenticated','role':'authenticated','app_metadata':{},'user_metadata':{},'created_at':'2024-01-01T00:00:00Z'}}
    ctx.add_init_script("localStorage.setItem('sb-127-auth-token', %s); localStorage.setItem('onboarding-done-u-test','true')" % json.dumps(json.dumps(sess)))
    def sb(route):
      u=route.request.url
      body='{"onboarding_completo": true}' if '/profiles' in u else '[]'
      route.fulfill(status=200, content_type='application/json', body=body)
    ctx.route(re.compile(r'127\.0\.0\.1:9'), sb)
    page=ctx.new_page(); errs=[]; reqs=[]
    page.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)[:300]))
    page.on('console', lambda m: errs.append('CONSOLE '+m.text[:200]) if m.type=='error' and 'Failed to load resource' not in m.text else None)
    page.on('request', lambda r: reqs.append(r.url.split('/')[-1]) if '/assets/' in r.url else None)
    page.goto(BASE, wait_until='networkidle'); page.wait_for_timeout(2500)
    print('B editor visible (.ProseMirror):', bool(page.query_selector('.ProseMirror')))
    print('B chunks pesados cargados en el arranque:', [r for r in reqs if re.match(r'(ExegesisCanvas|tldraw|exportWord|exportPDF|jspdf|SlideGenerator|HelpModal)',r)] or 'ninguno ✔')
    unnamed=page.evaluate("""[...document.querySelectorAll('button')].filter(b=>!(b.innerText||'').trim() && !b.getAttribute('aria-label') && !b.title).length""")
    print('B botones sin nombre accesible:', unnamed)
    page.screenshot(path='/tmp/shot-b.png')
    # modal de ayuda
    btn=page.get_by_role('button', name=re.compile('ayuda',re.I)).first
    if btn.count():
        btn.focus(); btn.click(); page.wait_for_timeout(1200)
        d=page.query_selector('[role=dialog]'); print('B dialog Ayuda: role=dialog', bool(d), '· aria-modal', d.get_attribute('aria-modal') if d else None, '· label', d.get_attribute('aria-label') if d else None)
        inside=page.evaluate("document.querySelector('[role=dialog]').contains(document.activeElement)"); print('B foco dentro del modal:', inside)
        ok=True
        for _ in range(40):
            page.keyboard.press('Tab')
            if not page.evaluate("document.querySelector('[role=dialog]').contains(document.activeElement)"): ok=False; break
        print('B Tab x40 no se escapa del modal:', ok)
        page.keyboard.press('Escape'); page.wait_for_timeout(500)
        print('B Escape cierra:', page.query_selector('[role=dialog]') is None, '· foco vuelve al botón:', page.evaluate("document.activeElement && (document.activeElement.getAttribute('aria-label')||document.activeElement.title||document.activeElement.innerText||'').toLowerCase().includes('ayuda')"))
    else: print('B botón Ayuda no encontrado')
    # sub-panel lazy
    n0=len(reqs)
    sb_btn=page.get_by_role('button', name=re.compile('Buscar en la Biblia',re.I)).first
    if sb_btn.count():
        sb_btn.click(); page.wait_for_timeout(1500)
        print('B panel de búsqueda (lazy) pidió chunk:', [r for r in reqs[n0:]] or 'ninguno', '· visible:', page.get_by_role('button', name=re.compile('Cerrar buscador',re.I)).count()>0)
    else: print('B botón buscador no encontrado (¿hay que seleccionar versículo?)')
    page.screenshot(path='/tmp/shot-b2.png'); print('B errores:', errs or 'ninguno')
    b.close()
run()
