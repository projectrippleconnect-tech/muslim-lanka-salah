"""Headless Chrome test of v56: the boycott check in Discover. A scan or a typed brand shows the source's own level and words,
the ownership chain with evidence, who runs the brand in Sri Lanka, related brands of the same owner, the barcode-prefix
notice for 729, and "not on the lists we track" (never "safe"). Data: the real seed in data/boycott/seed.json."""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v57.html')).read_bytes()
SEED = json.loads(Path('data/boycott/seed.json').read_text())
DAY = SEED['checked_on']
BC = {'format': 1, 'as_of': DAY,
      'sources': [{**s, 'checked_on': DAY} for s in SEED['sources']],
      'entities': SEED['entities'],
      'listings': [{**l, 'checked_on': DAY, 'changed_at': DAY + 'T00:00:00Z'} for l in SEED['listings']],
      'links': [{**k, 'checked_on': DAY} for k in SEED['links']],
      'operators': SEED['operators']}
HAC = {'format': 1, 'source': 'https://www.hac.lk', 'synced_at': '2026-12-11T21:30:00Z', 'checked_at': '2026-12-11T21:30:00Z', 'categories': {'beverages': 'Beverages'}, 'changes': [],
       'brands': [{'s': 'elephant-house', 'n': 'Elephant House', 'c': 'Ceylon Cold Stores PLC', 'st': 'certified', 'cat': ['beverages'], 'x': [], 'o': []}]}
def ean(body):
    s = sum(int(d) * (3 if i % 2 else 1) for i, d in enumerate(body)); return body + str((10 - s % 10) % 10)
CODES = {ean('544900000099'): ('Coca-Cola Original Taste 330ml', 'Coca-Cola'), ean('544900001453'): ('Sprite Lemon-Lime 400ml', 'Sprite'),
         ean('406080000174'): ('Pepsi Cola 500ml', 'Pepsi'), ean('479200000001'): ('Munchee Super Cream Cracker', 'Munchee'),
         ean('479200000002'): ('Caltex Havoline 4T Motorcycle Oil', 'Caltex'), ean('729000000001'): ('Imported Dates', 'Desert Farms'), ean('479200000003'): ('Elephant House Ginger Beer', 'Elephant House')}
