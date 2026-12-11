"""Headless Chrome test of v45: LIVE shows each reader the posts in their language.

ACJU posts each announcement three times (English, Tamil, Sinhala). A source that publishes in the reader's language shows
only those posts; a source with nothing in that language (DMC, SLBFE: English only; a Tamil-only source for an English
reader) still shows everything. Checked in the LIVE list and the Today preview, in English, Tamil and Sinhala, with search.
"""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v45.html')).read_bytes()
ACJU = "All Ceylon Jamiyyathul Ulama (ACJU)"
ITEMS = [
  {"id": 1, "c": "alerts", "l": "en", "t": {"en": "Advisory for Lightning"}, "src": "Disaster Management Centre: weather warnings", "at": "2026-12-11T05:00:00Z"},
  {"id": 2, "c": "official", "l": "en", "t": {"en": "ACJU Galle branch: new committee"}, "src": ACJU, "at": "2026-12-10T09:00:00Z"},
  {"id": 3, "c": "official", "l": "ta", "t": {"ta": "காலி மாவட்டக் கிளை: புதிய குழு"}, "src": ACJU, "at": "2026-12-10T08:59:00Z"},
  {"id": 4, "c": "official", "l": "si", "t": {"si": "ගාල්ල ශාඛාව: නව කමිටුව"}, "src": ACJU, "at": "2026-12-10T08:58:00Z"},
  {"id": 5, "c": "jobs", "l": "en", "t": {"en": "Job vacancies in Japan"}, "src": "Sri Lanka Bureau of Foreign Employment", "at": "2026-12-09T05:00:00Z"},
  {"id": 6, "c": "official", "l": "ta", "t": {"ta": "அஹதிய்யா ஆலோசனைக் கூட்டம்"}, "src": ACJU, "at": "2026-12-08T05:00:00Z"},
  {"id": 7, "c": "community", "l": "ta", "t": {"ta": "தமிழ் மட்டும் வெளியிடும் மூலம்"}, "src": "Tamil-only source", "at": "2026-12-07T05:00:00Z"},
]

class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json'):
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body if isinstance(body, bytes) else json.dumps(body).encode())
    def do_GET(self):
        p = self.path
        if p == '/': return self.reply(200, HTML, 'text/html; charset=utf-8')
        if p.startswith('/?api=settings'): return self.reply(200, {"settings": {"discover": {"enabled": True}, "maps": {"enabled": False, "tiles": ""}, "photos": {"enabled": False}, "fajr": {"enabled": True}, "live": {"enabled": True}}, "source": "database", "as_of": None})
        if p.startswith('/?api=live'): return self.reply(200, {"format": 1, "as_of": "2026-12-11T06:00:00Z", "items": ITEMS})
        return self.reply(200, {})
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'
passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:400]; passed += 1; print('PASS ' + name)
def set_lang(page, lang):
    page.click('#languageButton'); page.wait_for_timeout(300); page.click('.lang-option[data-lang="%s"]' % lang); page.wait_for_timeout(500)
def titles(page, sel='#liveList .live-title'):
    return page.eval_on_selector_all(sel, 'els=>els.map(e=>e.textContent)')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='en-GB', timezone_id='Asia/Colombo')
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(1200)
    pv = titles(page, '#livePreviewList .live-title')
    check('English preview: no Tamil or Sinhala ACJU posts', sorted(pv) == sorted(['Advisory for Lightning', 'ACJU Galle branch: new committee', 'Job vacancies in Japan']), pv)
    page.click('#liveNav'); page.wait_for_timeout(400)
    t = titles(page)
    check('English list: ACJU in English only, DMC and SLBFE kept, Tamil-only source kept',
          sorted(t) == sorted(['Advisory for Lightning', 'ACJU Galle branch: new committee', 'Job vacancies in Japan', 'தமிழ் மட்டும் வெளியிடும் மூலம்']), t)
    page.fill('.live-bar input', 'committee'); page.wait_for_timeout(200)
    check('search works on what is shown', titles(page) == ['ACJU Galle branch: new committee'], titles(page))
    page.fill('.live-bar input', ''); page.wait_for_timeout(200)
    set_lang(page, 'ta'); page.click('#liveNav'); page.wait_for_timeout(400)
    t = titles(page)
    check('Tamil list: ACJU in Tamil only, English-only sources kept',
          sorted(t) == sorted(['Advisory for Lightning', 'காலி மாவட்டக் கிளை: புதிய குழு', 'Job vacancies in Japan', 'அஹதிய்யா ஆலோசனைக் கூட்டம்', 'தமிழ் மட்டும் வெளியிடும் மூலம்']), t)
    set_lang(page, 'si'); page.click('#liveNav'); page.wait_for_timeout(400)
    t = titles(page)
    check('Sinhala list: ACJU in Sinhala only, others kept',
          sorted(t) == sorted(['Advisory for Lightning', 'ගාල්ල ශාඛාව: නව කමිටුව', 'Job vacancies in Japan', 'தமிழ் மட்டும் வெளியிடும் மூலம்']), t)
    page.click('#todayNav') if page.locator('#todayNav').count() else page.click('nav button >> nth=0'); page.wait_for_timeout(400)
    pv = titles(page, '#livePreviewList .live-title')
    check('Sinhala preview follows the same rule', sorted(pv) == sorted(['Advisory for Lightning', 'ගාල්ල ශාඛාව: නව කමිටුව', 'Job vacancies in Japan']), pv)
    check('no page errors', not errors, errors)
    b.close()
print(f'v45 language filter: {passed} checks passed, TOTAL PASSED {passed}')
