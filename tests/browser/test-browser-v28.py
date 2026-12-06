"""Headless Chrome test of v28: explanatory clutter removed from Nearby and More, OSM credit kept, in EN/TA/SI."""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v28.html')).read_bytes()
MOSQUES = Path('data/mosques/mosque-snapshot-v20.json').read_bytes()
SW = Path('app/service-worker/prayer-sw-v22.js').read_bytes()
SETTINGS = json.dumps({"settings": {"maps": {"enabled": False, "tiles": ""}, "photos": {"enabled": False}}, "source": "database", "as_of": None}).encode()
SHOTS = os.getenv('SHOTS_DIR')

class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body, ct = (HTML, 'text/html; charset=utf-8') if self.path == '/' else (SETTINGS, 'application/json') if self.path.startswith('/?api=settings') else (MOSQUES, 'application/json') if self.path.startswith('/?api=mosques') else (SW, 'application/javascript') if self.path == '/?asset=sw' else (b'{}', 'application/json')
        self.send_response(200); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail); passed += 1; print('PASS ' + name)

GONE = ['Download mapped mosque data', 'Distances are straight-line', 'automated feed not connected',
        'Certification is not inferred', 'Your settings remain on this device', 'Qibla and mosque distances use coordinates']

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                        geolocation={'latitude': 6.9271, 'longitude': 79.8612, 'accuracy': 10}, permissions=['geolocation'])
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(800)
    for lang in ['en', 'ta', 'si']:
        if lang != 'en':
            page.click('#languageButton'); page.wait_for_timeout(300)
            page.select_option('#langSelect', lang); page.click('#saveLang'); page.wait_for_timeout(400)
        check(f'{lang}: language applied', page.inner_text('#languageButton').strip().lower() == lang)
        page.click('[data-tab="nearby"]'); page.wait_for_timeout(1200)
        text = page.inner_text('#nearbyTab')
        check(f'{lang}: nearby has no source paragraph, download link or privacy card', not any(g in text for g in GONE), text[-300:])
        check(f'{lang}: OSM attribution still links to the copyright page', page.locator('#nearbyTab a[href="https://www.openstreetmap.org/copyright"]').count() == 1)
        check(f'{lang}: mosque list still renders', page.locator('#mosqueResults .mosque-row').count() > 0)
        check(f'{lang}: empty status box is hidden', page.eval_on_selector('#nearbyMessage', 'e=>getComputedStyle(e).display') == 'none')
        if SHOTS:
            page.locator('.osm-credit').scroll_into_view_if_needed(); page.screenshot(path=f'{SHOTS}/nearby-{lang}.png')
        page.click('[data-tab="more"]'); page.wait_for_timeout(500)
        more = page.inner_text('#moreTab')
        check(f'{lang}: more tab has no HAC disclaimer or settings privacy card', not any(g in more for g in GONE), more[-300:])
        check(f'{lang}: three official HAC links remain', page.locator('a[href^="https://www.vn1.hac.lk/"]').count() == 3)
        check(f'{lang}: stop-location button remains', page.locator('#locationStop').count() == 1)
        if SHOTS:
            page.locator('.hac-card').scroll_into_view_if_needed(); page.screenshot(path=f'{SHOTS}/more-{lang}.png')
        page.click('[data-tab="today"]'); page.wait_for_timeout(200)
    check('no JavaScript errors', not errors, errors)
    b.close()
print('TOTAL PASSED', passed)
