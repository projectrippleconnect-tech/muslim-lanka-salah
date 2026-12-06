"""Headless Chrome test of v30: the Qibla compass starts and turns by itself (Android Chrome style), or on the first
tap anywhere (iPhone style); headings are corrected from magnetic to true north; the Hijri line is a real Hijri date."""
import http.server, threading, os, re, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'live-v30.html')).read_bytes()
SW = Path('prayer-sw-v22.js').read_bytes()
BULK = '2026-12-06T08:39:08+00:00'
HAC = json.dumps({'format': 1, 'synced_at': '2026-12-06T10:19:46Z', 'categories': {'oils': 'Oils', 'coconut-oil': 'Coconut Oil'},
  'brands': [{'s': 'b%02d' % i, 'n': 'Brand %02d' % i, 'c': 'Co', 'st': 'certified', 'cat': ['oils', 'coconut-oil', 'oils', 'coconut-oil'], 'o': [], 'x': []} for i in range(40)],
  'changes': [{'s': 'b%02d' % i, 't': 'added', 'v': {}, 'at': BULK} for i in range(35)] + [{'s': 'b39', 't': 'status', 'v': 'cancelled', 'at': '2026-12-07T21:05:00+00:00'}, {'s': 'b38', 't': 'added', 'v': {}, 'at': '2026-12-07T21:05:00+00:00'}]}).encode()

class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body, ct = (HTML, 'text/html; charset=utf-8') if self.path == '/' else (SW, 'application/javascript') if self.path == '/?asset=sw' else (HAC, 'application/json') if self.path.startswith('/?api=hac') else (b'{}', 'application/json')
        self.send_response(200); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail); passed += 1; print('PASS ' + name)

CHROME = "DeviceOrientationEvent.requestPermission=async()=>{window.__asked=(window.__asked||0)+1;return 'granted'};"
PLAIN_ANDROID = ""   # older Chrome: no requestPermission at all
IPHONE = ("document.addEventListener('click',()=>{window.__gesture=Date.now()},true);"
          "DeviceOrientationEvent.requestPermission=async()=>{window.__asked=(window.__asked||0)+1;if(!window.__gesture||Date.now()-window.__gesture>1000)throw new DOMException('gesture','NotAllowedError');window.__granted=true;return 'granted'};")
SEND = "([a,b])=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute',{alpha:a,beta:b,gamma:0,absolute:true}))"
SEND_IOS = "([h,b])=>{const e=new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:b,gamma:0});Object.defineProperty(e,'webkitCompassHeading',{value:h});Object.defineProperty(e,'webkitCompassAccuracy',{value:5});window.dispatchEvent(e)}"
NEEDLE = "Number(document.querySelector('#heroQibla [data-live-needle]').dataset.angle)"
LABEL = '#heroQibla [data-live-label]'
DECL = 1.91   # Colombo: magnetic north is 1.91 deg west of true north

def phone(b, script, lang=None):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                        geolocation={'latitude': 6.9271, 'longitude': 79.8612, 'accuracy': 15}, permissions=['geolocation'])
    ctx.add_init_script(script); page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='load'); return ctx, page, errors

