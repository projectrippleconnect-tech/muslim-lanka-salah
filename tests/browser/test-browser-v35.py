"""Headless Chrome test of v35: the compact Nearby tab (owner screenshots, 6 Dec 2026).

The three feature tiles and the start of the mosque list must show at one glance; no "Update map directory";
one short status line; a 5/10/25/50 km radius that is remembered; EN/TA/SI; small phones; no location sent.
"""
import http.server, threading, os, json, re
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v35.html')).read_bytes()
REQUESTS = []


class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        REQUESTS.append(self.path)
        body = HTML if self.path == '/' else b'{}'
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8' if self.path == '/' else 'application/json'); self.end_headers(); self.wfile.write(body)

    def do_POST(self):
        REQUESTS.append('POST ' + self.path); self.send_response(405); self.end_headers()

    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0; errors = []
NAWALAPITIYA = {'latitude': 7.0500, 'longitude': 80.5330}


def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:400]; passed += 1; print('PASS ' + name)


def nearby(b, lang='en', vp=(390, 844), geo=True):
    kw = {'geolocation': NAWALAPITIYA, 'permissions': ['geolocation']} if geo else {}
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, is_mobile=True, has_touch=True, **kw)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script("if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('salah_minimal_preview_v25',JSON.stringify({lang:'%s',zone:7,zoneConfirmed:true}))}" % lang)
    pg.goto(url); pg.wait_for_timeout(800); pg.click('[data-tab="nearby"]'); pg.wait_for_timeout(2200); return pg


def visible_above_nav(pg, sel):
    return pg.evaluate("""s=>{const nav=document.querySelector('.bottom-nav').getBoundingClientRect().top;return [...document.querySelectorAll(s)].length>0&&[...document.querySelectorAll(s)].every(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=nav&&r.height>0})}""", sel)


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    pg = nearby(b)
    check('three small tiles in one row (each under 80px tall)', pg.evaluate("""()=>{const t=[...document.querySelectorAll('#nearbyTab .feature')];const y=t.map(e=>Math.round(e.getBoundingClientRect().top));return t.length===3&&new Set(y).size===1&&t.every(e=>e.getBoundingClientRect().height<80)}"""))
    check('tiles keep their names: Nearby mosques, Qibla bearing, Halal places', pg.eval_on_selector_all('#nearbyTab .feature strong', 'e=>e.map(x=>x.textContent).join("|")') == 'Nearby mosques|Qibla bearing|Halal places')
    check('at one glance: tiles, list title, status, search, radius and the first mosques', all(visible_above_nav(pg, s) for s in ['#nearbyTab .feature', '#nearbyTab .mosque-panel h2', '#mosqueStatus', '#mosqueSearchInput', '#mosqueRadius'])
          and pg.evaluate("""()=>{const nav=document.querySelector('.bottom-nav').getBoundingClientRect().top;return [...document.querySelectorAll('#mosqueResults .mosque-row')].filter(r=>r.getBoundingClientRect().bottom<=nav).length>=2}"""))
    check('no "Update map directory" button', pg.locator('#mosqueRefresh').count() == 0 and 'Update map directory' not in pg.inner_text('#nearbyTab'))
    st = pg.inner_text('#mosqueStatus')
    check('one short status line', re.fullmatch(r'(\d+ mosques|Nearest 25 mosques|Nearest 25 of \d+ mosques) within 10 km', st) is not None and len(st) < 45, st)
    check('no long directory text', not any(w in pg.inner_text('#nearbyTab .mosque-panel') for w in ['island-wide', 'Mapped locations, not a complete', '535', '2026-12-04']))
    check('short search hint', pg.get_attribute('#mosqueSearchInput', 'placeholder') == 'Search mosques by name')
    check('radius buttons 5/10/25/50 km, 10 selected', pg.eval_on_selector_all('#mosqueRadius .mosque-km', 'e=>e.map(x=>x.dataset.km+(x.getAttribute("aria-pressed")==="true"?"*":"")).join()') == '5,10*,25,50')
    d10 = pg.eval_on_selector_all('#mosqueResults .mosque-row small', 'e=>e.map(x=>parseFloat(x.textContent))')
    check('10 km: every listed mosque within 10 km, nearest first', d10 and all(x <= 10 for x in d10) and d10 == sorted(d10), d10)
    pg.click('#mosqueRadius [data-km="5"]'); pg.wait_for_timeout(300)
    d5 = pg.eval_on_selector_all('#mosqueResults .mosque-row small', 'e=>e.map(x=>parseFloat(x.textContent))')
    check('5 km: list and status follow the radius', all(x <= 5 for x in d5) and pg.inner_text('#mosqueStatus').endswith('within 5 km') and pg.get_attribute('#mosqueRadius [data-km="5"]', 'aria-pressed') == 'true')
    pg.click('#mosqueRadius [data-km="50"]'); pg.wait_for_timeout(300)
    check('50 km: more mosques, capped at the nearest 25', pg.locator('#mosqueResults .mosque-row').count() == 25 and re.fullmatch(r'Nearest 25 (of \d+ )?mosques within 50 km', pg.inner_text('#mosqueStatus')) is not None)
    pg.reload(); pg.wait_for_timeout(800); pg.click('[data-tab="nearby"]'); pg.wait_for_timeout(2000)
    check('the chosen radius is remembered', pg.get_attribute('#mosqueRadius [data-km="50"]', 'aria-pressed') == 'true')
    pg.fill('#mosqueSearchInput', 'zzzz no such mosque'); pg.wait_for_timeout(200)
    check('search with no match: short message, radius hidden', pg.inner_text('#mosqueStatus') == 'No mosque found with that name.' and pg.is_hidden('#mosqueRadius'))
    check('"not the official register" kept in the small credit line', 'not the official register' in pg.inner_text('#mosqueCredit'))
    pg.context.close()

    pg = nearby(b, geo=False)
    check('without location: one line asking to turn it on; no radius; names still listed', pg.inner_text('#mosqueStatus') == 'Turn on location to see mosques near you, or search by name.' and pg.is_hidden('#mosqueRadius') and pg.locator('#mosqueResults .mosque-row').count() > 0)
    pg.context.close()

    for lang, want in [('ta', 'கி.மீ.க்குள்'), ('si', 'කි.මී.')]:
        pg = nearby(b, lang=lang)
        check(lang + ': status and radius label translated', want in pg.inner_text('#mosqueStatus') and pg.inner_text('#mosqueRadius span') in ('தூரம்', 'දුර') and 'mosques' not in pg.inner_text('#mosqueStatus'))
        check(lang + ': tiles still in one row', pg.evaluate("()=>new Set([...document.querySelectorAll('#nearbyTab .feature')].map(e=>Math.round(e.getBoundingClientRect().top))).size===1"))
        pg.context.close()

    for vp in [(320, 568), (360, 640), (412, 915)]:
        pg = nearby(b, vp=vp)
        check('%dx%d: tiles and status visible, nothing wider than the screen' % vp, visible_above_nav(pg, '#nearbyTab .feature') and visible_above_nav(pg, '#mosqueStatus')
              and pg.evaluate("w=>[...document.querySelectorAll('#nearbyTab *')].every(e=>e.getBoundingClientRect().right<=w+1)", vp[0]))
        pg.context.close()

    check('no location or other data sent; no POST', not any('POST' in r or '7.05' in r or '80.53' in r for r in REQUESTS), REQUESTS[-5:])
    check('no JavaScript errors', not errors, errors)
    b.close()
print('TOTAL PASSED', passed)
