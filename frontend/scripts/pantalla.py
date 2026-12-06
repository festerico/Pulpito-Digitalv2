"""Captura el modo Pantalla (lectura/púlpito) — python scripts/pantalla.py <salida.png>"""
import re, json, time, sys
from playwright.sync_api import sync_playwright
sess=json.dumps(json.dumps({'access_token':'x.y.z','refresh_token':'r','expires_at':int(time.time())+3600,'expires_in':3600,'token_type':'bearer','user':{'id':'u-test','email':'t@t.com','aud':'authenticated','role':'authenticated','app_metadata':{},'user_metadata':{},'created_at':'2024-01-01T00:00:00Z'}}))
with sync_playwright() as p:
  b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1280,'height':800})
  ctx.add_init_script("localStorage.setItem('sb-127-auth-token', %s); localStorage.setItem('onboarding-done-u-test','true')" % sess)
  ctx.route(re.compile(r'127\.0\.0\.1:9'), lambda r: r.fulfill(status=200,content_type='application/json',body='{"onboarding_completo": true}' if '/profiles' in r.request.url else '[]'))
  pg=ctx.new_page(); pg.goto('http://localhost:4173',wait_until='networkidle'); pg.wait_for_timeout(2500)
  pg.get_by_role('button', name=re.compile(r'^Pantalla$')).first.click(); pg.wait_for_timeout(5500)
  pg.screenshot(path=sys.argv[1]); print('ok', sys.argv[1]); b.close()
