"""Headless Chrome check of v33: the Rijal Al-Fajr milestone line (EN/TA/SI) and restaurant Directions in Discover."""
import http.server, threading, os, json, re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v33.html')).read_bytes()
passed = 0
REQ = []
NAWALAPITIYA = (7.0500, 80.5330)
# Real HAC entries from the owner's screenshot (pins as HAC publishes them; the Thihariya pin is wrong upstream).
DIRECTORY = {'format': 1, 'synced_at': '2026-12-06T21:30:00Z', 'categories': {'restaurants': 'Restaurants'}, 'changes': [], 'brands': [
    {'s': 'pizza-hut', 'n': 'Pizza Hut', 'c': '', 'st': 'certified', 'cat': ['restaurants'], 'x': ['Soft Drinks'],
     'o': [['Pizza Hut - Gampola', 'No.44B, Gangasiri Road, Gampola.', 7.159615, 80.564509], ['Pizza Hut - Pilimathalawa', 'No.464, Colombo Road, Pilimathalawa', 7.266175, 80.553545]]},
    {'s': 'caravan-fresh', 'n': 'Caravan Fresh', 'c': '', 'st': 'certified', 'cat': ['restaurants'], 'x': [],
     'o': [['Caravan Fresh - Thihariya', 'NO 126 E, Kandy Road, Thihariya', 7.252861, 80.49737]]}]}


class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        REQ.append(self.path)
        body = HTML if self.path == '/' else json.dumps(DIRECTORY).encode() if self.path.startswith('/?api=hac') else b'{}'
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8' if self.path == '/' else 'application/json'); self.end_headers()
        self.wfile.write(body)
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]


def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:300]; passed += 1; print('PASS ' + name)


def note(page):
    return page.eval_on_selector('#fjBadges', 'e=>e.nextElementSibling.textContent')


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, geolocation={'latitude': NAWALAPITIYA[0], 'longitude': NAWALAPITIYA[1], 'accuracy': 15}, permissions=['geolocation'])
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(800); page.click('[data-tab="fajr"]'); page.wait_for_timeout(300)
    check('nothing recorded: "Next: First Fajr"', note(page) == 'Next: First Fajr', note(page))
    check('no "1 days" anywhere in the tab', not re.search(r'(?<!\d)1 days', page.inner_text('#fajrTab')))  # not "0 of 11 days" on the 11th
    page.click('#fjTabMark'); page.wait_for_timeout(200)
    check('after the first Fajr: "Next: 7 days (6 to go)"', note(page) == 'Next: 7 days (6 to go)', note(page))
    page.click('#fjTabUndo'); page.wait_for_timeout(200)
    for lang, want in [('ta', 'அடுத்தது: முதல் ஃபஜ்ர்'), ('si', 'ඊළඟ: පළමු ෆජ්ර්'), ('en', 'Next: First Fajr')]:
        page.click('[data-tab="today"]'); page.click('#languageButton'); page.wait_for_timeout(250); page.select_option('#langSelect', lang); page.click('#saveLang'); page.wait_for_timeout(300)
        page.click('[data-tab="fajr"]'); page.wait_for_timeout(300)
        check(f'{lang}: first-milestone line translated', note(page) == want, note(page))
    # ---- Discover > Restaurants near me
    page.click('[data-tab="discover"]'); page.wait_for_timeout(600); page.click('#dscRest'); page.wait_for_timeout(1500)
    names = page.eval_on_selector_all('#dscResults .dsc-outlet strong', 'els=>els.map(e=>e.textContent)')
    check('restaurants listed nearest first from Nawalapitiya', names[0] == 'Pizza Hut - Gampola', names)
    check('note says distances are straight-line', 'straight-line' in page.inner_text('#dscResults'))
    from urllib.parse import unquote
    hrefs = {r['n']: r['h'] for r in page.eval_on_selector_all('#dscResults .dsc-outlet', 'els=>els.map(e=>({n:e.querySelector("strong").textContent,h:e.querySelector(".dsc-dir").href}))')}
    th = unquote(hrefs['Caravan Fresh - Thihariya'])
    check('Thihariya directions search by name and address, not the wrong pin', 'destination=Caravan Fresh - Thihariya, NO 126 E, Kandy Road, Thihariya, Sri Lanka' in th and '7.25' not in th and '80.49' not in th, th)
    check('no directions link carries your location', all(str(NAWALAPITIYA[0]) not in h and '80.53' not in h for h in hrefs.values()))
    check('your location was never sent to the server', not any('7.05' in r or '80.53' in r for r in REQ), REQ[-4:])
    check('no JavaScript errors', not errors, errors)
    b.close()
print('TOTAL PASSED', passed)
