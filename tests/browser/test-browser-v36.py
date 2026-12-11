"""Headless Chrome test of v36: the Nearby radius slider (1-50 km), on top of v35's compact Nearby tab.

The three feature tiles and the start of the mosque list must show at one glance; no "Update map directory";
one short status line; a 5/10/25/50 km radius that is remembered; EN/TA/SI; small phones; no location sent.
"""
import http.server, threading, os, json, re
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v36.html')).read_bytes()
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
    check('one slider instead of the 5/10/25/50 buttons', pg.locator('#mosqueRadiusRange').count() == 1 and pg.locator('.mosque-km').count() == 0)
    check('slider 1-50 km in 1 km steps, starts at 10', [pg.get_attribute('#mosqueRadiusRange', a) for a in ('min', 'max', 'step')] == ['1', '50', '1'] and pg.input_value('#mosqueRadiusRange') == '10')
    check('label and status: "Within 10 km", "{n} mosques within 10 km"', pg.inner_text('#mosqueRadiusText') == 'Within 10 km' and re.fullmatch(r'\d+ mosques within 10 km', pg.inner_text('#mosqueStatus')) is not None)
    check('label and slider on one line, slider easy to touch (36px+), inside the panel', pg.evaluate("""()=>{const t=document.getElementById('mosqueRadiusText').getBoundingClientRect(),r=document.getElementById('mosqueRadiusRange').getBoundingClientRect(),p=document.querySelector('#nearbyTab .mosque-panel').getBoundingClientRect();return Math.abs((t.top+t.bottom)/2-(r.top+r.bottom)/2)<6&&r.height>=36&&r.width>=150&&r.right<=p.right}"""))
    check('at one glance: tiles, status, search, slider and the first mosques', all(visible_above_nav(pg, s) for s in ['#nearbyTab .feature', '#mosqueStatus', '#mosqueSearchInput', '#mosqueRadiusRange'])
          and pg.evaluate("""()=>{const nav=document.querySelector('.bottom-nav').getBoundingClientRect().top;return [...document.querySelectorAll('#mosqueResults .mosque-row')].filter(r=>r.getBoundingClientRect().bottom<=nav).length>=2}"""))
    box = pg.locator('#mosqueRadiusRange').bounding_box(); y = box['y'] + box['height'] / 2
    pg.mouse.move(box['x'] + box['width'] * 0.18, y); pg.mouse.down(); pg.mouse.move(box['x'] + 2, y, steps=8); pg.mouse.up(); pg.wait_for_timeout(300)
    v = int(pg.input_value('#mosqueRadiusRange')); d = pg.eval_on_selector_all('#mosqueResults .mosque-row small', 'e=>e.map(x=>parseFloat(x.textContent))')
    check('dragging left to the start: 1 km, list and text follow', v == 1 and pg.inner_text('#mosqueRadiusText') == 'Within 1 km' and all(x <= 1 for x in d), (v, d))
    pg.mouse.move(box['x'] + 2, y); pg.mouse.down(); pg.mouse.move(box['x'] + box['width'] - 2, y, steps=15); pg.mouse.up(); pg.wait_for_timeout(300)
    check('dragging to the end: 50 km, nearest 25 listed', pg.input_value('#mosqueRadiusRange') == '50' and re.fullmatch(r'Nearest 25 (of \d+ )?mosques within 50 km', pg.inner_text('#mosqueStatus')) is not None and pg.locator('#mosqueResults .mosque-row').count() == 25)
    pg.focus('#mosqueRadiusRange'); [pg.keyboard.press('ArrowLeft') for _ in range(38)]; pg.wait_for_timeout(300)
    d = pg.eval_on_selector_all('#mosqueResults .mosque-row small', 'e=>e.map(x=>parseFloat(x.textContent))')
    check('keyboard arrows work too (50 → 12 km), list nearest first within 12 km', pg.input_value('#mosqueRadiusRange') == '12' and pg.inner_text('#mosqueRadiusText') == 'Within 12 km' and d == sorted(d) and all(x <= 12 for x in d), d)
    check('screen readers hear "12 km"', pg.get_attribute('#mosqueRadiusRange', 'aria-valuetext') == '12 km' and pg.get_attribute('#mosqueRadiusRange', 'aria-label') == 'Distance to search, in kilometres')
    pg.reload(); pg.wait_for_timeout(800); pg.click('[data-tab="nearby"]'); pg.wait_for_timeout(2000)
    check('the chosen distance is remembered', pg.input_value('#mosqueRadiusRange') == '12' and pg.inner_text('#mosqueRadiusText') == 'Within 12 km')
    pg.fill('#mosqueSearchInput', 'zzzz'); pg.wait_for_timeout(200)
    check('slider hidden while searching', pg.is_hidden('#mosqueRadius'))
    pg.context.close()

    ctx = b.new_context(viewport={'width': 390, 'height': 844}, geolocation=NAWALAPITIYA, permissions=['geolocation'])
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script("if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('salah_minimal_preview_v25',JSON.stringify({lang:'en',zone:7,zoneConfirmed:true}));localStorage.setItem('ml.mosqueRadius','25')}")
    pg.goto(url); pg.wait_for_timeout(800); pg.click('[data-tab="nearby"]'); pg.wait_for_timeout(2000)
    check('a 25 km choice saved by v35 carries over', pg.input_value('#mosqueRadiusRange') == '25')
    ctx.close()

    pg = nearby(b, geo=False)
    check('without location: no slider, one line asking to turn it on', pg.is_hidden('#mosqueRadius') and pg.inner_text('#mosqueStatus') == 'Turn on location to see mosques near you, or search by name.')
    pg.context.close()

    for lang, want in [('ta', '10 கி.மீ.க்குள்'), ('si', 'කි.මී. 10 තුළ')]:
        pg = nearby(b, lang=lang)
        check(lang + ': slider label translated', pg.inner_text('#mosqueRadiusText') == want, pg.inner_text('#mosqueRadiusText'))
        pg.context.close()

    for vp in [(320, 568), (360, 640), (412, 915)]:
        pg = nearby(b, vp=vp)
        check('%dx%d: slider on one line with its label, nothing wider than the screen' % vp, pg.evaluate("""()=>{const t=document.getElementById('mosqueRadiusText').getBoundingClientRect(),r=document.getElementById('mosqueRadiusRange').getBoundingClientRect();return Math.abs((t.top+t.bottom)/2-(r.top+r.bottom)/2)<6&&r.width>=120}""")
              and pg.evaluate("w=>[...document.querySelectorAll('#nearbyTab *')].every(e=>e.getBoundingClientRect().right<=w+1)", vp[0]))
        pg.context.close()

    check('no location or other data sent; no POST', not any('POST' in r or '7.05' in r or '80.53' in r for r in REQUESTS), REQUESTS[-5:])
    check('no JavaScript errors', not errors, errors)
    b.close()
print('TOTAL PASSED', passed)
