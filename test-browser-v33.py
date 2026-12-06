"""Headless Chrome check of v33: the Rijal Al-Fajr milestone line in the Fajr tab, EN/TA/SI."""
import http.server, threading, os, json
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'live-v33.html')).read_bytes()
passed = 0


class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8' if self.path == '/' else 'application/json'); self.end_headers()
        self.wfile.write(HTML if self.path == '/' else b'{}')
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
    page = b.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(800); page.click('[data-tab="fajr"]'); page.wait_for_timeout(300)
    check('nothing recorded: "Next: First Fajr"', note(page) == 'Next: First Fajr', note(page))
    check('no "1 days" anywhere in the tab', '1 days' not in page.inner_text('#fajrTab'))
    page.click('#fjTabMark'); page.wait_for_timeout(200)
    check('after the first Fajr: "Next: 7 days (6 to go)"', note(page) == 'Next: 7 days (6 to go)', note(page))
    page.click('#fjTabUndo'); page.wait_for_timeout(200)
    for lang, want in [('ta', 'அடுத்தது: முதல் ஃபஜ்ர்'), ('si', 'ඊළඟ: පළමු ෆජ්ර්'), ('en', 'Next: First Fajr')]:
        page.click('[data-tab="today"]'); page.click('#languageButton'); page.wait_for_timeout(250); page.select_option('#langSelect', lang); page.click('#saveLang'); page.wait_for_timeout(300)
        page.click('[data-tab="fajr"]'); page.wait_for_timeout(300)
        check(f'{lang}: first-milestone line translated', note(page) == want, note(page))
    check('no JavaScript errors', not errors, errors)
    b.close()
print('TOTAL PASSED', passed)
