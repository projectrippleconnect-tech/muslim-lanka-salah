"""Headless Chrome test of v57 (boycott phases 2 and 3): local HAC alternatives for a listed brand, the report form, Sri Lankan
operators for KFC and Pepsi, and the notice when a checked brand's status changes. Based on the v56 test: the boycott check in Discover. A scan or a typed brand shows the source's own level and words,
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
HAC = {'format': 1, 'source': 'https://www.hac.lk', 'synced_at': '2026-12-11T21:30:00Z', 'checked_at': '2026-12-11T21:30:00Z', 'categories': {'beverages': 'Beverages', 'soft-drinks': 'Soft Drinks', 'biscuits': 'Biscuits'}, 'changes': [],
       'brands': [{'s': 'elephant-house', 'n': 'Elephant House', 'c': 'Ceylon Cold Stores PLC', 'st': 'certified', 'cat': ['soft-drinks', 'beverages'], 'x': [], 'o': []},
                  {'s': 'munchee', 'n': 'Munchee', 'c': 'CBL', 'st': 'certified', 'cat': ['biscuits'], 'x': [], 'o': []}]}
def ean(body):
    s = sum(int(d) * (3 if i % 2 else 1) for i, d in enumerate(body)); return body + str((10 - s % 10) % 10)
CODES = {ean('544900000099'): ('Coca-Cola Original Taste 330ml', 'Coca-Cola'), ean('544900001453'): ('Sprite Lemon-Lime 400ml', 'Sprite'),
         ean('406080000174'): ('Pepsi Cola 500ml', 'Pepsi'), ean('479200000001'): ('Munchee Super Cream Cracker', 'Munchee'),
         ean('479200000002'): ('Caltex Havoline 4T Motorcycle Oil', 'Caltex'), ean('729000000001'): ('Imported Dates', 'Desert Farms'), ean('479200000003'): ('Elephant House Ginger Beer', 'Elephant House')}
BY_NAME = {v[1]: k for k, v in CODES.items()}
REQ = []; REPORTS = []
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
        if self.path.startswith('/?api=bc-report'):
            REPORTS.append(body); return self.reply(200, json.dumps({'saved': len(REPORTS) == 1}).encode())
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
    check('a listed brand offers local HAC-certified alternatives', page.locator('#dscResults .bc-alt').count() == 1, t)
    page.click('#dscResults .bc-alt'); page.wait_for_selector('.dsc-alt-list'); t = page.inner_text('#dscResults')
    check('alternatives: HAC soft-drink brands, not the biscuit brand', 'Elephant House' in t and 'Munchee' not in t, t)

    t = scan(BY_NAME['Munchee'])
    check('a brand not on the lists gets no alternatives button', page.locator('#dscResults .bc-alt').count() == 0, t)
    page.click('#dscResults .bc-report > summary'); page.wait_for_timeout(100)
    opts = page.eval_on_selector_all('#dscResults .bc-report option', 'es=>es.map(e=>e.value)')
    check('report form for an unlisted brand offers "should be on the list"', opts[0] == 'missing', opts)
    page.fill('#dscResults .bc-rnote', 'Made by a company that supplies the army'); page.click('#dscResults .bc-rsend'); page.wait_for_function("document.querySelector('#dscResults .bc-report [role=status]').textContent.length>0")
    check('report sent: barcode, brand, note and a device id, no entity', REPORTS and REPORTS[0]['kind'] == 'missing' and REPORTS[0]['barcode'] == BY_NAME['Munchee'] and REPORTS[0]['brand'] == 'Munchee'
          and REPORTS[0]['entity'] is None and len(REPORTS[0]['device']) >= 22 and 'army' in REPORTS[0]['note'], REPORTS)
    check('report sent: the reader is told a person will check it', 'A person will check it' in page.inner_text('#dscResults .bc-report'))

    page.fill('#dscInput', 'Sprite'); page.click('#dscGo'); page.wait_for_selector('#dscResults .bc-card')
    page.click('#dscResults .bc-card .bc-report > summary'); page.wait_for_timeout(100)
    opts = page.eval_on_selector_all('#dscResults .bc-card .bc-report option', 'es=>es.map(e=>e.value)')
    check('report form on a listed brand offers wrong / outdated / other', opts == ['wrong', 'outdated', 'other'], opts)
    page.click('#dscResults .bc-card .bc-rsend'); page.wait_for_function("document.querySelector('#dscResults .bc-card .bc-report [role=status]').textContent.length>0")
    check('report on a listed brand carries its key', REPORTS[-1]['entity'] == 'sprite' and REPORTS[-1]['kind'] == 'wrong', REPORTS[-1])
    check('a repeat report is answered honestly', 'already sent' in page.inner_text('#dscResults .bc-card .bc-report'))

    page.fill('#dscInput', 'KFC'); page.click('#dscGo'); page.wait_for_selector('#dscResults .bc-card'); t = page.inner_text('#dscResults')
    check('KFC: run in Sri Lanka by Cargills, with its source', 'Cargills (Ceylon) PLC' in t and page.locator('#dscResults a[href="https://www.cargillsceylon.com/?p=1821"]').count() == 1, t)
    page.fill('#dscInput', 'Pepsi'); page.click('#dscGo'); page.wait_for_selector('#dscResults .bc-card'); t = page.inner_text('#dscResults')
    check('Pepsi: bottled in Sri Lanka by Varun Beverages Lanka', 'Varun Beverages Lanka (Pvt) Ltd' in t, t)

    # A source changes Sprite's status: the next visit says so on the Discover home.
    page.evaluate("localStorage.setItem('ml.bc.seen.v1', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('ml.bc.seen.v1')||'{}'), {pepsi:'bds_consumer', 'coca-cola':'none'})))")
    page.fill('#dscInput', ''); page.evaluate("document.getElementById('dscScanStop').click()"); page.wait_for_selector('.bc-changes', timeout=5000); t = page.inner_text('.bc-changes')
    check('status change notice: names each brand and its new state', 'Changes to brands you checked' in t and 'The Coca-Cola Company: now Grassroots boycott supported by BDS' in t and 'Pepsi: no longer on the list' in t, t)
    page.click('.bc-changes .dsc-linkbtn'); page.wait_for_timeout(100)
    check('OK clears the notice and remembers the new states', page.locator('.bc-changes').count() == 0 and page.evaluate("JSON.parse(localStorage.getItem('ml.bc.seen.v1')).pepsi") == 'none')
    page.evaluate("document.getElementById('dscScanStop').click()"); page.wait_for_timeout(200)
    check('the notice does not come back after OK', page.locator('.bc-changes').count() == 0)

    page.click('#languageButton'); page.wait_for_timeout(300)
    (page.select_option('#langSelect', 'ta'), page.click('#saveLang')) if page.locator('#langSelect').count() else page.click('.lang-option[data-lang="ta"]')
    page.wait_for_timeout(300); page.click('[data-tab="discover"]'); page.wait_for_timeout(200)
    scan(BY_NAME['Coca-Cola'])
    check('Tamil: alternatives and report are translated', 'மாற்றுகள்' in page.inner_text('#dscResults .bc-alt') and 'தெரிவிக்கவும்' in page.inner_text('#dscResults .bc-report > summary'))
    check('no page errors', not errors, errors)
print('v57 boycott phases 2-3: %d checks passed' % passed)
