"""Headless Chrome test of v61: a barcode scan always ends in a result. A barcode the open product database does not know
(like most Sri Lankan products) says "Product not identified" (never "not on the lists" or "not halal"), notes GS1 Sri Lanka
for 479 codes, and asks for the brand on the pack; both checks then run on that brand, the phone remembers it for that
barcode, and the reader can send it to us. A slow or failed lookup never leaves "Loading…" on screen.
Data: the real boycott seed in data/boycott/seed.json and a small HAC list."""
import http.server, threading, os, json, time
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v61.html')).read_bytes()
SEED = json.loads(Path('data/boycott/seed.json').read_text())
DAY = SEED['checked_on']
BC = {'format': 1, 'as_of': DAY,
      'sources': [{**s, 'checked_on': DAY} for s in SEED['sources']],
      'entities': SEED['entities'],
      'listings': [{**l, 'checked_on': DAY, 'changed_at': DAY + 'T00:00:00Z'} for l in SEED['listings']],
      'links': [{**k, 'checked_on': DAY} for k in SEED['links']],
      'operators': SEED['operators']}
HAC = {'format': 1, 'source': 'https://www.hac.lk', 'synced_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'checked_at': '2026-12-11T21:30:00Z', 'categories': {'beverages': 'Beverages', 'soft-drinks': 'Soft Drinks'}, 'changes': [],
       'brands': [{'s': 'elephant-house', 'n': 'Elephant House', 'c': 'Ceylon Cold Stores PLC', 'st': 'certified', 'cat': ['beverages', 'soft-drinks'], 'x': [], 'o': []},
                  {'s': 'kist', 'n': 'Kist', 'c': 'Ceylon Agro Industries', 'st': 'certified', 'cat': ['beverages'], 'x': [], 'o': []}]}
def ean(body):
    s = sum(int(d) * (3 if i % 2 else 1) for i, d in enumerate(body)); return body + str((10 - s % 10) % 10)
