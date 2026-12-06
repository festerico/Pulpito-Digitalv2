"""Auditoría de accesibilidad con axe-core (WCAG 2 A/AA) en tema oscuro y claro,
con el panel de herramientas abierto. Falla (exit 1) si hay violaciones.

    (con el preview corriendo y Chromium instalado, ver scripts/smoke.py)
    python scripts/axe.py
"""
import re, json, time, sys, collections
from playwright.sync_api import sync_playwright
BASE='http://localhost:4173'
AXE=open('node_modules/axe-core/axe.min.js').read()
TOTAL=0
sess=json.dumps(json.dumps({'access_token':'x.y.z','refresh_token':'r','expires_at':int(time.time())+3600,'expires_in':3600,'token_type':'bearer','user':{'id':'u-test','email':'t@t.com','aud':'authenticated','role':'authenticated','app_metadata':{},'user_metadata':{},'created_at':'2024-01-01T00:00:00Z'}}))
def sb(r): r.fulfill(status=200, content_type='application/json', body='{"onboarding_completo": true}' if '/profiles' in r.request.url else '[]')
with sync_playwright() as p:
  b=p.chromium.launch()
  for theme in ('dark','light'):
    ctx=b.new_context(viewport={'width':1440,'height':900})
    ctx.add_init_script("localStorage.setItem('sb-127-auth-token', %s); localStorage.setItem('onboarding-done-u-test','true')" % sess)
    ctx.route(re.compile(r'127\.0\.0\.1:9'), sb)
    page=ctx.new_page(); page.goto(BASE, wait_until='networkidle'); page.wait_for_timeout(5200)
    if theme=='light': page.evaluate("document.body.classList.add('light-mode')"); page.wait_for_timeout(400)
    try: page.get_by_text(re.compile('herramientas',re.I)).first.click(timeout=3000); page.wait_for_timeout(800)
    except Exception as e: print('no abrió herramientas', str(e)[:60])
    page.add_script_tag(content=AXE)
    res=page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa']}}).then(r=>r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,nodes:v.nodes.slice(0,40).map(n=>({t:n.target.join(' '),d:(n.any[0]&&n.any[0].data)||null,h:n.html.slice(0,90)}))})))")
    print(f'\n===== {theme.upper()} =====')
    for v in sorted(res,key=lambda v:-v['n']):
      TOTAL+=v['n']
      print(f"{v['id']:28s} {v['impact']:9s} nodos={v['n']}")
      if v['id']=='color-contrast':
        c=collections.Counter()
        for n in v['nodes']:
          d=n['d'] or {}
          c[(d.get('fgColor'),d.get('bgColor'),str(d.get('contrastRatio')))]+=1
        for (fg,bg,r),k in c.most_common(8): print(f'    fg={fg} bg={bg} ratio={r} ×{k}')
        for n in v['nodes']: print('       ->', n['t'][-60:], '|', n['h'][:110])
      else:
        for n in v['nodes'][:3]: print('    ',n['h'])
    ctx.close()
  b.close()
print('\nTOTAL de nodos con violaciones:', TOTAL)
raise SystemExit(1 if TOTAL else 0)
