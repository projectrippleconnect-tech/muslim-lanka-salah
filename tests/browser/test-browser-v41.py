"""Headless Chrome test of v41: the HAC brand list is a dropdown; HAC and Ask a Scholar search forgive typos and run while typing.
(Setup copied from test-browser-v29.py.)

The fake ?api=hac directory is built from the real HAC brand pages saved in scripts/hac-sync/fixtures
(parsed by the same parser the nightly job uses), plus a few made-up brands for search and alternatives.
"""
import http.server, threading, os, json, subprocess, math
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v41.html')).read_bytes()
MOSQUES = Path('data/mosques/mosque-snapshot-v20.json').read_bytes()
SW = Path('app/service-worker/prayer-sw-v22.js').read_bytes()
SHOTS = os.getenv('SHOTS_DIR')
USER = (6.9271, 79.8612)  # Colombo Fort

parsed = json.loads(subprocess.check_output(['node', '-e', '''
import("./scripts/hac-sync/hac-parse.mjs").then(m=>{const fs=require("fs");
const out=["burger-king","aasife-biriyani"].map(s=>m.parseBrandPage(fs.readFileSync("scripts/hac-sync/fixtures/"+s+".html","utf8"),s));
console.log(JSON.stringify(out))})''']))
def compact(b, company, status='certified'):
    return {'s': b['slug'], 'n': b['name'], 'c': company, 'st': status, 'cat': [c['slug'] for c in b['categories']], 'x': b['excluded'],
            'o': [[o['name'], o['address'], o['lat'], o['lng']] for o in b['outlets']], 'ch': '2026-12-01T00:00:00Z'}
BRANDS = [compact(parsed[0], 'Softlogic Restaurant (Pvt) Ltd'), compact(parsed[1], 'The Grand Walawwa Pvt Ltd')] + [
    {'s': 'bakers-mill', 'n': 'Bakers Mill', 'c': 'Ceylon Biscuits Ltd', 'st': 'certified', 'cat': ['biscuits', 'snacks'], 'x': [], 'o': []},
    {'s': 'break-o-day', 'n': 'Break-O-Day', 'c': 'Maliban Biscuit Manufactories (Pvt) Ltd', 'st': 'certified', 'cat': ['biscuits'], 'x': [], 'o': []},
    {'s': 'old-crunch', 'n': 'Old Crunch', 'c': 'Example Foods', 'st': 'cancelled', 'cat': ['biscuits'], 'x': [], 'o': []},
    {'s': 'alli', 'n': 'Alli', 'c': 'Alli Company (Pvt) Ltd', 'st': 'certified', 'cat': ['spices-condiments', 'noodles'], 'x': [], 'o': []},
]
DIRECTORY = {'format': 1, 'source': 'https://www.hac.lk', 'synced_at': '2026-12-06T21:30:00Z', 'checked_at': '2026-12-06T21:30:00Z', 'brands': BRANDS,
             'categories': {'restaurants': 'Restaurants', 'biscuits': 'Biscuits', 'snacks': 'Snacks', 'spices-condiments': 'Spices & Condiments', 'noodles': 'Noodles'},
             'changes': [{'s': 'old-crunch', 't': 'status', 'v': 'cancelled', 'at': '2026-12-05T21:30:00Z'}, {'s': 'alli', 't': 'added', 'v': {}, 'at': '2026-12-04T21:30:00Z'}]}
STATE = {'hac': 200, 'discover': True}
REQUESTS = []

class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json'):
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        REQUESTS.append(('GET', self.path, ''))
        if self.path == '/': return self.reply(200, HTML, 'text/html; charset=utf-8')
        if self.path.startswith('/?api=settings'):
            return self.reply(200, json.dumps({"settings": {"discover": {"enabled": STATE['discover']}, "maps": {"enabled": False, "tiles": ""}, "photos": {"enabled": False}}, "source": "database", "as_of": None}).encode())
        if self.path.startswith('/?api=mosques'): return self.reply(200, MOSQUES)
        if self.path == '/?asset=sw': return self.reply(200, SW, 'application/javascript')
        if self.path.startswith('/?api=qa'):
            if '&q=' in self.path: return self.reply(200, json.dumps({'format': 2, 'fuzzy': True, 'questions': [[36889, 'Does Sleeping Break Wudu?', []]] if 'slep' in self.path else []}).encode())
            return self.reply(200, json.dumps({'format': 2, 'synced_at': '2026-12-07T07:00:00Z', 'categories': [[3, None, 'Basic Tenets of Faith', 1, 1]]}).encode())
        if self.path.startswith('/?api=hac'):
            return self.reply(200, json.dumps(DIRECTORY).encode()) if STATE['hac'] == 200 else self.reply(503, b'{"available":false}')
        return self.reply(200, b'{}')
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode()
        REQUESTS.append(('POST', self.path, body))
        if self.path.startswith('/?api=lookup'):
            q = json.loads(body).get('q')
            items = [{'kind': 'product', 'name': 'Bakers Mill Cream Crackers', 'brand': 'Bakers Mill', 'external_catalog': {'source_url': 'https://world.openfoodfacts.org/product/' + q}}] if q == '4792024011181' else \
                    [{'kind': 'product', 'name': 'Imported Wafers', 'brand': 'Wafer Co'}] if q == '5000159461122' else []
            return self.reply(200, json.dumps({'items': items}).encode())
        return self.reply(405, b'{}')
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:400]; passed += 1; print('PASS ' + name)
def km(lat, lng):
    r = math.radians; a = math.sin(r(lat - USER[0]) / 2) ** 2 + math.cos(r(USER[0])) * math.cos(r(lat)) * math.sin(r(lng - USER[1]) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(a))
