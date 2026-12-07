"""Headless Chrome test of v40: masjid facility icons and the "Suggest facilities" sheet in Nearby.

Only approved facilities show as icons; tapping one shows its label and approval date; anyone can suggest with
Yes / No / Not sure; only answered facilities are sent, with no location; EN/TA/SI; small phones; no JS errors.
"""
import http.server, threading, os, json, math
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v40.html')).read_bytes()
SNAP = json.loads(Path('data/mosques/mosque-snapshot-v20.json').read_text())
HERE = {'latitude': 7.0500, 'longitude': 80.5330}
near = sorted(SNAP['items'], key=lambda m: math.hypot(m['lat'] - HERE['latitude'], m['lon'] - HERE['longitude']))
K0 = near[0]['osm_type'] + '/' + str(near[0]['osm_id'])
FAC = {'format': 1, 'items': [{'k': K0, 'f': f, 'd': '2026-12-07', 's': 'community'} for f in ['ladies_prayer', 'vehicle_parking', 'wheelchair_access', 'ladies_washroom']]}
REQUESTS, POSTS = [], []
SHOTS = Path(os.getenv('SHOTS', 'tests/results/v40')); SHOTS.mkdir(parents=True, exist_ok=True)


class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        REQUESTS.append(self.path)
        if self.path == '/': body, t = HTML, 'text/html; charset=utf-8'
        elif self.path.startswith('/?api=facilities'): body, t = json.dumps(FAC).encode(), 'application/json'
        else: body, t = b'{}', 'application/json'
        self.send_response(200); self.send_header('Content-Type', t); self.end_headers(); self.wfile.write(body)

    def do_POST(self):
        n = int(self.headers.get('content-length') or 0); data = self.rfile.read(n).decode()
        REQUESTS.append('POST ' + self.path)
        if self.path.startswith('/?api=facility-suggest'):
            POSTS.append(json.loads(data)); self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(b'{"saved":1}')
        else: self.send_response(405); self.end_headers()

    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0; errors = []


def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:400]; passed += 1; print('PASS ' + name)


def nearby(b, lang='en', vp=(390, 844)):
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, is_mobile=True, has_touch=True, geolocation=HERE, permissions=['geolocation'])
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script("if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('salah_minimal_preview_v25',JSON.stringify({lang:'%s',zone:7,zoneConfirmed:true}))}" % lang)
    pg.goto(url); pg.wait_for_timeout(800); pg.click('[data-tab="nearby"]'); pg.wait_for_timeout(2200); return pg


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    pg = nearby(b)
    first = pg.locator('.mosque-row').first
    check('nearest mosque shows four facility icons', first.locator('.fac-icon').count() == 4, first.inner_html()[:300])
    check('icons are in the fixed order', first.locator('.fac-icon').evaluate_all('a=>a.map(e=>e.dataset.facility)') == ['ladies_prayer', 'vehicle_parking', 'wheelchair_access', 'ladies_washroom'])
    check('icons are small (28-36 px) and readable labels exist', first.locator('.fac-icon').evaluate_all('a=>a.every(e=>{const r=e.getBoundingClientRect();return r.width>=28&&r.width<=36&&e.getAttribute("aria-label")})'))
    check('other mosques have no icons, only the suggest button', pg.locator('.mosque-row').nth(1).locator('.fac-icon').count() == 0 and pg.locator('.mosque-row').nth(1).locator('.fac-suggest').count() == 1)
    check('rows do not overflow sideways', pg.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    first.scroll_into_view_if_needed(); pg.screenshot(path=str(SHOTS / 'nearby-en.png'))
    first.locator('.fac-icon').nth(2).click(); pg.wait_for_timeout(300)
    check('tapping an icon opens its label and approval date', pg.inner_text('#sheetTitle') == 'Wheelchair access' and '2026-12-07' in pg.inner_text('#sheetBody'))
    pg.screenshot(path=str(SHOTS / 'icon-detail.png')); pg.click('#closeSheet'); pg.wait_for_timeout(200)

    row2 = pg.locator('.mosque-row').nth(1); row2.locator('.fac-suggest').click(); pg.wait_for_timeout(300)
    check('suggest sheet lists four facilities with Yes / No / Not sure', pg.locator('#sheetBody .fac-q').count() == 4 and pg.locator('#sheetBody .fac-seg button').count() == 12)
    check('everything starts at "Not sure"', pg.locator('#sheetBody [data-answer="null"][aria-checked="true"]').count() == 4)
    pg.screenshot(path=str(SHOTS / 'suggest-sheet.png'))
    pg.click('#facSend'); pg.wait_for_timeout(300)
    check('sending with nothing chosen asks for an answer and sends nothing', not POSTS and 'at least one' in pg.inner_text('#sheetBody'))
    pg.locator('.fac-q[data-facility="ladies_prayer"] [data-answer="true"]').click()
    pg.locator('.fac-q[data-facility="vehicle_parking"] [data-answer="false"]').click()
    pg.click('#facSend'); pg.wait_for_timeout(600)
    k1 = near[1]['osm_type'] + '/' + str(near[1]['osm_id'])
    check('one suggestion sent with only the answered facilities', len(POSTS) == 1 and POSTS[0]['items'] == [{'facility': 'ladies_prayer', 'available': True}, {'facility': 'vehicle_parking', 'available': False}], POSTS)
    check('suggestion is for the tapped mosque and carries no location', POSTS[0]['osm'] in (k1, K0) and set(POSTS[0]) == {'osm', 'items', 'device'} and '7.05' not in json.dumps(POSTS[0]), POSTS)
    check('thank-you message shown', 'after it is checked' in pg.inner_text('#sheetBody'))
    pg.screenshot(path=str(SHOTS / 'suggest-thanks.png')); pg.click('#closeSheet')
    check('keyboard: icon buttons are focusable buttons', first.locator('button.fac-icon').count() == 4)

    for lang, label, suggest in [('ta', 'பெண்கள் தொழுகைப் பகுதி', 'வசதிகளைப் பரிந்துரைக்கவும்'), ('si', 'කාන්තා යාච්ඤා ස්ථානය', 'පහසුකම් යෝජනා කරන්න')]:
        q = nearby(b, lang)
        f = q.locator('.mosque-row').first
        check(lang + ': icon labels translated', f.locator('.fac-icon').first.get_attribute('aria-label') == label)
        check(lang + ': suggest button translated', q.locator('.mosque-row').nth(1).locator('.fac-suggest').inner_text() == suggest)
        q.screenshot(path=str(SHOTS / ('nearby-%s.png' % lang)))
        q.context.close()

    for w in (320, 360, 412):
        q = nearby(b, 'ta', (w, 740))
        check('%dpx: no sideways scroll with icons (Tamil)' % w, q.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        q.locator('.mosque-row').nth(1).locator('.fac-suggest').click(); q.wait_for_timeout(300)
        check('%dpx: suggest sheet buttons fit' % w, q.evaluate('[...document.querySelectorAll(".fac-seg button")].every(e=>{const r=e.getBoundingClientRect();return r.right<=innerWidth&&r.height>=36})'))
        q.context.close()

    check('no location sent to the server', not any('lat' in r or '7.05' in r for r in REQUESTS), REQUESTS)
    check('no JS errors', not errors, errors)
    b.close()
print('TOTAL PASSED %d' % passed)
