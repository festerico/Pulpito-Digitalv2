"""Trivia bíblica en Chromium real: ventana aparte, token por mensajes, preguntas
(API simulada) y textos de los versículos leídos de la Biblia LOCAL (sin api.bible).
Misma preparación que scripts/smoke.py.

    python scripts/trivia.py
"""
import re, json, time
from playwright.sync_api import sync_playwright
TOKEN='tok-test-123'
sess=json.dumps(json.dumps({'access_token':TOKEN,'refresh_token':'r','expires_at':int(time.time())+3600,'expires_in':3600,'token_type':'bearer','user':{'id':'u-test','email':'t@t.com','aud':'authenticated','role':'authenticated','app_metadata':{},'user_metadata':{},'created_at':'2024-01-01T00:00:00Z'}}))
QS={'preguntas':[{'pregunta':'¿Cuál es el único Dios según Juan 3:16?','opciones':['El Padre','Nadie','Baal','Zeus'],'correcta':0,'referencia':'Juan 3:16'},
                 {'pregunta':'¿Quién creó los cielos y la tierra?','opciones':['Dios','El sol','Satanás','Los ángeles'],'correcta':0,'referencia':'Génesis 1:1'}]}
auth=[]; verse_calls=[]; fails=[]
def check(name, cond, extra=''):
    print(('✔ ' if cond else '✘ ')+name, extra)
    if not cond: fails.append(name)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900})
    ctx.add_init_script("localStorage.setItem('sb-127-auth-token', %s); localStorage.setItem('onboarding-done-u-test','true')" % sess)
    ctx.route(re.compile(r'127\.0\.0\.1:9'), lambda r: r.fulfill(status=200,content_type='application/json',body='{"onboarding_completo": true}' if '/profiles' in r.request.url else '[]'))
    def trivia(route):
        auth.append(route.request.headers.get('authorization')); route.fulfill(status=200,content_type='application/json',body=json.dumps(QS))
    ctx.route(re.compile(r'/api/trivia'), trivia)
    ctx.on('request', lambda r: verse_calls.append(r.url) if '/api/verse' in r.url or '/api/bible/' in r.url else None)
    pg=ctx.new_page(); errs=[]
    pg.goto('http://localhost:4173',wait_until='networkidle'); pg.wait_for_timeout(5500)
    pg.get_by_text(re.compile('herramientas',re.I)).first.click(); pg.wait_for_timeout(500)
    pg.get_by_role('button', name=re.compile('Trivia Bíblica')).first.click(); pg.wait_for_timeout(400)
    with ctx.expect_page() as pi: pg.get_by_role('button', name=re.compile('Abrir Trivia')).click()
    tp=pi.value; tp.on('pageerror', lambda e: errs.append(str(e)[:160])); tp.wait_for_load_state(); tp.wait_for_timeout(800)
    check('ventana de trivia abierta con opener', tp.evaluate('!!window.opener'))
    tp.locator('select').first.select_option(label='Juan')
    tp.get_by_role('button', name='Comenzar partida').click()
    tp.get_by_text('¿Cuál es el único Dios según Juan 3:16?').wait_for(timeout=8000)
    check('preguntas generadas (antes: apiFetch is not defined)', True)
    check('el pedido lleva el token de la sesión', auth and auth[0]==f'Bearer {TOKEN}', str(auth[:1]))
    tp.get_by_role('button', name=re.compile('El Padre')).first.click(); tp.wait_for_timeout(1500)
    body=tp.inner_text('body')
    check('muestra el texto de Juan 3:16 desde la Biblia local', 'amó Dios al mundo' in body or 'amó tanto' in body or 'tal manera amó' in body, body[body.find('Porque'):body.find('Porque')+80].replace('\n',' '))
    check('no se llamó a api.bible (/api/verse, /api/bible)', not verse_calls, str(verse_calls))
    tp.screenshot(path='/tmp/trivia.png')

    # ── v1.7: teclado, sonido, lectores de pantalla, escala de TV, movimiento reducido ──
    live=lambda: tp.inner_text('#sr-live')
    ww=tp.evaluate("({w:innerWidth,h:innerHeight})")
    if ww['w']>=1240 and ww['w']/ww['h']>=1.5:
        pos=tp.evaluate("[...document.querySelectorAll('.opt')].map(o=>{const r=o.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top)]})")
        check('disposición ancha: las opciones van en 2×2', pos[0][1]==pos[1][1] and pos[2][1]==pos[3][1] and pos[0][1]<pos[2][1] and pos[0][0]<pos[1][0], str(pos))
    check('anuncia el acierto a lectores de pantalla', 'Correcto' in live(), live())
    tp.keyboard.press(' '); tp.wait_for_timeout(500)
    check('Espacio avanza a la pregunta 2 (una sola vez)', tp.evaluate('state.idx')==1, str(tp.evaluate('state.idx')))
    check('anuncia la pregunta nueva con sus opciones', 'Pregunta 2 de 2' in live() and 'A: Dios' in live(), live()[:90])
    tp.keyboard.press('1'); tp.wait_for_timeout(500)
    check('tecla 1 responde la opción A', tp.evaluate('state.sel')==0 and tp.query_selector('.opt.correct') is not None)
    tp.keyboard.press('m'); tp.wait_for_timeout(150)
    check('tecla M silencia y se recuerda', tp.get_attribute('#pd-mute','aria-pressed')=='true' and tp.evaluate("localStorage.getItem('trivia-muted')")=='1')
    tp.keyboard.press('m'); tp.wait_for_timeout(150)
    check('M de nuevo reactiva el sonido', tp.get_attribute('#pd-mute','aria-pressed')=='false')
    tp.keyboard.press(' '); tp.wait_for_timeout(900)
    check('termina en el resultado', tp.evaluate('state.screen')=='resultado')
    tp.keyboard.press(' '); tp.wait_for_timeout(300)
    check('Espacio en el resultado no rompe nada', tp.evaluate('state.screen')=='resultado')
    check('el puntaje final cuenta hasta 2', tp.inner_text('.score-big').strip().startswith('2'), tp.inner_text('.score-big')[:6])
    check('lo decorativo se oculta a lectores de pantalla', tp.get_attribute('.landscape-wrap','aria-hidden')=='true')
    z1=tp.evaluate("document.getElementById('app').style.zoom")
    tp.set_viewport_size({'width':1920,'height':1080}); tp.wait_for_timeout(300)
    z2=float(tp.evaluate("document.getElementById('app').style.zoom"))
    check('en pantalla de TV la tarjeta se agranda', z2>1.2 and float(z1)==1.0, f'{z1} → {z2}')
    tp.screenshot(path='/tmp/trivia-tv-resultado.png')
    tp.emulate_media(reduced_motion='reduce'); tp.wait_for_timeout(200)
    dur=tp.evaluate("getComputedStyle(document.querySelector('.btn-primary'),'::after').animationDuration")
    check('movimiento reducido apaga las animaciones', dur in ('1e-05s','0.00001s'), dur)
    check('sin errores en la ventana de la trivia', not errs, str(errs))
    b.close()
print('\nRESULTADO:', 'TODO OK' if not fails else f'{len(fails)} FALLOS: {fails}')
raise SystemExit(1 if fails else 0)
