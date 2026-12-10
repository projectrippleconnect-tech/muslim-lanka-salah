"""Headless Chrome test of v29: Discover = HAC directory + the old More settings, in EN/TA/SI.

The fake ?api=hac directory is built from the real HAC brand pages saved in scripts/hac-sync/fixtures
(parsed by the same parser the nightly job uses), plus a few made-up brands for search and alternatives.
"""
import http.server, threading, os, json, subprocess, math
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v29.html')).read_bytes()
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
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                        geolocation={'latitude': USER[0], 'longitude': USER[1], 'accuracy': 10}, permissions=['geolocation'])
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(800)

    # ---- structure
    check('bottom bar starts with today, nearby, discover (v32 adds fajr; v37 puts it second; v44 adds live, hidden until the owner turns it on)', page.eval_on_selector_all('.bottom-nav .nav-button', 'els=>els.map(e=>e.dataset.tab).join()') in ('today,nearby,discover', 'today,nearby,discover,fajr', 'today,fajr,nearby,discover', 'today,live,fajr,nearby,discover'))
    check('no More tab and no embedded discover page', page.locator('#moreTab').count() == 0 and page.locator('#discoverFrame').count() == 0)
    page.click('[data-tab="discover"]'); page.wait_for_timeout(900)
    check('discover tab is shown', page.eval_on_selector('#discoverTab', 'e=>e.classList.contains("active")'))
    for bid in ['moreReminders', 'moreSchedule', 'moreFriday', 'moreLanguage', 'moreDisplay', 'locationStop', 'dscScan', 'dscRest', 'dscAlt', 'dscInput']:
        check('discover holds #' + bid, page.locator('#' + bid).count() == 1)
    check('HAC links point at www.hac.lk, none at the old vn1 host', page.locator('#discoverTab a[href^="https://www.hac.lk/en/cancelled-"]').count() == 2 and page.locator('a[href*="vn1.hac.lk"]').count() == 0)
    src = page.inner_text('#dscSource')
    check('source line credits HAC, counts brands and outlets, shows the date', 'hac.lk' in src and '6 brands' in src and '%d outlets' % (24 + 1) in src and '7 Dec' in src, src)
    home = page.inner_text('#dscResults')
    check('home shows recent HAC changes (cancelled, added)', 'Old Crunch' in home and 'Cancelled' in home and 'Alli' in home, home)
    if page.locator('#dscResults .dsc-browse > summary').count(): page.click('#dscResults .dsc-browse > summary'); page.wait_for_timeout(150)  # v41: the list is a dropdown
    check('home lists all brands A-Z with a count', 'All HAC brands (6)' in home and page.locator('#dscResults .dsc-row').count() == 6, home[-300:])
    names = page.eval_on_selector_all('#dscResults .dsc-row strong', 'els=>els.map(e=>e.textContent)')
    check('browse list is alphabetical', names == sorted(names, key=str.lower), names)
    page.select_option('#dscResults .dsc-browse .dsc-select', '__cancelled'); page.wait_for_timeout(100)
    check('browse: cancelled filter', page.eval_on_selector_all('#dscResults .dsc-row strong', 'els=>els.map(e=>e.textContent)') == ['Old Crunch'])
    page.select_option('#dscResults .dsc-browse .dsc-select', 'biscuits'); page.wait_for_timeout(100)
    check('browse: category filter', len(page.eval_on_selector_all('#dscResults .dsc-row', 'e=>e')) == 3)
    page.locator('#dscResults .dsc-row').first.click(); page.wait_for_timeout(100)
    check('browse: tapping a row opens the full card', page.locator('#dscResults .dsc-browse .dsc-card').count() == 1)
    page.select_option('#dscResults .dsc-browse .dsc-select', ''); page.wait_for_timeout(100)
    page.click('#moreReminders'); page.wait_for_timeout(300)
    check('settings button from the old More tab still opens its sheet', not page.locator('#overlay').get_attribute('hidden') is not None)
    page.click('#closeSheet'); page.wait_for_timeout(200)

    # ---- search
    page.fill('#dscInput', 'burger'); page.click('#dscGo'); page.wait_for_timeout(300)
    card = page.inner_text('#dscResults')
    check('search finds Burger King with HAC certified badge and company', 'Burger King' in card and 'HAC certified' in card and 'Softlogic' in card, card[:300])
    check('exclusions are shown', 'Not covered: Soft Drinks' in card)
    first = page.locator('#dscResults .dsc-outlet strong').first.inner_text()
    check('outlets are nearest first, worked out on the phone', first == nearest_bk['name'], (first, nearest_bk['name']))
    check('three outlets then a "+21" button', page.locator('#dscResults .dsc-outlet').count() == 3 and page.locator('#dscResults .dsc-more').inner_text() == '+21')
    page.click('#dscResults .dsc-more'); page.wait_for_timeout(100)
    check('all 24 outlets after expanding', page.locator('#dscResults .dsc-outlet').count() == 24)
    href = page.locator('#dscResults .dsc-dir').first.get_attribute('href')
    check('directions open Google Maps with the outlet as destination only', href.startswith('https://www.google.com/maps/dir/?api=1&destination=') and '6.9271' not in href, href)
    check('card links to the brand page on hac.lk', page.locator('#dscResults a[href="https://www.hac.lk/en/brand/burger-king"]').count() == 1)
    page.fill('#dscInput', 'ceylon biscuits'); page.press('#dscInput', 'Enter'); page.wait_for_timeout(200)
    check('search by company name', 'Bakers Mill' in page.inner_text('#dscResults'))
    page.fill('#dscInput', 'zzzz unknown'); page.click('#dscGo'); page.wait_for_timeout(200)
    check('no match never says "not halal"', 'does not mean a product is not halal' in page.inner_text('#dscResults'))
    page.fill('#dscInput', 'old crunch'); page.click('#dscGo'); page.wait_for_timeout(200)
    check('cancelled brand is shown as cancelled', 'Cancelled by HAC' in page.inner_text('#dscResults'))

    # ---- restaurants near me
    page.click('#dscRest'); page.wait_for_timeout(600)
    dists = page.eval_on_selector_all('#dscResults .dsc-km', 'els=>els.map(e=>e.textContent)')
    def val(t):
        n, unit = t.split(' ')[0], t.split(' ')[1]
        return float(n) / (1000 if unit == 'm' else 1)
    vals = [val(t) for t in dists]
    check('restaurants: outlets of certified restaurant brands with distances', len(vals) == 25, dists[:5])
    check('restaurants: sorted nearest first', vals == sorted(vals), vals[:6])
    rtext = page.inner_text('#dscResults')
    check('restaurants: brand label and exclusion note on Burger King rows', 'BURGER KING' in rtext.upper() and 'Soft Drinks' in rtext)
    check('restaurants button is highlighted', page.eval_on_selector('#dscRest', 'e=>e.classList.contains("on")'))

    # ---- local alternative
    page.fill('#dscInput', 'Bakers Mill'); page.click('#dscAlt'); page.wait_for_timeout(300)
    alt = page.inner_text('#dscResults')
    check('alternatives: same-category certified brands, not itself, not cancelled', 'Break-O-Day' in alt and 'same category as Bakers Mill' in alt and alt.count('Bakers Mill') == 1 and 'Old Crunch' not in alt, alt[:400])
    page.select_option('#dscResults .dsc-select', 'noodles'); page.wait_for_timeout(100)
    check('alternatives: pick any category', 'Alli' in page.inner_text('#dscResults .dsc-alt-list'))

    # ---- barcode (typed) and scan
    page.fill('#dscInput', '4792024011181'); page.click('#dscGo'); page.wait_for_timeout(500)
    bc = page.inner_text('#dscResults')
    check('barcode: product identified and brand matched to HAC, labelled as a brand match', 'Bakers Mill Cream Crackers' in bc and 'Brand name match' in bc and 'HAC certified' in bc, bc[:300])
    check('barcode: Open Food Facts credited', page.locator('#dscResults a[href^="https://world.openfoodfacts.org/"]').count() == 1)
    page.fill('#dscInput', '5000159461122'); page.click('#dscGo'); page.wait_for_timeout(500)
    check('barcode: unlisted brand is "not in the HAC list", never "not halal"', "isn't in the HAC list. That does not mean it isn't halal" in page.inner_text('#dscResults'))
    page.fill('#dscInput', '4792024011188'); page.click('#dscGo'); page.wait_for_timeout(200)
    check('barcode: bad checksum refused before any lookup', 'not valid' in page.inner_text('#dscStatus') and not any('4792024011188' in r[2] for r in REQUESTS))
    page.click('#dscScan'); page.wait_for_timeout(300)
    st = page.inner_text('#dscStatus')
    check('scan: without camera barcode support it asks for the number', "isn't supported" in st or 'Point the camera' in st or 'refused' in st, st)
    if page.locator('#dscScanStop').is_visible(): page.click('#dscScanStop')

    # ---- location never leaves the phone
    leaked = [r for r in REQUESTS if '6.927' in r[1] + r[2] or '79.861' in r[1] + r[2]]
    check('the user location was never sent in any request', not leaked, leaked[:2])

    # ---- languages
    for lang in ['ta', 'si', 'en']:
        page.click('#languageButton'); page.wait_for_timeout(300)
        (page.select_option('#langSelect', lang), page.click('#saveLang')) if page.locator('#langSelect').count() else page.click('.lang-option[data-lang="%s"]' % lang)  # v37: one tap
        page.wait_for_timeout(400)
        page.click('[data-tab="discover"]'); page.wait_for_timeout(300)
        t = page.inner_text('#discoverTab'); title, badge, space = WORDS[lang]
        check(f'{lang}: discover title translated', title in t)
        check(f'{lang}: placeholder translated', page.get_attribute('#dscInput', 'placeholder') != ('Brand, company or barcode' if lang != 'en' else ''))
        page.fill('#dscInput', 'burger'); page.click('#dscGo'); page.wait_for_timeout(200)
        check(f'{lang}: status badge translated', badge in page.inner_text('#dscResults'))
        if space: check(f'{lang}: settings heading translated', space in t)
        if SHOTS:
            page.screenshot(path=f'{SHOTS}/discover-{lang}.png', full_page=False)

    # ---- outages and the settings switch
    ctx2 = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True); p2 = ctx2.new_page(); p2.on('pageerror', lambda e: errors.append(str(e)))
    STATE['hac'] = 503
    p2.goto(url); p2.wait_for_timeout(600); p2.click('[data-tab="discover"]'); p2.wait_for_timeout(600)
    check('directory down and nothing cached: clear message, links still there', 'not available right now' in p2.inner_text('#dscStatus') and p2.locator('.hac-card a').count() == 3)
    STATE['hac'] = 200
    p2.reload(); p2.wait_for_timeout(600); p2.click('[data-tab="discover"]'); p2.wait_for_timeout(700)
    check('directory back: saved on the phone', p2.evaluate("!!localStorage.getItem('ml.hac.v1')"))
    STATE['hac'] = 503
    p2.reload(); p2.wait_for_timeout(600); p2.click('[data-tab="discover"]'); p2.wait_for_timeout(500)
    p2.fill('#dscInput', 'alli'); p2.click('#dscGo'); p2.wait_for_timeout(200)
    check('directory down: the copy saved on the phone is used', 'Alli' in p2.inner_text('#dscResults'))
    STATE['hac'] = 200; STATE['discover'] = False
    p2.reload(); p2.wait_for_timeout(900); p2.click('[data-tab="discover"]'); p2.wait_for_timeout(300)
    check('discover switched off by the owner: directory hidden, settings stay', p2.eval_on_selector('#hacBlock', 'e=>e.hidden') and p2.locator('#moreReminders').is_visible())
    STATE['discover'] = True
    if SHOTS:
        page.click('[data-tab="discover"]'); page.fill('#dscInput', ''); page.wait_for_timeout(200)
        page.screenshot(path=f'{SHOTS}/discover-home.png'); page.click('#dscRest'); page.wait_for_timeout(500); page.screenshot(path=f'{SHOTS}/discover-restaurants.png')
    check('no JavaScript errors', not errors, errors)
    b.close()
print('TOTAL PASSED', passed)
