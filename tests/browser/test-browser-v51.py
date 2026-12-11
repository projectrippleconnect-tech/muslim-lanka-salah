"""Headless Chrome test of v51: the Qibla compass turns by itself as soon as the app opens (Android Chrome sends
deviceorientationabsolute without a tap) and keeps turning when the phone is held tipped up to read, not only flat."""
import math, http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v51.html')).read_bytes()
MOSQUES = Path('data/mosques/mosque-snapshot-v20.json').read_bytes()
SW = Path('app/service-worker/prayer-sw-v22.js').read_bytes()
SETTINGS = json.dumps({"settings": {}, "source": "database", "as_of": None}).encode()

class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body, ct = (HTML, 'text/html; charset=utf-8') if self.path == '/' else (SETTINGS, 'application/json') if self.path.startswith('/?api=settings') else (MOSQUES, 'application/json') if self.path.startswith('/?api=mosques') else (SW, 'application/javascript') if 'sw' in self.path else (b'{}', 'application/json')
        self.send_response(200); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail); passed += 1; print('PASS ' + name)

SEND = "([a,b,g])=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute',{alpha:a,beta:b,gamma:g,absolute:true}))"
def send(pg, a, b, g=0):
    pg.wait_for_timeout(120); pg.evaluate(SEND, [a, b, g]); pg.wait_for_timeout(80)
def needle(pg): return pg.evaluate("Number(document.querySelector('#stickyCompass [data-live-needle]').dataset.angle)")
def comp(pg, js): return pg.evaluate("(()=>{const n=document.querySelector('#stickyCompass [data-live-needle]'),c=n.closest('[data-live-compass]');return " + js + "})()")
def static(pg): return comp(pg, "c.classList.contains('is-static')")
def aligned(pg): return comp(pg, "c.classList.contains('is-aligned')")
def label(pg): return comp(pg, "(c.querySelector('[data-live-label]')||{}).textContent||''")

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                        geolocation={'latitude': 6.9271, 'longitude': 79.8612, 'accuracy': 10}, permissions=['geolocation'])
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='load')
    page.wait_for_function("document.getElementById('gpsState').classList.contains('detected')", timeout=10000)
    r = math.radians; la1, lo1, la2, lo2 = r(6.9271), r(79.8612), r(21.4225), r(39.8262)
    bearing = (math.degrees(math.atan2(math.sin(lo2 - lo1) * math.cos(la2), math.cos(la1) * math.sin(la2) - math.sin(la1) * math.cos(la2) * math.cos(lo2 - lo1))) + 360) % 360
    check('this Chrome has requestPermission, as new Android Chrome does', page.evaluate("typeof DeviceOrientationEvent.requestPermission==='function'"))
    check('before any reading the compass shows the fixed Qibla bearing', static(page))
    # No click anywhere: phone tipped up to read (65 degrees), facing north.
    send(page, 0, 65)
    check('a reading with the phone tipped up turns the compass live, no tap', not static(page), label(page))
    a0 = needle(page)
    check('facing north, the needle points at the Qibla bearing', abs(((a0 - bearing) + 540) % 360 - 180) < 1.5, (a0, bearing))
    send(page, 270, 65)
    a1 = needle(page)
    check('turning the phone 90 degrees turns the needle 90 degrees back', abs((a0 - a1) - 90) < 1, (a0, a1))
    send(page, (360 - bearing) % 360, 50)
    check('facing the Qibla while holding the phone up lights the compass', aligned(page), label(page))
    send(page, (360 - bearing) % 360, 80, 3)
    check('nearly upright still aligned', aligned(page), label(page))
    send(page, 0, 170)
    check('a phone lying face down gives no direction and no glow', not aligned(page) and static(page), label(page))
    send(page, 0, 0)
    check('flat again: live at once', not static(page))
    check('the old 45 degree limit is gone from the build', 'Math.abs(v)>45' not in HTML.decode())
    check('no page errors', not errors, errors)
    b.close()
print('%d passed' % passed)
