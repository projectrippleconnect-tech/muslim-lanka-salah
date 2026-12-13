"""Headless Chrome test of v62: a scan identifies the product by itself. Order: open product database, then our own barcode
table (?api=identify), then the company from the barcode prefix, then the label: the camera frame of the scan is read
automatically, or the reader takes a photo. Every answer says where it came from; a company guess and a label read are never
called certain; the halal tile says "Check the brand" when only the company is known. Fake camera and BarcodeDetector."""
import http.server, threading, os, json, time, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v62.html')).read_bytes()
SEED = json.loads(Path('data/boycott/seed.json').read_text())
DAY = SEED['checked_on']
BC = {'format': 1, 'as_of': DAY, 'sources': [{**s, 'checked_on': DAY} for s in SEED['sources']], 'entities': SEED['entities'],
      'listings': [{**l, 'checked_on': DAY, 'changed_at': DAY + 'T00:00:00Z'} for l in SEED['listings']],
      'links': [{**k, 'checked_on': DAY} for k in SEED['links']], 'operators': SEED['operators']}
HAC = {'format': 1, 'source': 'https://www.hac.lk', 'synced_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'checked_at': '2026-12-11T21:30:00Z', 'categories': {'soft-drinks': 'Soft Drinks'}, 'changes': [],
       'brands': [{'s': 'kik-cola', 'n': 'Kik Cola', 'c': 'Ceylon Beverage Can (Private) Limited', 'st': 'certified', 'cat': ['soft-drinks'], 'x': [], 'o': []},
                  {'s': 'elephant-house', 'n': 'Elephant House', 'c': 'Ceylon Cold Stores PLC', 'st': 'certified', 'cat': ['soft-drinks'], 'x': [], 'o': []}]}
def ean(body):
    s = sum(int(d) * (3 if i % 2 else 1) for i, d in enumerate(body)); return body + str((10 - s % 10) % 10)
