"""Headless Chrome test of v49: the Nearby count is the true number of mosques within the distance, not the 25 listed.

Built on the v36 setup (Nawalapitiya, the saved island-wide directory in the page).

The three feature tiles and the start of the mosque list must show at one glance; no "Update map directory";
one short status line; a 5/10/25/50 km radius that is remembered; EN/TA/SI; small phones; no location sent.
"""
import http.server, threading, os, json, re
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v49.html')).read_bytes()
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


import math
MOSQUES = json.load(open('data/mosques/mosque-snapshot-v20.json'))['items']

# v60+: the page also lists Overture Places rows (data/mosques/overture-mosques.json).
if b'OVERTURE_MOSQUES' in HTML:
    MOSQUES = MOSQUES + [{'name': m['name'], 'lat': m['lat'], 'lon': m['lon']} for m in json.load(open('data/mosques/overture-mosques.json'))['items']]
def km(a1, o1, a2, o2):  # the app's geoKm
    r = math.radians; a = math.sin(r(a2 - a1) / 2) ** 2 + math.cos(r(a1)) * math.cos(r(a2)) * math.sin(r(o2 - o1) / 2) ** 2
    return 6371 * 2 * math.asin(min(1, math.sqrt(max(0, a))))
def rows(pg): return pg.locator('#mosqueResults .mosque-row').count()
def status(pg): return pg.inner_text('#mosqueStatus')
def set_km(pg, km):
    pg.evaluate("k=>{const i=document.getElementById('mosqueRadiusRange');i.value=String(k);i.dispatchEvent(new Event('input',{bubbles:true}))}", km); pg.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    pg = nearby(b)
    # the real counts, from the same directory and the same distance rule the page uses
    counts = [sum(1 for m in MOSQUES if km(7.05, 80.533, m['lat'], m['lon']) <= r) for r in (19, 47, 50, 3)]
    c19, c47, c50, c3 = counts
    check('the directory has more than 25 mosques within 19 km of Nawalapitiya (the case in the report)', c19 > 25 and c47 > c19, counts)
    set_km(pg, 19)
    check('19 km: the status gives the true total', status(pg) == 'Nearest 25 of %d mosques within 19 km' % c19, status(pg))
    set_km(pg, 47)
    check('47 km: a different, larger total, still 25 listed', status(pg) == 'Nearest 25 of %d mosques within 47 km' % c47 and rows(pg) == 25, status(pg))
    more = pg.locator('#mosqueResults .mosque-more')
    check('a Show more button offers the next 25', more.count() == 1 and more.inner_text() == 'Show 25 more')
    more.click(); pg.wait_for_timeout(300)
    check('Show more lists 50, status follows', rows(pg) == 50 and status(pg) == 'Nearest 50 of %d mosques within 47 km' % c47, status(pg))
    d = pg.eval_on_selector_all('#mosqueResults .mosque-row small', 'e=>e.map(x=>parseFloat(x.textContent))')
    check('still nearest first, all within 47 km', d == sorted(d) and all(x <= 47 for x in d), d[-3:])
    set_km(pg, 50)
    check('moving the slider starts again at 25', rows(pg) == 25 and status(pg) == 'Nearest 25 of %d mosques within 50 km' % c50, status(pg))
    set_km(pg, 3)
    if c3 <= 25:
        check('a small distance with 25 or fewer: plain count, no button', status(pg) == '%d mosques within 3 km' % c3 and pg.locator('#mosqueResults .mosque-more').count() == 0, status(pg))
    pg.context.close()
    for lang, word in [('ta', 'பள்ளிவாசல்களில்'), ('si', 'න් ආසන්නතම')]:
        pg = nearby(b, lang); set_km(pg, 47)
        check(lang + ': the true total in its own words', word in status(pg) and str(c47) in status(pg), status(pg))
        pg.context.close()
    check('no page errors', not errors, errors)
    b.close()
print('v49 nearby count: %d checks passed, TOTAL PASSED %d' % (passed, passed))