nearest_bk = min(parsed[0]['outlets'], key=lambda o: km(o['lat'], o['lng']))

WORDS = {'en': ('Halal directory', 'HAC certified', 'Your space'), 'ta': ('ஹலால் கோப்பகம்', 'HAC சான்றளிக்கப்பட்டது', 'உங்கள் அமைப்புகள்'), 'si': ('හලාල් නාමාවලිය', 'HAC සහතික කළ', None)}

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(800)
    page.click('[data-tab="discover"]'); page.wait_for_timeout(700)
    check('HAC brand list is a closed dropdown with its count', page.locator('#dscResults details.dsc-browse').count() == 1 and page.evaluate("document.querySelector('#dscResults details.dsc-browse').open") is False
          and 'All HAC brands (6)' in page.inner_text('#dscResults .dsc-browse > summary') and page.locator('#dscResults .dsc-row').count() == 0)
    if SHOTS: os.makedirs(SHOTS, exist_ok=True); page.locator('#dscResults .dsc-browse').scroll_into_view_if_needed(); page.screenshot(path=os.path.join(SHOTS, 'v41-1-closed.png'))
    page.click('#dscResults .dsc-browse > summary'); page.wait_for_timeout(200)
    check('tapping it opens the A-Z list', page.locator('#dscResults .dsc-row').count() == 6 and page.evaluate("document.querySelector('#dscResults details.dsc-browse').open") is True)
    page.click('#dscResults .dsc-browse > summary'); page.wait_for_timeout(150)
    check('tapping again closes it', page.evaluate("document.querySelector('#dscResults details.dsc-browse').open") is False)
    page.locator('#dscInput').type('burgr', delay=40); page.wait_for_timeout(700)
    check('HAC search runs while typing and forgives a typo (burgr → Burger King)', 'Burger King' in page.inner_text('#dscResults'))
    page.fill('#dscInput', ''); page.locator('#dscInput').type('bakrs mil', delay=30); page.wait_for_timeout(700)
    check('two misspelled words (bakrs mil → Bakers Mill)', 'Bakers Mill' in page.inner_text('#dscResults'))
    page.fill('#dscInput', ''); page.locator('#dscInput').type('braek-o-day', delay=30); page.wait_for_timeout(700)
    check('swapped letters (braek-o-day → Break-O-Day)', 'Break-O-Day' in page.inner_text('#dscResults'))
    page.fill('#dscInput', ''); page.locator('#dscInput').type('alli', delay=30); page.click('#dscRest'); page.wait_for_timeout(800)
    check('tapping another button cancels the pending search (results stay on that button)', 'Alli Company' not in page.inner_text('#dscResults'))
    page.click('#moreQa'); page.wait_for_timeout(600)
    page.locator('#sheetBody .qa-search input').type('slepping', delay=40); page.wait_for_timeout(800)
    check('Ask a Scholar searches while typing, no Enter needed', any('/?api=qa&q=slepping' in r[1] for r in REQUESTS) and 'Does Sleeping Break Wudu?' in page.inner_text('#sheetBody'))
    check('the search box keeps its text and focus while results update', page.evaluate("document.activeElement && document.activeElement.matches('#sheetBody .qa-search input')") and page.input_value('#sheetBody .qa-search input') == 'slepping')
    if SHOTS: page.screenshot(path=os.path.join(SHOTS, 'v41-2-live-search.png'))
    page.fill('#sheetBody .qa-search input', ''); page.wait_for_timeout(600)
    check('clearing the box goes back to the topics', 'Basic Tenets of Faith' in page.inner_text('#sheetBody'))
    check('no page errors', not errors, errors)
    b.close()
print(f'v41 browser: {passed} checks passed')