CAN = '4796027481798'                       # known in our table from an earlier label read
GUESS = ean('479602748190')                 # unknown, but its prefix is known
PHOTO = ean('479555555555')                 # unknown: the reader takes a photo, digits match
BLUR = ean('479555555556')                  # unknown: the photo shows other digits
LIMIT = ean('479555555557')                 # unknown: today's reads used up
COKE_CO = ean('479111111111')               # table: company only, Coca-Cola's Sri Lanka bottler
CAMERA = ean('479777777777')                # scanned with the camera: the frame is read automatically
OFF = ean('890100000001')
SUGG = ean('479333333333')                  # someone else named it: suggested, the reader confirms
NOLAB = ean('479444444444')                 # label reading switched off on the server: no photo button                   # Open Food Facts knows it, with the brand owner
REQ, POSTS = [], []
VOTES = []
def identify(b):
    code, img = b.get('code'), b.get('image')
    if 'brand' in b:
        VOTES.append(b); return 200, {'saved': True, 'votes': 2 if code == SUGG else 1, 'published': code == SUGG}
    if code == NOLAB: return 200, {'found': False, 'labels': False, 'guess': None, 'suggestion': None}
    if code == SUGG and not img: return 200, {'found': False, 'labels': True, 'guess': None, 'suggestion': {'brand': 'Elephant House', 'company': 'Ceylon Cold Stores PLC', 'votes': 1}}
    if code == CAN: return 200, {'found': True, 'item': {'name': 'Cola 250ml', 'brand': 'Kik', 'company': 'Ceylon Beverage Can (Pvt) Ltd', 'source': 'label'}}
    if code == COKE_CO: return 200, {'found': True, 'item': {'name': '', 'brand': '', 'company': 'Coca-Cola Beverages Sri Lanka Ltd', 'source': 'staff'}}
    if not img:
        if code == GUESS: return 200, {'found': False, 'labels': True, 'guess': {'company': 'Ceylon Beverage Can (Pvt) Ltd', 'brand': '', 'known': 2, 'digits': 10}}
        return 200, {'found': False, 'labels': True, 'guess': None, 'suggestion': None}
    if code == LIMIT: return 429, {'error': 'Too many photos today'}
    if code == BLUR: return 200, {'found': True, 'item': {'name': 'Ginger Beer', 'brand': 'Elephant House', 'company': 'Ceylon Cold Stores PLC', 'source': 'label', 'digits_match': False, 'shared': False}}
    if code in (PHOTO, CAMERA): return 200, {'found': True, 'item': {'name': 'Orange 1L', 'brand': 'Elephant House', 'company': 'Ceylon Cold Stores PLC', 'source': 'label', 'digits_match': True, 'shared': True}}
    return 200, {'found': False, 'read': {'unclear': True}}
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
        raw = self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode(); body = json.loads(raw)
        POSTS.append((self.path, body, len(raw)))
        if self.path.startswith('/?api=lookup'):
            items = [{'kind': 'product', 'name': 'Masala Noodles', 'brand': 'Maggi', 'company': 'Nestle India Ltd', 'external_catalog': {'source_url': 'https://world.openfoodfacts.org/product/' + OFF}}] if body.get('q') == OFF else []
            return self.reply(200, json.dumps({'items': items}).encode())
        if self.path.startswith('/?api=identify'):
            st, out = identify(body); return self.reply(st, json.dumps(out).encode())
        if self.path.startswith('/?api=bc-report'): return self.reply(200, b'{"saved":true}')
        return self.reply(405, b'{}')
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:700]; passed += 1; print('PASS ' + name)
FAKE_CAMERA = """
window.__scanCode = '%s';
window.BarcodeDetector = class { static async getSupportedFormats(){ return ['ean_13'] } async detect(){ return window.__scanCode ? [{rawValue: window.__scanCode}] : [] } };
navigator.mediaDevices.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d');
  const draw = () => { g.fillStyle = '#b00'; g.fillRect(0, 0, 1280, 720); g.fillStyle = '#fff'; g.font = '60px sans-serif'; g.fillText('MANUFACTURED BY CEYLON COLD STORES PLC', 20, 300); };
  draw(); setInterval(draw, 100); return c.captureStream(10); };
""" % CAMERA
JPG = base64.b64decode('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    ctx.add_init_script(FAKE_CAMERA)
    page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(700)
    page.click('[data-tab="discover"]'); page.wait_for_selector('.bc-browse', timeout=5000)
    res = lambda: page.inner_text('#dscResults'); status = lambda: page.inner_text('#dscStatus')
    hac_tile = lambda: page.inner_text('.bc-tile-hac'); bc_tile = lambda: page.inner_text('.bc-tile-bc')
    def lookup(code, sel='#dscResults .bc-verdict', timeout=8000):
        POSTS.clear(); page.fill('#dscInput', code); page.click('#dscGo'); page.wait_for_selector(sel, timeout=timeout); page.wait_for_timeout(200); return res()
    idposts = lambda: [x for x in POSTS if x[0].startswith('/?api=identify')]

    # 1. The owner's can, known from an earlier label read: identified automatically, no typing.
    t = lookup(CAN, '#dscResults .id-product')
    check('known barcode: identified automatically with brand and company', 'Cola 250ml' in t and 'Brand: Kik' in t and 'Company: Ceylon Beverage Can (Pvt) Ltd' in t, t)
    check('known barcode: says it was read from the pack by AI in an earlier scan', 'Read from the pack by AI in an earlier scan' in t, t)
    check('known barcode: no brand question, no photo needed', page.locator('#scBrandIn').count() == 0 and page.locator('#idPhotoIn').count() == 0)
    check('the identify request carries only the barcode (no photo, no device)', idposts() and idposts()[0][1] == {'code': CAN}, idposts())
    check('halal tile: brand not in HAC, but the company has HAC brands, so "Check the brand"', 'Check the brand' in hac_tile() and 'Company has 1 HAC-certified brand' in hac_tile(), hac_tile())
    check('the company\'s HAC brand is listed as a hint, not as a match', 'HAC-certified brands from this company' in t and 'Kik Cola' in t and 'Brand name match' not in t, t)
    check('boycott tile: not on BDS lists, not a guarantee', 'Not on BDS lists' in bc_tile() and 'Not a guarantee' in bc_tile(), bc_tile())

    # 2. Unknown barcode whose prefix we know: company guess, worded as likely, with the photo button.
    t = lookup(GUESS, '#dscResults .id-product')
    check('prefix guess: "Likely made by" the company, with how many barcodes it rests on', 'Likely made by Ceylon Beverage Can (Pvt) Ltd: 2 other barcode(s)' in t and 'Check the label' in t, t)
    check('prefix guess: the photo button is offered to confirm', page.locator('#idPhotoIn').count() == 1)

    # 3. Company only (the owner's correction): the boycott check uses the company.
    t = lookup(COKE_CO, '#dscResults .id-product')
    check('company only: BDS level found through the company name', 'BDS supports boycott' in bc_tile() and 'Checked by Muslim Lanka' in t, bc_tile() + t)

    # 4. Unknown barcode, typed: photo button and brand question; a photo identifies it.
    t = lookup(PHOTO, '#idPhotoIn')
    check('unknown: "Product not identified", photo button and brand question', page.locator('.bc-tile', has_text='Product not identified').count() == 2 and 'Read the label' in t and 'What brand name is on the pack?' in t, t)
    POSTS.clear(); page.set_input_files('#idPhotoIn', files=[{'name': 'label.jpg', 'mimeType': 'image/jpeg', 'buffer': JPG}]); page.wait_for_selector('#dscResults .id-product', timeout=8000); page.wait_for_timeout(200); t = res()
    sent = idposts()[0]
    check('photo: sent as a small JPEG with the barcode and a device id, nothing else', set(sent[1]) == {'code', 'image', 'device'} and sent[1]['code'] == PHOTO
          and sent[1]['image'].startswith('data:image/jpeg;base64,') and sent[2] < 64000, (set(sent[1]), sent[2]))
    check('photo: product, brand and company read from the label, with the AI note', 'Orange 1L' in t and 'Brand: Elephant House' in t and 'Read from the pack by AI. Check it matches the pack.' in t, t)
    check('photo: halal tile HAC certified (brand match)', 'HAC certified' in hac_tile(), hac_tile())

    # 5. Photo with other digits: shown to this person only.
    lookup(BLUR, '#idPhotoIn'); page.set_input_files('#idPhotoIn', files=[{'name': 'l.jpg', 'mimeType': 'image/jpeg', 'buffer': JPG}]); page.wait_for_selector('#dscResults .id-product', timeout=8000); t = res()
    check('digits not matching: says the answer is shown only to you, and offers another photo', 'shown only to you' in t and page.locator('#idPhotoIn').count() == 1, t)

    # 6. Daily cap.
    lookup(LIMIT, '#idPhotoIn'); page.set_input_files('#idPhotoIn', files=[{'name': 'l.jpg', 'mimeType': 'image/jpeg', 'buffer': JPG}]); page.wait_for_selector('text=used today', timeout=8000)
    check('daily cap: says so and still offers the brand question', page.locator('#scBrandIn').count() == 1)

    # 6b. Typed brand: sent as a vote automatically, no button.
    t = lookup(ean('479555555601'), '#scBrandIn'); VOTES.clear()
    page.fill('#scBrandIn', 'Kik Cola'); page.press('#scBrandIn', 'Enter'); page.wait_for_selector('text=When one more person names the same brand', timeout=6000)
    check('typed brand: sent by itself as a vote with the device id, and says one more person is needed', len(VOTES) == 1 and VOTES[0]['brand'] == 'Kik Cola' and len(VOTES[0]['device']) >= 22 and page.locator('.sc-share').count() == 0, VOTES)

    # 6c. Someone else named it: suggestion with Yes / No.
    t = lookup(SUGG, '#dscResults .id-suggest')
    check('suggestion: asks whether the pack says what another person named, with the checks for that brand', 'Someone who scanned this said it is Elephant House' in t and 'HAC certified' in hac_tile(), t)
    VOTES.clear(); page.click('.id-yes'); page.wait_for_selector('text=Saved for everyone', timeout=6000)
    check('Yes sends one vote and says it is saved for everyone', len(VOTES) == 1 and VOTES[0]['brand'] == 'Elephant House' and VOTES[0]['company'] == 'Ceylon Cold Stores PLC')
    page.evaluate("localStorage.removeItem('ml.scanbrand.v1')"); lookup(SUGG, '#dscResults .id-suggest'); page.click('.id-no'); page.wait_for_selector('#scBrandIn')
    check('No goes to the brand question', page.locator('#scBrandIn').count() == 1)

    # 6d. Label reading off on the server: no photo button.
    t = lookup(NOLAB, '#scBrandIn')
    check('label reading off: no photo button, brand question only', page.locator('#idPhotoIn').count() == 0 and 'What brand name is on the pack?' in t, t)

    # 7. Camera scan: the scanned frame is read automatically, no tap needed.
    POSTS.clear(); page.click('#dscScan'); page.wait_for_selector('#dscResults .id-product', timeout=10000); page.wait_for_timeout(200); t = res()
    ids = idposts()
    check('camera: first asks our table, then sends the scanned frame by itself', len(ids) == 2 and 'image' not in ids[0][1] and ids[1][1]['image'].startswith('data:image/jpeg') and ids[1][2] < 64000, [(set(x[1]), x[2]) for x in ids])
    check('camera: the product is identified from the label without typing', 'Orange 1L' in t and 'HAC certified' in hac_tile() and page.locator('#scBrandIn').count() == 0, t)
    check('camera stopped after the scan', page.locator('#dscScanner').is_hidden())

    # 8. Open Food Facts with the brand owner.
    t = lookup(OFF, '#dscResults .dsc-product')
    check('Open Food Facts: the company (brand owner) is shown too, and no identify call is made', 'Company: Nestle India Ltd' in t and not idposts(), t)

    # 9. Tamil and Sinhala.
    for lang, words in [('ta', ['லேபிளைப் படி', 'பொருள் அடையாளம் காணப்படவில்லை']), ('si', ['ලේබලය කියවන්න', 'නිෂ්පාදනය හඳුනා නොගැනිණි'])]:
        page.click('#languageButton'); page.wait_for_timeout(300)
        (page.select_option('#langSelect', lang), page.click('#saveLang')) if page.locator('#langSelect').count() else page.click('.lang-option[data-lang="%s"]' % lang)
        page.wait_for_timeout(300)
        if page.locator('#closeSheet').is_visible(): page.click('#closeSheet')
        t = lookup(ean('479555555600'), '#idPhotoIn')
        check(lang + ': photo button and "not identified" are translated', all(w in t for w in words), t)
        t = lookup(GUESS, '#dscResults .id-product')
        check(lang + ': the company guess is translated', 'Ceylon Beverage Can' in t and 'Likely made by' not in t, t)
    check('no page errors', not errors, errors)
    b.close()
print('v62 identify: %d checks passed' % passed)
