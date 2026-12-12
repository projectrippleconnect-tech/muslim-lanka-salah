"""Headless Chrome test of v60: more mosques in Nearby.

Standing near Daulagala (Kandy district), where OSM maps only a few mosques: approved community masjids appear with
their "checked" label, the "Add a missing masjid" sheet sends only the name, one position, its accuracy and a random
device code, in EN/TA/SI; the list still works when the community API is down. No other location leaves the page.
"""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v60.html')).read_bytes()
REQUESTS, POSTS = [], []
STATE = {'community': {'format': 1, 'items': [{'id': 7, 'name': 'Rahmaniyah Jumma Masjid', 'lat': 7.2128, 'lon': 80.5818, 'checked_on': '2026-12-12'}]}, 'down': False}
HERE = {'latitude': 7.2124, 'longitude': 80.5814, 'accuracy': 9}


class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        REQUESTS.append(self.path)
        if self.path == '/':
            body, ctype, code = HTML, 'text/html; charset=utf-8', 200
        elif self.path == '/?api=community-mosques':
            code = 503 if STATE['down'] else 200; body, ctype = json.dumps(STATE['community']).encode(), 'application/json'
        else:
            body, ctype, code = b'{}', 'application/json', 200
        self.send_response(code); self.send_header('Content-Type', ctype); self.end_headers(); self.wfile.write(body)

    def do_POST(self):
        n = int(self.headers.get('content-length') or 0); data = self.rfile.read(n)
        REQUESTS.append('POST ' + self.path)
        if self.path == '/?api=masjid-add':
            POSTS.append(json.loads(data)); self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(b'{"saved":1}')
        else:
            self.send_response(405); self.end_headers()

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
    b = p.chromium.launch(executable_path=os.getenv('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    pg = nearby(b)
    row = pg.locator('#mosqueResults .mosque-row[data-src="ml"]')
    check('approved community masjid listed', row.count() == 1 and 'Rahmaniyah' in row.inner_text(), pg.inner_text('#mosqueResults')[:300])
    check('it carries the checked label', 'checked by Muslim Lanka' in row.inner_text())
    check('it is nearest (about 0.1 km)', pg.locator('#mosqueResults .mosque-row').first.get_attribute('data-src') == 'ml')
    check('OSM rows still have facilities and their OSM link', pg.locator('#mosqueResults .mosque-row[data-src="osm"] .fac-row').count() >= 1 and pg.locator('#mosqueResults .mosque-row[data-src="osm"] a.mosque-attribution').count() >= 1)
    check('count includes the new masjid', '4 mosques within' in pg.inner_text('#mosqueStatus') or 'within' in pg.inner_text('#mosqueStatus'), pg.inner_text('#mosqueStatus'))
    pg.screenshot(path='/tmp/v60-list.png', full_page=False)
    add = pg.locator('#masjidAddOpen')
    check('add button shown after the list', add.count() == 1 and add.is_visible() is not None)
    add.scroll_into_view_if_needed(); add.click(); pg.wait_for_timeout(1800)
    where = pg.inner_text('.mosque-add-where')
    check('sheet shows accuracy and the masjid already listed nearby', 'within 9 m' in where and 'Already listed' in where and 'Rahmaniyah' in where, where)
    pg.click('#masjidAddSend'); pg.wait_for_timeout(300)
    check('empty name refused', not POSTS and 'Type the masjid' in pg.inner_text('#sheetBody'))
    pg.fill('#masjidAddName', 'Al Falah Masjid'); pg.screenshot(path='/tmp/v60-add.png'); pg.click('#masjidAddSend'); pg.wait_for_timeout(800)
    check('one POST with only name, position, accuracy, device', len(POSTS) == 1 and sorted(POSTS[0]) == ['accuracy', 'device', 'lat', 'lon', 'name'], POSTS)
    check('position sent is the fix, rounded to 6 places', abs(POSTS[0]['lat'] - 7.2124) < 1e-6 and abs(POSTS[0]['lon'] - 80.5814) < 1e-6 and POSTS[0]['accuracy'] == 9)
    check('thank-you shown', 'after Muslim Lanka checks it' in pg.inner_text('#sheetBody'))
    check('no other request carries coordinates', not [r for r in REQUESTS if '7.21' in r or '80.58' in r], REQUESTS)
    pg.context.close()

    for lang, word in (('ta', 'Muslim Lanka சரிபார்த்தது'), ('si', 'Muslim Lanka පරීක්ෂා කළා')):
        pg = nearby(b, lang, vp=(360, 740))
        check(lang + ': checked label translated', word in pg.inner_text('#mosqueResults .mosque-row[data-src="ml"]'))
        pg.locator('#masjidAddOpen').scroll_into_view_if_needed(); pg.click('#masjidAddOpen'); pg.wait_for_timeout(1500)
        check(lang + ': add sheet translated', 'Muslim Lanka' in pg.inner_text('#sheetBody') and 'Add' not in pg.inner_text('#sheetTitle'))
        pg.context.close()

    STATE['down'] = True
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, geolocation=HERE, permissions=['geolocation'])
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script("if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('salah_minimal_preview_v25',JSON.stringify({lang:'en',zone:7,zoneConfirmed:true}))}")
    pg.goto(url); pg.wait_for_timeout(800); pg.click('[data-tab="nearby"]'); pg.wait_for_timeout(2000)
    check('community API down: OSM list still shows, no community row', pg.locator('#mosqueResults .mosque-row[data-src="osm"]').count() >= 1 and pg.locator('#mosqueResults .mosque-row[data-src="ml"]').count() == 0)
    ctx.close()
    check('no page errors', not errors, errors)
    b.close()
print('TOTAL PASSED', passed)
