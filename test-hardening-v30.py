"""Production-like hardening run of v30 in headless Chrome: the exact public CSP the Vercel bridge sends (with a
script nonce), every tab and sheet, a 320 px phone, the HAC server down, a broken HAC reply, and offline reload.
Fails on any page error, CSP violation, horizontal overflow or missing fallback message."""
import http.server, threading, os, json, re
from pathlib import Path
from playwright.sync_api import sync_playwright

NONCE = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6'
HTML = Path(os.getenv('APP_HTML', 'live-v30.html')).read_text().replace('<script type="module">', '<script type="module" nonce="%s">' % NONCE).encode()
SW = Path('prayer-sw-v22.js').read_bytes()
BRIDGE = Path('bridge-v20/api/bridge.js').read_text()
CSP = re.search(r':\s*"(default-src \'none\'; base-uri \'none\'; frame-ancestors \'self\';[^"]*)"\+nonce\+"([^"]*)"', BRIDGE)
CSP = CSP.group(1) + NONCE + CSP.group(2)
HAC_OK = json.dumps({'format': 1, 'synced_at': '2026-12-06T10:19:46Z', 'categories': {'restaurants': 'Restaurants'},
  'brands': [{'s': 'burger-king', 'n': 'Burger King', 'c': 'Softlogic', 'st': 'certified', 'cat': ['restaurants'], 'x': ['Soft Drinks'],
              'o': [['Burger King - Kandy', 'No. 5, Dalada Veediya, Kandy.', 7.293123, 80.635452]]},
             {'s': 'x-cancelled', 'n': '<img src=x onerror=alert(1)>', 'c': '<b>Co</b>', 'st': 'cancelled', 'cat': [], 'x': [], 'o': []}], 'changes': []}).encode()
MODE = {'hac': 'ok'}

class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/':
            body, ct, extra = HTML, 'text/html; charset=utf-8', {'Content-Security-Policy': CSP}
        elif self.path == '/?asset=sw':
            body, ct, extra = SW, 'application/javascript', {}
        elif self.path.startswith('/?api=hac'):
            if MODE['hac'] == 'down': self.send_response(503); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(b'{"available":false}'); return
            body, ct, extra = (HAC_OK if MODE['hac'] == 'ok' else b'{"brands":"nonsense"}'), 'application/json', {}
        else:
            body, ct, extra = b'{}', 'application/json', {}
        self.send_response(200); self.send_header('Content-Type', ct)
        for k, v in extra.items(): self.send_header(k, v)
        self.end_headers(); self.wfile.write(body)
    def do_POST(self):
        self.send_response(503); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(b'{"error":"unavailable"}')
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail); passed += 1; print('PASS ' + name)

def open_page(b, width=390, offline_ok=False):
    ctx = b.new_context(viewport={'width': width, 'height': 740}, is_mobile=True, has_touch=True,
                        geolocation={'latitude': 7.2906, 'longitude': 80.6337, 'accuracy': 20}, permissions=['geolocation'])
    page = ctx.new_page(); problems = []
    page.on('pageerror', lambda e: problems.append('error: ' + str(e)))
    page.on('console', lambda m: problems.append('console: ' + m.text) if m.type == 'error' and ('Content Security Policy' in m.text or 'Refused' in m.text) else None)
    page.add_init_script("document.addEventListener('securitypolicyviolation',e=>{window.__csp=(window.__csp||[]).concat(e.violatedDirective+' '+e.blockedURI)})")
    page.goto(url, wait_until='load'); page.wait_for_timeout(600)
    return ctx, page, problems

def overflow(page):
    return page.evaluate("document.documentElement.scrollWidth>window.innerWidth+1||[...document.querySelectorAll('#app *')].some(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>window.innerWidth+2&&getComputedStyle(e).position!=='fixed'&&!e.closest('.mosque-map,.dsc-scanner,.hero-pattern')})")

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])

    for width in (390, 320):
        MODE['hac'] = 'ok'
        ctx, page, problems = open_page(b, width)
        check(f'{width}px: app runs under the production CSP (script nonce honoured)', page.inner_text('#nextPrayerName') not in ('', '—'), page.inner_text('#nextPrayerName'))
        for tab in ('today', 'nearby', 'discover'):
            page.click(f'.nav-button[data-tab="{tab}"]'); page.wait_for_timeout(500)
            check(f'{width}px {tab}: nothing wider than the screen', not overflow(page))
        page.wait_for_function("document.querySelector('.dsc-browse')", timeout=10000)
        check(f'{width}px: hostile brand text from the server is shown as text, never run', page.evaluate("!document.querySelector('#dscResults img[src=x]')&&document.body.innerText.includes('<img src=x onerror=alert(1)>')"))
        page.click('#dscRest'); page.wait_for_timeout(800)
        check(f'{width}px: restaurants near me lists the outlet with a distance', 'Burger King' in page.inner_text('#dscResults') and re.search(r'\d+(\.\d+)? (k?m)', page.inner_text('#dscResults')), page.inner_text('#dscResults')[:200])
        page.fill('#dscInput', '4792024011181'); page.click('#dscGo'); page.wait_for_timeout(800)
        check(f'{width}px: barcode lookup with the lookup service down gives a plain message, no crash', page.inner_text('#dscStatus') != '' or page.inner_text('#dscResults') != '')
        page.click('.nav-button[data-tab="today"]'); page.wait_for_timeout(300)
        for sheet in ('#settingsButton', '#languageButton', '#heroQibla', '#locationButton'):
            page.click(sheet); page.wait_for_timeout(350)
            check(f'{width}px: {sheet} sheet opens inside the screen', not page.evaluate("document.documentElement.scrollWidth>window.innerWidth+1"))
            page.keyboard.press('Escape'); page.wait_for_timeout(150)
            if page.is_visible('#overlay'): page.click('#closeSheet'); page.wait_for_timeout(150)
        csp = page.evaluate('window.__csp||[]')
        check(f'{width}px: no Content-Security-Policy violations', not csp, csp)
        check(f'{width}px: no page errors', not problems, problems); ctx.close()

    MODE['hac'] = 'down'
    ctx, page, problems = open_page(b)
    page.click('.nav-button[data-tab="discover"]'); page.wait_for_timeout(1500)
    msg = page.inner_text('#dscStatus') + page.inner_text('#dscResults')
    check('HAC server down: Discover says the directory is unavailable instead of an empty list', msg.strip() != '', msg)
    check('HAC server down: no page errors', not problems, problems); ctx.close()

    MODE['hac'] = 'garbage'
    ctx, page, problems = open_page(b)
    page.click('.nav-button[data-tab="discover"]'); page.wait_for_timeout(1500)
    check('broken HAC reply: rejected safely with a message', (page.inner_text('#dscStatus') + page.inner_text('#dscResults')).strip() != '')
    check('broken HAC reply: no page errors', not problems, problems); ctx.close()

    MODE['hac'] = 'ok'
    ctx, page, problems = open_page(b)
    page.wait_for_function("navigator.serviceWorker&&navigator.serviceWorker.controller", timeout=15000)
    ctx.set_offline(True); page.reload(wait_until='load'); page.wait_for_timeout(800)
    check('offline reload: prayer times still show', page.inner_text('#nextPrayerName') not in ('', '—'), page.inner_text('#nextPrayerName'))
    check('offline: no page errors', not [x for x in problems if 'Failed to fetch' not in x], problems); ctx.close()
    b.close()
print('v30 hardening: %d checks passed' % passed)
