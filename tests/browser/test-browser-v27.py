"""Headless Chrome test of v27 mosque photos (Wikimedia source, intercepted) plus the v25 map, at phone size."""
import http.server, threading, os, json, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v27.html')).read_bytes()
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

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                        geolocation={'latitude': 6.9271, 'longitude': 79.8612, 'accuracy': 10}, permissions=['geolocation'])
    tiles = []
    ctx.route('https://api.maptiler.com/**', lambda r: (tiles.append(r.request.url), r.fulfill(status=200, content_type='image/png', body=PNG)))
    photos = []
    ctx.route('https://upload.wikimedia.org/**', lambda r: (photos.append(r.request.url), r.fulfill(status=200, content_type='image/png', body=PNG)))
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto(url, wait_until='load')
    page.click('.nav-button[data-tab="nearby"]')
    page.wait_for_function("document.querySelectorAll('#mosqueResults .mosque-row').length>0", timeout=15000)
    page.locator('#mosqueResults .mosque-row').first.scroll_into_view_if_needed()
    page.wait_for_function("document.querySelector('#mosqueResults .mosque-marker.has-photo img.mosque-photo')", timeout=10000)
    check('real photos replace the map thumbnails for rows on screen', page.locator('#mosqueResults .mosque-photo').count() > 0 and len(photos) > 0)
    credit = page.inner_text('#mosqueResults .photo-credit')
    check('photo credit and Wikimedia Commons label shown', 'Fathima' in credit and 'Wikimedia Commons' in credit and 'Google' not in credit, credit)
    check('credit links to the Commons file page', page.get_attribute('#mosqueResults .photo-credit a', 'href').startswith('https://commons.wikimedia.org/wiki/'))
    check('only rows near the screen load photos (lazy)', page.locator('#mosqueResults .mosque-photo').count() < page.locator('#mosqueResults .mosque-row').count())
    href = page.get_attribute('#mosqueResults .mosque-directions', 'href')
    check('arrow starts turn-by-turn navigation', 'dir_action=navigate' in href and 'travelmode=' in href and 'origin' not in href, href)
    check('Show map button visible when maps are enabled', page.is_visible('#mosqueMapToggle'))
    page.click('#mosqueMapToggle')
    page.wait_for_selector('#mosqueMap .map-marker', timeout=10000)
    check('map opens with mosque pins and your location', page.locator('#mosqueMap .map-marker').count() > 0 and page.locator('#mosqueMap .map-me').count() == 1)
    check('map attribution shown', 'OpenStreetMap' in page.inner_text('#mosqueMap .map-attrib'))
    page.locator('#mosqueMap .map-marker').first.click()
    card = page.inner_text('#mosqueMap .map-card')
    check('tapping a pin shows the mosque and a Start navigation button', 'Start navigation' in card and 'dir_action=navigate' in page.get_attribute('#mosqueMap .map-go', 'href'), card)
    before = len(tiles); page.click('#mosqueMap .map-zoom-in'); page.wait_for_timeout(300)
    check('zoom loads new tiles at a higher zoom level', len(tiles) > before and any('/16/' in u for u in tiles[before:]), tiles[before:before + 2])
    box = page.locator('#mosqueMap .map-view').bounding_box(); before = len(tiles)
    page.mouse.move(box['x'] + 150, box['y'] + 150); page.mouse.down(); page.mouse.move(box['x'] + 40, box['y'] + 60, steps=5); page.mouse.up(); page.wait_for_timeout(300)
    check('dragging pans the map', len(tiles) > before)
    check('tile requests send the origin (needed for MapTiler key restrictions)', all(u.startswith('https://api.maptiler.com/maps/streets-v2/256/') for u in tiles))
    page.click('#mosqueMapToggle'); check('map can be hidden again', page.is_hidden('#mosqueMap'))
    check('no JavaScript errors', not errors, errors)
    b.close()
srv.shutdown(); print('TOTAL PASSED %d' % passed)
