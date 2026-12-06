"""Real headless-Chrome smoke and regression test for v23 at phone size (390x844).

Serves live-v23.html with a mocked `?api=settings` (admin turned on an announcement, hid Discover and
set a Hijri offset) and checks: no JavaScript errors, admin settings apply, the user App settings
sheet works (24-hour clock, Hijri on/off), Tamil and Sinhala render, offline mode registers, and
page timing. Run: python3 test-browser-v23.py  (CHROMIUM_PATH can override the browser path).
"""
import http.server, threading, os, json, re
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v27.html')).read_bytes()
SW = Path('app/service-worker/prayer-sw-v22.js').read_bytes()
MOSQUES = Path('data/mosques/mosque-snapshot-v20.json').read_bytes()
SETTINGS = json.dumps({"settings": {
    "announcement": {"enabled": True, "level": "important", "text": {"en": "Eid al-Fitr is tomorrow (ACJU).", "ta": "நாளை பெருநாள் (ACJU).", "si": "හෙට ඊද් (ACJU)."}, "expires_at": None},
    "hijri": {"enabled": True, "offset_days": 1}, "discover": {"enabled": False}}, "source": "database", "as_of": None}).encode()
hits = {'settings': 0}

class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/': body, ct = HTML, 'text/html; charset=utf-8'
        elif self.path == '/?asset=sw': body, ct = SW, 'application/javascript'
        elif self.path.startswith('/?api=mosques'): body, ct = MOSQUES, 'application/json'
        elif self.path.startswith('/?api=settings'): hits['settings'] += 1; body, ct = SETTINGS, 'application/json'
        else: body, ct = b'{}', 'application/json'
        self.send_response(200); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % server.server_address[1]
passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)
    passed += 1; print('PASS ' + name)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, device_scale_factor=2, has_touch=True,
                              geolocation={'latitude': 6.9271, 'longitude': 79.8612, 'accuracy': 12}, permissions=['geolocation'])
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto(url, wait_until='load')
    page.wait_for_function("document.getElementById('announcement') && !document.getElementById('announcement').hidden", timeout=10000)
    timing = page.evaluate("(()=>{const n=performance.getEntriesByType('navigation')[0];return {dcl:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd)}})()")
    print('      page timing (local, no network latency):', timing)
    check('loads without JavaScript errors', not errors, errors)
    check('admin announcement shown, styled as important', page.inner_text('#announcement') == 'Eid al-Fitr is tomorrow (ACJU).' and 'important' in page.get_attribute('#announcement', 'class'))
    check('admin switched Discover off: nav button hidden', page.locator('[data-tab="discover"]').first.is_hidden())
    check('settings were fetched once on start', hits['settings'] >= 1, hits)
    hijri_admin = page.inner_text('#hijriLine')
    check('Hijri line shown with admin offset', 'Hijri' in hijri_admin and len(hijri_admin) > 10, hijri_admin)
    clock_before = page.inner_text('.prayer-card')
    check('12-hour times by default', re.search(r'\b(AM|PM)\b', clock_before.upper()) is not None, clock_before[:80])

    # User App settings sheet
    page.click('.nav-button[data-tab="more"]')
    page.click('#moreDisplay')
    page.wait_for_selector('#displayClock24')
    check('App settings sheet opens with three controls', page.locator('#displayHijri').count() == 1 and page.locator('#displayHijriOffset').count() == 1)
    page.check('#displayClock24'); page.select_option('#displayHijriOffset', '0')
    page.click('#sheetBody .primary-button')
    page.click('.nav-button[data-tab="today"]')
    clock_after = page.inner_text('.prayer-card')
    check('24-hour clock applied after save', re.search(r'\b(AM|PM)\b', clock_after.upper()) is None and re.search(r'\b(1[3-9]|2[0-3]):\d\d\b', clock_after), clock_after[:120])
    check('user Hijri override (0) differs from admin default (+1)', page.inner_text('#hijriLine') != hijri_admin)
    saved = page.evaluate("JSON.parse(localStorage.getItem('salah_minimal_preview_v25')).display")
    check('user settings persisted on the device', saved == {'hijri': True, 'hijriOffset': 0, 'clock24': True}, saved)
    page.click('.nav-button[data-tab="more"]'); page.click('#moreDisplay'); page.uncheck('#displayHijri'); page.click('#sheetBody .primary-button')
    page.click('.nav-button[data-tab="today"]')
    check('user can hide the Hijri line', page.inner_text('#hijriLine') == '')

    # Languages
    for lang, expect in [('ta', 'நாளை பெருநாள் (ACJU).'), ('si', 'හෙට ඊද් (ACJU).')]:
        page.click('#languageButton'); page.select_option('#langSelect', lang); page.click('#saveLang')
        check('announcement in ' + lang, page.inner_text('#announcement') == expect)
    page.click('.nav-button[data-tab="more"]')
    check('App settings label translated (si)', page.inner_text('#moreDisplay strong') == 'යෙදුම් සැකසුම්')

    # Reload: settings cached for offline use, user settings kept
    page.reload(wait_until='load')
    page.wait_for_function("!document.getElementById('announcement').hidden", timeout=10000)
    check('cached admin settings and user settings survive reload', page.evaluate("!!localStorage.getItem('ml.settings.v1')") and page.inner_text('#hijriLine') == '')
    sw = page.evaluate("navigator.serviceWorker.getRegistration().then(r=>!!r)")
    check('offline service worker registers on a non-vercel.app host (audit M6)', sw)
    check('no JavaScript errors during the whole session', not errors, errors)
    browser.close()
server.shutdown()
print('TOTAL PASSED %d' % passed)
