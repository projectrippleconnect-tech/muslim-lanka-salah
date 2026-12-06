"""Headless Chrome test of v27: the Qibla compass starts and turns by itself (Chrome style), or on the first tap (iPhone style)."""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'live-v27.html')).read_bytes()
SW = Path('prayer-sw-v22.js').read_bytes()

class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body, ct = (HTML, 'text/html; charset=utf-8') if self.path == '/' else (SW, 'application/javascript') if self.path == '/?asset=sw' else (b'{}', 'application/json')
        self.send_response(200); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail); passed += 1; print('PASS ' + name)

CHROME = "DeviceOrientationEvent.requestPermission=async()=>{window.__asked=(window.__asked||0)+1;return 'granted'};"
IPHONE = ("document.addEventListener('click',()=>{window.__gesture=Date.now()},true);"
          "DeviceOrientationEvent.requestPermission=async()=>{window.__asked=(window.__asked||0)+1;if(!window.__gesture||Date.now()-window.__gesture>1000)throw new DOMException('gesture','NotAllowedError');window.__granted=true;return 'granted'};")
SEND = "([a,b])=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute',{alpha:a,beta:b,gamma:0,absolute:true}))"
NEEDLE = "Number(document.querySelector('#heroQibla [data-live-needle]').dataset.angle)"

def phone(b, script):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                        geolocation={'latitude': 6.9271, 'longitude': 79.8612, 'accuracy': 15}, permissions=['geolocation'])
    ctx.add_init_script(script); page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='load'); return ctx, page, errors

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])

    # --- Android Chrome style: no tap at all ---
    ctx, page, errors = phone(b, CHROME)
    page.wait_for_function("document.getElementById('gpsState').classList.contains('detected')", timeout=10000)
    check('location is detected automatically on open', True)
    bearing = int(page.inner_text(".sticky-prayer-tag [data-live-degree]").strip("°"))
    check('Qibla bearing uses the real location (Colombo ~293 deg)', 290 <= bearing <= 296, bearing)
    for i in range(12): page.evaluate(SEND, [360 - bearing, 40]); page.wait_for_timeout(120)
    label = page.inner_text('#heroQibla [data-live-label]')
    check('compass starts with no button and no tap (no "Enable" / "Tap" text)', 'Tap' not in label and 'Enable' not in label, label)
    check('pointing the top of the phone at Qibla (tilted 40 deg) shows aligned', 'aligned' in label.lower(), label)
    check('heading is live, not the static fallback', 'is-static' not in page.get_attribute('#heroQibla', 'class'))
    a1 = page.evaluate(NEEDLE)
    for i in range(15): page.evaluate(SEND, [360 - bearing + 90, 40]); page.wait_for_timeout(120)
    a2 = page.evaluate(NEEDLE); label = page.inner_text('#heroQibla [data-live-label]')
    check('turning the phone 90 deg turns the needle about 90 deg', 80 <= abs(a2 - a1) <= 95, (a1, a2))
    check('instruction tells which way to turn', 'Turn' in label and '°' in label, label)
    for i in range(15): page.evaluate(SEND, [360 - bearing, 88]); page.wait_for_timeout(120)
    label = page.inner_text('#heroQibla [data-live-label]')
    check('phone held upright (back camera to Qibla) also aligns', 'aligned' in label.lower(), label)
    check('no page errors', not errors, errors); ctx.close()

    # --- iPhone style: needs one tap, anywhere ---
    ctx, page, errors = phone(b, IPHONE)
    page.wait_for_timeout(4500)
    label = page.inner_text('#heroQibla [data-live-label]')
    check('iPhone-style browser asks for one tap in plain words', 'Tap the screen' in label, label)
    page.click('#todayTab', position={'x': 50, 'y': 300})
    page.wait_for_function('window.__granted===true', timeout=5000)
    check('the first tap anywhere (not a special button) grants the compass', True)
    for i in range(12): page.evaluate(SEND, [0, 30]); page.wait_for_timeout(120)
    label = page.inner_text('#heroQibla [data-live-label]')
    check('compass then runs live', 'Tap' not in label and 'is-static' not in page.get_attribute('#heroQibla', 'class'), label)
    check('no page errors (iPhone style)', not errors, errors); ctx.close()
    b.close()
print('v27 browser: %d checks passed' % passed)