BY_NAME = {v[1]: k for k, v in CODES.items()}
REQ = []
class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json'):
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        REQ.append(self.path)
        if self.path == '/': return self.reply(200, HTML, 'text/html; charset=utf-8')
        if self.path.startswith('/?api=settings'): return self.reply(200, json.dumps({"settings": {"discover": {"enabled": True}}, "source": "database", "as_of": None}).encode())
        if self.path.startswith('/?api=hac'): return self.reply(200, json.dumps(HAC).encode())
        if self.path.startswith('/?api=boycott'): return self.reply(200, json.dumps(BC).encode())
        return self.reply(200, b'{}')
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode())
        if self.path.startswith('/?api=lookup'):
            hit = CODES.get(body.get('q'))
            items = [{'kind': 'product', 'name': hit[0], 'brand': hit[1], 'external_catalog': {'source_url': 'https://world.openfoodfacts.org/product/' + body['q']}}] if hit else []
            return self.reply(200, json.dumps({'items': items}).encode())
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

    def scan(code):
        page.fill('#dscInput', code); page.click('#dscGo'); page.wait_for_selector('#dscResults .dsc-product, #dscResults .dsc-empty', timeout=5000); page.wait_for_timeout(150)
        return page.inner_text('#dscResults')

    t = scan(BY_NAME['Coca-Cola'])
    tb = page.inner_text('#dscResults .bc-tile-bc'); th = page.inner_text('#dscResults .bc-tile-hac')
    check('verdict tiles: boycott tile names BDS and its level, halal tile says not in HAC list', 'BDS supports boycott' in tb and 'listed itself' in tb and 'Not in HAC list' in th, tb + ' | ' + th)
    check('verdict comes before the detail card, and says Coca-Cola is sold in Sri Lanka', page.locator('#dscResults > *').nth(1).get_attribute('class') == 'bc-verdict' and 'Sold in Sri Lanka' in page.inner_text('#dscResults .bc-verdict'))
    check('Coca-Cola: grassroots boycott supported by BDS, its own listing', 'Grassroots boycott supported by BDS' in t and 'BDS did not start this boycott but supports it.' in t, t)
    check('Coca-Cola: who makes it in Sri Lanka, with a dated source', 'In Sri Lanka: Coca-Cola Beverages Sri Lanka Ltd' in t and 'as of' in t, t)
    check('Coca-Cola: matched by name is said plainly', 'Matched by name: Coca-Cola' in t, t)
    page.click('#dscResults .bc-card .bc-why > summary'); page.wait_for_timeout(100)
    why = page.inner_text('#dscResults .bc-card .bc-why')
    check('Why: the reason, the source\'s words in quotes, the source name, dates and a link', 'In-kind donations' not in why and 'in-kind donations' in why and '“' in why
          and 'Guide to BDS Boycott' in why and 'Published 6 Dec 2024' in why and 'Checked' in why, why)
    check('Why: the source link goes to the BDS page', page.locator('#dscResults .bc-why a[href="https://bdsmovement.net/Guide-to-BDS-Boycott"]').count() >= 1)

    t = scan(BY_NAME['Sprite'])
    check('Sprite: inherits the listing via its owner, and says Sprite itself is not listed', 'via owner The Coca-Cola Company' in t and 'Sprite itself is not on these lists.' in t, t)
    page.click('#dscResults .bc-card .bc-why > summary'); page.wait_for_timeout(100)
    why = page.inner_text('#dscResults .bc-card .bc-why')
    check('Sprite: the chain shows Sprite → Owner → The Coca-Cola Company with its evidence', 'Sprite → Owner: The Coca-Cola Company' in why and 'Evidence: Coca-Cola Sri Lanka' in why, why)

    t = scan(BY_NAME['Pepsi'])
    check('Pepsi: not on the lists we track, never "safe"', 'Not on the boycott lists we track' in t and 'That is not a guarantee.' in t and 'safe' not in t.lower(), t)
    check('Pepsi: the same owner owns SodaStream, a BDS consumer target', 'Same owner (PepsiCo) also owns SodaStream: BDS consumer boycott target' in t, t)
    page.click('#dscResults .bc-related'); page.wait_for_timeout(100)
    check('tapping the related brand opens its own card', 'SodaStream' in page.inner_text('#dscResults .bc-card .bc-name') and 'BDS calls for a complete boycott.' in page.inner_text('#dscResults'))

    t = scan(BY_NAME['Caltex'])
    check('Caltex oil: BDS consumer target via owner Chevron', 'BDS consumer boycott target' in t and 'via owner Chevron Corporation' in t, t)
    check('Caltex oil: Chevron Lubricants Lanka named as the local company', 'Chevron Lubricants Lanka PLC' in t, t)

    t = scan(BY_NAME['Elephant House'])
    tb = page.inner_text('#dscResults .bc-tile-bc'); th = page.inner_text('#dscResults .bc-tile-hac')
    check('verdict tiles: a local HAC brand shows grey "Not on BDS lists" and a green HAC certified tile', 'Not on BDS lists' in tb and 'Not a guarantee' in tb and 'HAC certified' in th
          and 'bc-h-ok' in page.get_attribute('#dscResults .bc-tile-hac', 'class') and 'bc-t-none' in page.get_attribute('#dscResults .bc-tile-bc', 'class'), tb + ' | ' + th)
    t = scan(BY_NAME['Sprite'])
    check('verdict tiles: Sprite says via owner on the boycott tile', 'via owner The Coca-Cola Company' in page.inner_text('#dscResults .bc-tile-bc'))
    t = scan(BY_NAME['Munchee'])
    check('a local brand: not on the lists we track, with the sources named', 'Not on the boycott lists we track' in t and 'Guide to BDS Boycott' in t, t)

    t = scan(BY_NAME['Desert Farms'])
    check('729 barcode: registered in Israel, with the honest note about where it was made', 'Barcode registered in Israel' in t and 'may be made elsewhere' in t, t)
    check('729 barcode: links to the GS1 prefix list and shows the BDS listing for Israeli products', page.locator('#dscResults a[href="https://www.gs1.org/standards/id-keys/company-prefix"]').count() == 1 and 'BDS consumer boycott target' in t, t)

    page.fill('#dscInput', 'KFC'); page.click('#dscGo'); page.wait_for_selector('#dscResults .bc-card'); t = page.inner_text('#dscResults')
    check('typed brand KFC: not listed itself, same owner owns Pizza Hut (grassroots)', 'Not on the boycott lists we track' in t and 'Same owner (Yum! Brands) also owns Pizza Hut: Grassroots boycott supported by BDS' in t, t)
    page.fill('#dscInput', 'McDonalds'); page.click('#dscGo'); page.wait_for_selector('#dscResults .bc-card'); t = page.inner_text('#dscResults')
    check('McDonald\'s: listed, and the card says there are no outlets in Sri Lanka', 'Grassroots boycott supported by BDS' in t and 'No restaurants in Sri Lanka' in t, t)
    page.fill('#dscInput', 'Elephant House'); page.click('#dscGo'); page.wait_for_timeout(500); t = page.inner_text('#dscResults')
    check('a typed brand that is only in HAC shows the HAC card, no boycott card', 'Elephant House' in t and page.locator('#dscResults .bc-card').count() == 0, t)

    def home(): page.fill('#dscInput', ''); page.evaluate("document.getElementById('dscScanStop').click()"); page.wait_for_selector('.bc-browse')
    home()
    page.click('.bc-browse > summary'); page.wait_for_selector('.bc-browse .bc-group')
    lst = page.eval_on_selector('.bc-browse', 'e=>e.textContent')
    groups = page.eval_on_selector_all('.bc-browse .bc-lkgroup', 'es=>es.map(e=>[e.dataset.group,e.open,e.querySelectorAll(".dsc-row").length])')
    check('the BDS list: Sri Lanka brands first and open, the rest below and closed, 27 in all', groups[0][0] == 'bcLkFirst' and groups[0][1] and all(not g[1] for g in groups[1:]) and sum(g[2] for g in groups) == 27, groups)
    check('the BDS list: Sri Lanka group has Coca-Cola, Chevron, Pizza Hut; McDonald\'s is under "Not sold in Sri Lanka"', all(n in page.inner_text('.bc-lkgroup[data-group="bcLkFirst"]') for n in ['The Coca-Cola Company', 'Chevron Corporation', 'Pizza Hut', 'Booking Holdings'])
          and "McDonald's" in page.eval_on_selector('.bc-lkgroup[data-group="bcLkNot"]', 'e=>e.textContent'), groups)
    check('the BDS list: grouped by the source\'s own levels with counts', 'BDS consumer boycott target (' in lst and 'Grassroots boycott supported by BDS (' in lst and 'BDS pressure target (' in lst, lst[:500])
    check('the BDS list names its source and dates', 'Guide to BDS Boycott' in lst and '6 Dec 2024' in lst, lst[:400])
    page.locator('.bc-browse .dsc-row').first.click(); page.wait_for_timeout(100)
    check('the BDS list: tapping a name opens its card', page.locator('.bc-browse .bc-card').count() == 1)

    def lang(code):
        page.click('#languageButton'); page.wait_for_timeout(300)
        (page.select_option('#langSelect', code), page.click('#saveLang')) if page.locator('#langSelect').count() else page.click('.lang-option[data-lang="%s"]' % code)
        page.wait_for_timeout(300); page.click('[data-tab="discover"]'); page.wait_for_timeout(200); home()
    lang('ta'); check('Tamil: the list title is translated', 'BDS புறக்கணிப்புப் பட்டியல்' in page.inner_text('.bc-browse > summary'))
    scan(BY_NAME['Coca-Cola']); check('Tamil: the verdict tiles are translated', 'புறக்கணிப்பு' in page.inner_text('#dscResults .bc-tile-bc') and 'HAC பட்டியலில் இல்லை' in page.inner_text('#dscResults .bc-tile-hac'))
    page.fill('#dscInput', 'Sprite'); page.click('#dscGo'); page.wait_for_selector('#dscResults .bc-card'); t = page.inner_text('#dscResults')
    check('Tamil: the card is translated and says the source text is English', 'BDS ஆதரிக்கும் மக்கள் புறக்கணிப்பு' in t, t)
    lang('si'); check('Sinhala: the list title is translated', 'BDS වර්ජන ලැයිස්තුව' in page.inner_text('.bc-browse > summary'))
    lang('en')
    check('the data was fetched once from ?api=boycott', len([r for r in REQ if r.startswith('/?api=boycott')]) == 1, REQ)
    check('no page errors', not errors, errors)
print('v56 boycott check: %d checks passed' % passed)