LK_UNKNOWN = '4796027481798'                 # the owner's can: not in Open Food Facts
LK_UNKNOWN2 = ean('479602748180')
SLOW = ean('479999999999')                   # the lookup answers after 18 s
DOWN = ean('479888888888')                   # the lookup answers 503
COKE = ean('544900000099')
assert LK_UNKNOWN == ean('479602748179')
REQ, POSTS = [], []
class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json'):
        try: self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
        except Exception: pass
    def do_GET(self):
        REQ.append(self.path)
        if self.path == '/': return self.reply(200, HTML, 'text/html; charset=utf-8')
        if self.path.startswith('/?api=settings'): return self.reply(200, json.dumps({"settings": {"discover": {"enabled": True}}, "source": "database", "as_of": None}).encode())
        if self.path.startswith('/?api=hac'): return self.reply(200, json.dumps(HAC).encode())
        if self.path.startswith('/?api=boycott'): return self.reply(200, json.dumps(BC).encode())
        return self.reply(200, b'{}')
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode())
        POSTS.append((self.path, body))
        if self.path.startswith('/?api=lookup'):
            q = body.get('q')
            if q == SLOW: time.sleep(18)
            if q == DOWN: return self.reply(503, b'{"error":"Public directory unavailable","items":[]}')
            items = [{'kind': 'product', 'name': 'Coca-Cola Original Taste 330ml', 'brand': 'Coca-Cola', 'external_catalog': {'source_url': 'https://world.openfoodfacts.org/product/' + q}}] if q == COKE else []
            return self.reply(200, json.dumps({'items': items}).encode())
        if self.path.startswith('/?api=bc-report'): return self.reply(200, b'{"saved":true}')
        return self.reply(405, b'{}')
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:600]; passed += 1; print('PASS ' + name)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(700)
    page.click('[data-tab="discover"]'); page.wait_for_selector('.bc-browse', timeout=5000)
    status = lambda: page.inner_text('#dscStatus')
    res = lambda: page.inner_text('#dscResults')

    def lookup(code, sel='#dscResults .bc-verdict', timeout=6000):
        page.fill('#dscInput', code); page.click('#dscGo'); page.wait_for_selector(sel, timeout=timeout); page.wait_for_timeout(150)
        return res()

    # 1. The owner's can: unknown barcode.
    t = lookup(LK_UNKNOWN, '#scBrandIn')
    check('unknown barcode: both tiles say "Product not identified"', page.locator('.bc-tile', has_text='Product not identified').count() == 2, t)
    check('unknown barcode: no "not on BDS lists" and no "not in HAC list" for a product we could not identify', 'Not on BDS lists' not in t and 'Not in HAC list' not in t and 'not certified' not in t.lower(), t)
    check('479 barcode: GS1 Sri Lanka note, worded as the issuer, not the origin', 'GS1 Sri Lanka (479)' in t and 'label shows who makes it' in t, t)
    check('the brand question is shown and the status line is clear', 'What brand name is on the pack?' in t and status().strip() == '', status())
    check('nothing was sent anywhere except the barcode lookup (v62+: and the identify check, barcode only)', [x[0] for x in POSTS if x[0] != '/?api=identify'] == ['/?api=lookup'] and all(x[1] == {'code': LK_UNKNOWN} for x in POSTS if x[0] == '/?api=identify'), POSTS)

    # 2. The reader types a brand on the BDS list.
    page.fill('#scBrandIn', 'Coca-Cola'); page.click('.sc-ask-go'); page.wait_for_selector('.sc-share'); page.wait_for_timeout(150); t = res()
    check('typed brand: the boycott tile shows the BDS level for Coca-Cola', 'BDS supports boycott' in page.inner_text('.bc-tile-bc'), page.inner_text('.bc-tile-bc'))
    check('typed brand: the halal tile says not in the HAC list (Coca-Cola is not in this HAC copy)', 'Not in HAC list' in page.inner_text('.bc-tile-hac'), page.inner_text('.bc-tile-hac'))
    check('typed brand: the result says it is the brand the reader entered, with the barcode', 'Brand you entered: Coca-Cola' in t and LK_UNKNOWN in t, t)
    check('typed brand: the boycott card with its source is shown', page.locator('#dscResults .bc-card').count() >= 1)
    memo = page.evaluate("JSON.parse(localStorage.getItem('ml.scanbrand.v1'))")
    check('the brand is remembered on this phone for this barcode', memo.get(LK_UNKNOWN, {}).get('b') == 'Coca-Cola', memo)

    # 3. Sharing it: only kind, barcode, brand, a note and the device id; nothing else.
    POSTS.clear(); page.click('.sc-share'); page.wait_for_selector('text=We will check it before it is added', timeout=5000)
    rep = [x[1] for x in POSTS if x[0].startswith('/?api=bc-report')]
    check('share sends one report with the barcode and brand', len(rep) == 1 and rep[0]['kind'] == 'other' and rep[0]['barcode'] == LK_UNKNOWN and rep[0]['brand'] == 'Coca-Cola', rep)
    check('the report holds no other personal data', set(rep[0]) == {'kind', 'barcode', 'brand', 'note', 'device'}, rep)

    # 4. Scanning the same barcode again uses the remembered brand without asking.
    page.click('[data-tab="today"]'); page.click('[data-tab="discover"]')
    t = lookup(LK_UNKNOWN, '#dscResults .dsc-product')
    check('second scan: the remembered brand is used straight away', 'Brand you entered: Coca-Cola' in t and page.locator('#scBrandIn').count() == 0, t)
    check('second scan: no share button (already offered when typed)', page.locator('.sc-share').count() == 0)
    page.click('#dscResults .sc-change'); page.wait_for_selector('#scBrandIn')
    check('"Change brand" asks again with the old brand filled in and forgets it on the phone', page.input_value('#scBrandIn') == 'Coca-Cola'
          and LK_UNKNOWN not in page.evaluate("JSON.parse(localStorage.getItem('ml.scanbrand.v1'))"))

    # 5. A local HAC-certified brand.
    t = lookup(LK_UNKNOWN2, '#scBrandIn')
    page.fill('#scBrandIn', 'elephant house'); page.press('#scBrandIn', 'Enter'); page.wait_for_selector('.sc-share'); page.wait_for_timeout(150); t = res()
    check('typed local brand: the halal tile shows HAC certified', 'HAC certified' in page.inner_text('.bc-tile-hac'), page.inner_text('.bc-tile-hac'))
    check('typed local brand: the HAC card links to hac.lk', page.locator('#dscResults a[href="https://www.hac.lk/en/brand/elephant-house"]').count() == 1)
    check('typed local brand: boycott tile says not on BDS lists, not a guarantee', 'Not on BDS lists' in page.inner_text('.bc-tile-bc') and 'Not a guarantee' in page.inner_text('.bc-tile-bc'))

    # 6. Similar names are offered only as "similar", never as a match.
    t = lookup(ean('479602748181'), '#scBrandIn')
    page.fill('#scBrandIn', 'Elefant Hous'); page.click('.sc-ask-go'); page.wait_for_selector('.sc-share'); page.wait_for_timeout(150); t = res()
    check('misspelt brand: halal tile stays "Not in HAC list" and similar names are shown separately', 'Not in HAC list' in page.inner_text('.bc-tile-hac') and 'Similar names in the HAC list' in t and 'Elephant House' in t, t)

    # 7. A known product still works as before.
    t = lookup(COKE, '#dscResults .dsc-product')
    check('known barcode: product name and BDS level as before', 'Coca-Cola Original Taste' in t and 'BDS supports boycott' in page.inner_text('.bc-tile-bc') and page.locator('#scBrandIn').count() == 0, t)

    # 8. Lookup down: an answer, never a stuck "Loading".
    t = lookup(DOWN, '#scBrandIn')
    check('lookup down: says so, and still asks for the brand', 'unavailable right now' in t and status().strip() == '', t)

    # 9. Lookup slow: stops after 15 s with an answer.
    page.fill('#dscInput', SLOW); page.click('#dscGo'); page.wait_for_timeout(1200)
    check('while looking up, the status says it is looking up this barcode (not "Loading the HAC directory")', 'Looking up this barcode' in status(), status())
    page.wait_for_selector('#scBrandIn', timeout=20000); t = res()
    check('slow lookup: stops with "took too long" and the brand question, status cleared', 'took too long' in t and status().strip() == '', t)

    # 10. A newer search wins over an older slow one.
    page.fill('#dscInput', SLOW); page.click('#dscGo'); page.wait_for_timeout(500)
    t = lookup(COKE, '#dscResults .dsc-product'); page.wait_for_timeout(16000)
    check('a slow older lookup never replaces the newer result', 'Coca-Cola Original Taste' in res() and page.locator('#scBrandIn').count() == 0, res())

    # 11. Tamil and Sinhala.
    for lang, ask, unk in [('ta', 'பொதியில் உள்ள பிராண்ட் பெயர் என்ன', 'பொருள் அடையாளம் காணப்படவில்லை'), ('si', 'ඇසුරුමේ ඇති වෙළඳ නාමය කුමක්ද', 'නිෂ්පාදනය හඳුනා නොගැනිණි')]:
        page.click('#languageButton'); page.wait_for_timeout(300)
        (page.select_option('#langSelect', lang), page.click('#saveLang')) if page.locator('#langSelect').count() else page.click('.lang-option[data-lang="%s"]' % lang)
        page.wait_for_timeout(300)
        if page.locator('#closeSheet').is_visible(): page.click('#closeSheet')
        t = lookup(ean('479602748182'), '#scBrandIn')
        check(lang + ': brand question and "not identified" are translated', ask in t and unk in t, t)
    check('no page errors', not errors, errors)
    b.close()
print('v61 scan fix: %d checks passed' % passed)
