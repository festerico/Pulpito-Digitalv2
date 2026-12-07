"""Recorrido de la Fase 5 en Chromium real: exportar Markdown, plantillas, historial de
versiones (guardar/restaurar + autosave) y verificación de citas confesionales.
Misma preparación que scripts/smoke.py (preview + Supabase simulado).

    python scripts/fase5.py
"""
import re, json, time, sys
from playwright.sync_api import sync_playwright
BASE='http://localhost:4173'
AXE=open('node_modules/axe-core/axe.min.js').read()
sess=json.dumps(json.dumps({'access_token':'x.y.z','refresh_token':'r','expires_at':int(time.time())+3600,'expires_in':3600,'token_type':'bearer','user':{'id':'u-test','email':'t@t.com','aud':'authenticated','role':'authenticated','app_metadata':{},'user_metadata':{},'created_at':'2024-01-01T00:00:00Z'}}))
FAKE_AI = ("Este pasaje enseña la mediación de Cristo (Confesión de Westminster 8.5) y nuestro único consuelo "
           "(Catecismo de Heidelberg, pregunta 1). Algunos citan la Confesión Belga art. 99, y el Catecismo Menor, P. 1.")
saves=[]; fails=[]
def check(name, cond, extra=''):
    print(('✔ ' if cond else '✘ ')+name, extra); 
    if not cond: fails.append(name)
def sb(route):
    r=route.request
    if '/rest/v1/sermons' in r.url and r.method in ('POST','PATCH','PUT'): saves.append(r.method)
    route.fulfill(status=200, content_type='application/json', body='{"onboarding_completo": true}' if '/profiles' in r.url else '[]')
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900}, accept_downloads=True)
    ctx.add_init_script("localStorage.setItem('sb-127-auth-token', %s); localStorage.setItem('onboarding-done-u-test','true')" % sess)
    ctx.route(re.compile(r'127\.0\.0\.1:9'), sb)
    ctx.route(re.compile(r'/api/exegesis'), lambda r: r.fulfill(status=200, content_type='text/plain; charset=utf-8', body=FAKE_AI))
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type=='error' and 'Failed to load resource' not in m.text else None)
    pg.goto(BASE, wait_until='networkidle'); pg.wait_for_timeout(5500)
    editor_text=lambda: pg.evaluate("document.querySelector('.ProseMirror').innerText")
    def menu(item):
        pg.get_by_role('button', name='Más acciones').click(); pg.get_by_role('button', name=re.compile(item)).click()

    # 1) Exportar Markdown
    pg.get_by_role('button', name='Más acciones').click()
    items=[pg.get_by_role('button', name=re.compile(n)).count()>0 for n in ('Cargar plantilla','Historial de versiones','Exportar Markdown')]
    check('menú con las 3 acciones', all(items))
    with pg.expect_download() as d: pg.get_by_role('button', name=re.compile('Exportar Markdown')).click()
    dl=d.value; path=dl.path(); md=open(path,encoding='utf-8').read()
    check('descarga .md con el título como nombre', dl.suggested_filename=='titulo-del-sermon.md', dl.suggested_filename)
    check('markdown con # y ##', md.startswith('# Título del Sermón') and '## 1. Introducción' in md)

    # 2) Plantillas (con confirmación y copia previa)
    menu('Cargar plantilla'); pg.wait_for_timeout(500)
    dlg=pg.query_selector('[role=dialog]')
    check('selector de plantillas accesible', bool(dlg) and dlg.get_attribute('aria-modal')=='true' and dlg.get_attribute('aria-label')=='Elegir plantilla de sermón')
    check('5 plantillas', len(pg.query_selector_all('.pd-tpl'))==5)
    pg.screenshot(path='/tmp/f5-templates.png')
    pg.locator('.pd-tpl', has_text='Expositivo').click(); pg.wait_for_timeout(400)
    check('pide confirmación antes de reemplazar', pg.query_selector('[role=alertdialog]') is not None)
    pg.get_by_role('button', name='Reemplazar').click(); pg.wait_for_timeout(600)
    t=editor_text()
    check('plantilla aplicada', '2. Observación' in t and '1. Introducción' not in t)

    # 3) Historial: la copia previa existe y se puede restaurar
    n_before=len(saves)
    menu('Historial de versiones'); pg.wait_for_timeout(800)
    check('historial lista "Antes de cargar plantilla"', pg.locator('.pd-ver', has_text='Antes de cargar plantilla').count()==1)
    pg.locator('.pd-ver', has_text='Antes de cargar plantilla').click()
    check('vista previa con el contenido anterior', '1. Introducción' in pg.inner_text('.pd-hist-text'))
    pg.screenshot(path='/tmp/f5-history.png')
    pg.add_script_tag(content=AXE)
    v=pg.evaluate("axe.run(document.querySelector('.pd-modal'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa']}}).then(r=>r.violations.map(v=>v.id+' ×'+v.nodes.length))")
    check('axe en el modal de historial', v==[], str(v))
    pg.get_by_role('button', name='Restaurar esta versión').click(); pg.wait_for_timeout(300)
    pg.get_by_role('button', name='Restaurar', exact=True).click(); pg.wait_for_timeout(3800)
    t=editor_text()
    check('versión restaurada en el editor', '1. Introducción' in t and '2. Observación' not in t)
    check('se disparó el autosave tras plantilla/restaurar', len(saves)>n_before, f'{len(saves)-n_before} escrituras')
    menu('Historial de versiones'); pg.wait_for_timeout(700)
    check('queda copia "Antes de restaurar"', pg.locator('.pd-ver', has_text='Antes de restaurar').count()==1)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    check('Escape cierra el historial', pg.query_selector('.pd-modal') is None)

    # 4) Verificación de citas
    pg.get_by_text(re.compile('herramientas',re.I)).first.click(); pg.wait_for_timeout(600)
    pg.locator('.verse-text').first.click(); pg.wait_for_timeout(300)
    pg.get_by_role('button', name=re.compile('Exégesis')).first.click(); pg.wait_for_timeout(1800)
    cc=pg.query_selector('.cc')
    check('panel de referencias confesionales', cc is not None)
    if cc:
        summary=cc.query_selector('summary').inner_text().replace('\n',' ')
        check('1 existe / 1 inexistente / 2 sin contrastar o similar', '2 existen' in summary and '1 no existen' in summary and '1 sin contrastar' in summary, summary)
        check('abierto por defecto al haber una inexistente', cc.get_attribute('open') is not None)
        body=cc.inner_text()
        check('muestra el texto real de Westminster 8.5', 'perfect obedience' in body)
        check('explica la cita inventada', 'tiene 37' in body)
        cc.scroll_into_view_if_needed(); pg.screenshot(path='/tmp/f5-citas.png')
        v=pg.evaluate("axe.run(document.querySelector('.cc'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa']}}).then(r=>r.violations.map(v=>v.id+' ×'+v.nodes.length))")
        check('axe en el panel de citas', v==[], str(v))
    check('sin errores de consola', not errs, str(errs[:3]))
    b.close()
print('\nRESULTADO:', 'TODO OK' if not fails else f'{len(fails)} FALLOS: {fails}')
raise SystemExit(1 if fails else 0)