def feed(page, js, args, k=14):
    for i in range(k): page.evaluate(js, args); page.wait_for_timeout(110)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])

    for name, script in (('Chrome with requestPermission', CHROME), ('Chrome without requestPermission', PLAIN_ANDROID)):
        ctx, page, errors = phone(b, script)
        page.wait_for_function("document.getElementById('gpsState').classList.contains('detected')", timeout=10000)
        bearing = float(page.inner_text(".sticky-prayer-tag [data-live-degree]").strip("°"))
        check(name + ': location detected and bearing from the real location (Colombo ~293)', 290 <= bearing <= 296, bearing)
        # top edge pointing to TRUE Qibla = magnetic heading bearing + 1.91
        feed(page, SEND, [360 - (bearing + DECL), 40])
        label = page.inner_text(LABEL)
        check(name + ': compass runs with no button and no tap', 'Tap' not in label and 'Enable' not in label and 'is-static' not in page.get_attribute('#heroQibla', 'class'), label)
        check(name + ': aligned when the phone points at TRUE Qibla', 'aligned' in label.lower(), label)
        if script == CHROME:
            feed(page, SEND, [360 - (bearing + DECL) - 15, 40]); feed(page, SEND, [360 - (bearing + DECL) - 5, 40])
            label = page.inner_text(LABEL)
            check('coming from outside, 5 deg off is not "aligned" (tighter than before) and says which way', 'aligned' not in label.lower() and 'Turn' in label, label)
            a1 = page.evaluate(NEEDLE); feed(page, SEND, [360 - (bearing + DECL) + 90, 40]); a2 = page.evaluate(NEEDLE)
            check('turning the phone 90 deg turns the needle about 90 deg', 80 <= abs(a2 - a1) <= 100, (a1, a2))
            feed(page, SEND, [360 - (bearing + DECL), 88])
            check('phone held upright (back camera to Qibla) also aligns', 'aligned' in page.inner_text(LABEL).lower(), page.inner_text(LABEL))
            hijri = page.inner_text('#hijriLine')
            check('Hijri line is a Hijri date with an Islamic month name and AH, never "BC"', re.search(r'^\d{1,2} (Muharram|Safar|Rabi al-Awwal|Rabi al-Akhir|Jumada al-Ula|Jumada al-Akhirah|Rajab|Shaban|Ramadan|Shawwal|Dhul Qadah|Dhul Hijjah) 14\d\d AH', hijri) and 'BC' not in hijri, hijri)
        check(name + ': no page errors', not errors, errors); ctx.close()

    # --- iPhone: needs one tap anywhere; webkitCompassHeading (magnetic) is corrected too ---
    ctx, page, errors = phone(b, IPHONE)
    page.wait_for_timeout(4500)
    label = page.inner_text(LABEL)
    check('iPhone-style browser asks for one tap in plain words', 'Tap the screen' in label, label)
    page.click('#todayTab', position={'x': 50, 'y': 300})
    page.wait_for_function('window.__granted===true', timeout=5000)
    check('the first tap anywhere grants the compass', True)
    bearing = float(page.inner_text(".sticky-prayer-tag [data-live-degree]").strip("°"))
    feed(page, SEND_IOS, [bearing + DECL, 30])
    label = page.inner_text(LABEL)
    check('iPhone compass runs live and aligns on TRUE Qibla', 'aligned' in label.lower() and 'is-static' not in page.get_attribute('#heroQibla', 'class'), label)
    check('no page errors (iPhone)', not errors, errors); ctx.close()

    # --- Discover: a bulk import is not shown as recent changes; categories shown once ---
    ctx = b.new_context(viewport={'width': 390, 'height': 844}); page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e))); page.goto(url, wait_until='load')
    page.click('.nav-button[data-tab="discover"]')
    page.wait_for_function("document.querySelector('.dsc-browse')", timeout=10000)
    rows = page.locator('.dsc-recent .dsc-recent-row').all_inner_texts()
    check('recent changes hide the 35-brand bulk import and keep the real ones', len(rows) == 2 and any('Brand 39' in r for r in rows) and any('Brand 38' in r for r in rows), rows)
    page.locator('.dsc-recent .dsc-recent-row').first.click(); page.wait_for_timeout(300)
    cats = page.inner_text('#dscResults .dsc-cats')
    check('each category name appears once on a brand card', cats.count('Oils') == 1 and cats.count('Coconut Oil') == 1, cats)
    check('no page errors (Discover)', not errors, errors); ctx.close()

    # --- Tamil and Sinhala Hijri line ---
    for lang, word in (('ta', 'ஹி.'), ('si', 'හි.')):
        ctx = b.new_context(viewport={'width': 390, 'height': 844}); page = ctx.new_page(); page.goto(url, wait_until='load')
        page.click('#languageButton'); page.wait_for_timeout(300)
        page.select_option('#langSelect', lang); page.click('#saveLang'); page.wait_for_timeout(400)
        hijri = page.inner_text('#hijriLine')
        check(lang + ' Hijri line uses its own month names and era', word in hijri and 'BC' not in hijri, hijri); ctx.close()
    b.close()
print('v30 browser: %d checks passed' % passed)
