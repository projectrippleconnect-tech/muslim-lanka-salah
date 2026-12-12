"""Headless Chrome test of v50: the Nearby map follows the distance slider live: every mosque within the distance gets a
pin, a ring shows the distance, and the map zooms to fit it; panning or zooming by hand is kept until the distance changes."""
import math
import http.server, threading, os, json, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v50.html')).read_bytes()
MOSQUES = Path('data/mosques/mosque-snapshot-v20.json').read_bytes()
SW = Path('app/service-worker/prayer-sw-v22.js').read_bytes()
TILES = 'https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=testkey123'
SETTINGS = json.dumps({"settings": {"maps": {"enabled": True, "tiles": TILES}, "photos": {"enabled": True}}, "source": "database", "as_of": None}).encode()
PHOTO = json.dumps({"photo": {"uri": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/M.jpg/240px-M.jpg", "credit": [{"name": "Fathima (CC BY-SA 4.0)", "uri": "https://commons.wikimedia.org/wiki/File:M.jpg"}], "source": "wikimedia"}}).encode()
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')

class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body, ct = (HTML, 'text/html; charset=utf-8') if self.path == '/' else (SETTINGS, 'application/json') if self.path.startswith('/?api=settings') else (MOSQUES, 'application/json') if self.path.startswith('/?api=mosques') else (SW, 'application/javascript') if self.path == '/?asset=sw' else (PHOTO, 'application/json') if self.path.startswith('/?api=mosque-photo') else (b'{}', 'application/json')
        self.send_response(200); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail); passed += 1; print('PASS ' + name)

ITEMS = json.loads(MOSQUES)['items']

# v60+: the page also lists Overture Places rows (data/mosques/overture-mosques.json).
if b'OVERTURE_MOSQUES' in HTML:
    ITEMS = ITEMS + [{'name': m['name'], 'lat': m['lat'], 'lon': m['lon']} for m in json.load(open('data/mosques/overture-mosques.json'))['items']]
def km(a1, o1, a2, o2):
    r = math.radians; a = math.sin(r(a2 - a1) / 2) ** 2 + math.cos(r(a1)) * math.cos(r(a2)) * math.sin(r(o2 - o1) / 2) ** 2
    return 6371 * 2 * math.asin(min(1, math.sqrt(max(0, a))))
HERE = (7.05, 80.533)
within = lambda r: sum(1 for m in ITEMS if km(HERE[0], HERE[1], m['lat'], m['lon']) <= r)
def set_km(pg, k):
    pg.evaluate("k=>{const i=document.getElementById('mosqueRadiusRange');i.value=String(k);i.dispatchEvent(new Event('input',{bubbles:true}))}", k); pg.wait_for_timeout(350)
def pins(pg): return pg.locator('#mosqueMap .map-marker').count()
def ring(pg): return pg.locator('#mosqueMap .map-ring').bounding_box()
def mapz(pg): return pg.evaluate("()=>{const i=document.querySelector('#mosqueMap .map-layer img');return i?Number(i.src.split('/256/')[1].split('/')[0]):null}")

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                        geolocation={'latitude': HERE[0], 'longitude': HERE[1], 'accuracy': 10}, permissions=['geolocation'])
    tiles = []
    ctx.route('https://api.maptiler.com/**', lambda r: (tiles.append(r.request.url), r.fulfill(status=200, content_type='image/png', body=PNG)))
    ctx.route('https://upload.wikimedia.org/**', lambda r: r.fulfill(status=200, content_type='image/png', body=PNG))
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='load')
    page.click('.nav-button[data-tab="nearby"]')
    page.wait_for_function("document.querySelectorAll('#mosqueResults .mosque-row').length>0", timeout=15000)
    set_km(page, 10)
    page.click('#mosqueMapToggle'); page.wait_for_selector('#mosqueMap .map-marker', timeout=10000); page.wait_for_timeout(300)
    n10, n27, n50, n3 = within(10), within(27), within(50), within(3)
    check('the directory has more mosques at 50 km than at 10 km near Nawalapitiya', n50 > n27 > n10 > 0, (n3, n10, n27, n50))
    check('10 km: a pin for every mosque within 10 km, and a ring', pins(page) == n10 and page.locator('#mosqueMap .map-ring').count() == 1, (pins(page), n10))
    view = page.locator('#mosqueMap .map-view').bounding_box(); r10 = ring(page)
    check('the ring fits inside the map', r10['width'] <= view['width'] and r10['height'] <= view['height'] and r10['width'] > view['width'] * 0.4, (r10, view))
    t = len(tiles); set_km(page, 27)
    check('27 km: more pins, live', pins(page) == n27, (pins(page), n27))
    z27 = mapz(page)
    t = len(tiles); set_km(page, 50)
    check('50 km: more pins again (beyond the 25 in the list)', pins(page) == n50 and n50 > 25, (pins(page), n50))
    z50 = mapz(page)
    check('wider distance zooms the map out', z50 < z27, (z27, z50))
    t = len(tiles); set_km(page, 3)
    z3 = mapz(page)
    check('3 km: fewer pins, map zooms in', pins(page) == n3 and z3 > z27, (pins(page), n3, z3, z27, z50))
    page.click('#mosqueMap .map-zoom-out'); page.wait_for_timeout(300)
    z_hand = mapz(page)
    set_km(page, 3)  # same distance again: a redraw, not a new distance
    check('zooming by hand is kept while the distance stays the same', z_hand == z3 - 1 and mapz(page) == z_hand, (z3, z_hand, mapz(page)))
    set_km(page, 20)
    check('changing the distance fits the map again', pins(page) == within(20) and mapz(page) < z_hand, (pins(page), within(20), mapz(page)))
    page.evaluate("()=>document.querySelector('#mosqueMap .map-marker').click()"); page.wait_for_timeout(200)
    check('a pin still opens its card with directions', page.is_visible('#mosqueMap .map-card') and page.locator('#mosqueMap .map-go').count() == 1)
    check('no page errors', not errors, errors)
    b.close()
print('v50 map follows distance: %d checks passed, TOTAL PASSED %d' % (passed, passed))
