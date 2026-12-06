"""Capturas de pantalla + métrica de desborde horizontal, en varios tamaños y temas.

    (con el preview corriendo, ver scripts/smoke.py)
    python scripts/shots.py /tmp/shots-before
"""
import re, json, sys, time, os
from playwright.sync_api import sync_playwright
BASE='http://localhost:4173'; OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/shots'
os.makedirs(OUT, exist_ok=True)
VIEWPORTS={'desktop':(1440,900),'tablet-land':(1180,820),'tablet-port':(820,1180),'phone':(390,844)}
def session():
    return json.dumps(json.dumps({'access_token':'x.y.z','refresh_token':'r','expires_at':int(time.time())+3600,'expires_in':3600,'token_type':'bearer',
      'user':{'id':'u-test','email':'t@t.com','aud':'authenticated','role':'authenticated','app_metadata':{},'user_metadata':{},'created_at':'2024-01-01T00:00:00Z'}}))
def sb(route):
    route.fulfill(status=200, content_type='application/json', body='{"onboarding_completo": true}' if '/profiles' in route.request.url else '[]')
with sync_playwright() as p:
    b=p.chromium.launch()
    for theme in ('dark','light'):
        for name,(w,h) in VIEWPORTS.items():
            ctx=b.new_context(viewport={'width':w,'height':h})
            ctx.add_init_script("localStorage.setItem('sb-127-auth-token', %s); localStorage.setItem('onboarding-done-u-test','true'); localStorage.setItem('pd:theme','%s')" % (session(), theme))
            ctx.route(re.compile(r'127\.0\.0\.1:9'), sb)
            page=ctx.new_page(); page.goto(BASE, wait_until='networkidle'); page.wait_for_timeout(5200)
            if theme=='light': page.evaluate("document.body.classList.add('light-mode')"); page.wait_for_timeout(400)
            ov=page.evaluate("[document.documentElement.scrollWidth, window.innerWidth, document.body.scrollWidth]")
            print(f'{theme:5s} {name:12s} scrollW={ov[0]} innerW={ov[1]} bodyW={ov[2]}', '← DESBORDA' if ov[0]>ov[1]+1 else '')
            page.screenshot(path=f'{OUT}/{theme}-{name}.png'); ctx.close()
    b.close()
