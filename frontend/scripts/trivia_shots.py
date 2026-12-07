"""Capturas de cada pantalla de la trivia (python scripts/trivia_shots.py <carpeta>)."""
import re, json, time, sys, os
from playwright.sync_api import sync_playwright
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/trivia-shots'; os.makedirs(OUT,exist_ok=True)
sess=json.dumps(json.dumps({'access_token':'tok','refresh_token':'r','expires_at':int(time.time())+3600,'expires_in':3600,'token_type':'bearer','user':{'id':'u','email':'t@t.com','aud':'authenticated','role':'authenticated','app_metadata':{},'user_metadata':{},'created_at':'2024-01-01T00:00:00Z'}}))
Q=lambda q,o,c,r: {'pregunta':q,'opciones':o,'correcta':c,'referencia':r}
QS={'preguntas':[Q('¿Qué hizo Dios en el principio?',['Creó los cielos y la tierra','Envió un diluvio','Llamó a Abraham','Dio la ley'],0,'Génesis 1:1'),
 Q('¿Cuál es el versículo más conocido sobre el amor de Dios?',['Salmo 23:1','Juan 3:16','Romanos 3:23','Mateo 5:3'],1,'Juan 3:16'),
 Q('¿Quién es el Buen Pastor?',['Moisés','David','Jesús','Pablo'],2,'Juan 10:11'),
 Q('¿Cuántos días estuvo Jonás en el pez?',['Uno','Tres','Siete','Cuarenta'],1,'Jonás 1:17'),
 Q('¿Qué fruto del Espíritu encabeza la lista en Gálatas 5?',['Paz','Fe','Amor','Gozo'],2,'Gálatas 5:22')]}
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900})
    ctx.add_init_script("localStorage.setItem('sb-127-auth-token', %s); localStorage.setItem('onboarding-done-u','true')" % sess)
    ctx.route(re.compile(r'127\.0\.0\.1:9'), lambda r: r.fulfill(status=200,content_type='application/json',body='{"onboarding_completo": true}' if '/profiles' in r.request.url else '[]'))
    ctx.route(re.compile(r'/api/trivia'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps(QS)))
    pg=ctx.new_page(); pg.goto('http://localhost:4173',wait_until='networkidle'); pg.wait_for_timeout(5500)
    pg.get_by_text(re.compile('herramientas',re.I)).first.click(); pg.wait_for_timeout(400)
    pg.get_by_role('button', name=re.compile('Trivia Bíblica')).first.click(); pg.wait_for_timeout(300)
    with ctx.expect_page() as pi: pg.get_by_role('button', name=re.compile('Abrir Trivia')).click()
    tp=pi.value; tp.set_viewport_size({'width':900,'height':760}); tp.wait_for_load_state(); tp.wait_for_timeout(1200)
    shot=lambda n: tp.screenshot(path=f'{OUT}/{n}.png')
    shot('1-inicio')
    tp.evaluate("setState({screen:'cargando'})"); tp.wait_for_timeout(700); shot('2-cargando')
    tp.evaluate("setState({screen:'inicio'})"); tp.wait_for_timeout(300)
    tp.locator('select').first.select_option(label='Juan'); tp.get_by_role('button', name='Comenzar partida').click()
    tp.get_by_text('¿Qué hizo Dios en el principio?').wait_for(timeout=8000); tp.wait_for_timeout(900); shot('3-pregunta')
    tp.keyboard.press('a'); tp.wait_for_timeout(450); shot('4-acierto-0.4s'); tp.wait_for_timeout(1400); shot('5-acierto-feedback')
    tp.keyboard.press(' '); tp.wait_for_timeout(900)
    tp.keyboard.press('a'); tp.wait_for_timeout(500); shot('6-error-0.5s'); tp.wait_for_timeout(1200); shot('7-error-feedback')
    for k in ('c','b','c'):
        tp.keyboard.press(' '); tp.wait_for_timeout(800); tp.keyboard.press(k); tp.wait_for_timeout(500)
    tp.keyboard.press(' '); tp.wait_for_timeout(2200); shot('8-resultado'); print('pantalla:', tp.evaluate('state.screen'))
    tp.set_viewport_size({'width':1920,'height':1080}); tp.wait_for_timeout(500); shot('9-tv-resultado')
    tp.get_by_role('button', name='Jugar de nuevo').click(); tp.wait_for_timeout(1800); shot('10-tv-pregunta')
    b.close()
