"""Headless Chrome test of v43: Discover links as compact cards.

Your space is a two-column grid of cards, Ask a Scholar one wide card, the three HAC links three small cards in a row.
Every card still opens what it opened before. Checked in English, Tamil and Sinhala at 390 px and at 360 px.
"""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v43.html')).read_bytes()
SETTINGS = json.dumps({"settings": {"discover": {"enabled": True}, "maps": {"enabled": False, "tiles": ""}, "photos": {"enabled": False}}, "source": "database", "as_of": None}).encode()

class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body, ct = (HTML, 'text/html; charset=utf-8') if self.path == '/' else ((SETTINGS if self.path.startswith('/?api=settings') else b'{}'), 'application/json')
        self.send_response(200); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'
passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:300]; passed += 1; print('PASS ' + name)

def boxes(page, sel):
    return page.eval_on_selector_all(sel, 'els=>els.map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)]})')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    for width in (390, 360):
        page = b.new_page(viewport={'width': width, 'height': 844}); errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url); page.wait_for_timeout(800)
        for lang in ('en', 'ta', 'si'):
            if lang != 'en':
                page.click('#languageButton'); page.wait_for_timeout(300); page.click('.lang-option[data-lang="%s"]' % lang); page.wait_for_timeout(400)
            page.click('[data-tab="discover"]'); page.wait_for_timeout(300)
            cards = boxes(page, '#discoverTab .more-list:not(.qa-entry) button')
            check(f'{width} {lang}: six Your space cards, two per row', len(cards) == 6 and all(cards[i][1] == cards[i + 1][1] and cards[i][0] < cards[i + 1][0] for i in (0, 2, 4)) and cards[2][1] > cards[0][1], cards)
            check(f'{width} {lang}: cards fit the screen', all(c[0] >= 0 and c[2] <= width for c in cards), cards)
            hac = boxes(page, '.hac-card .nearby-actions a')
            check(f'{width} {lang}: three HAC cards in one row', len(hac) == 3 and len({h[1] for h in hac}) == 1 and hac[2][2] <= width, hac)
            qa = boxes(page, '#moreQa')[0]
            check(f'{width} {lang}: Ask a Scholar is one wide card', qa[2] - qa[0] > cards[1][2] - cards[0][0] - 2, (qa, cards[:2]))
        for bid in ('moreReminders', 'moreSchedule', 'moreFriday', 'moreDisplay', 'moreQa'):
            page.click('#' + bid); page.wait_for_timeout(400)
            check(f'{width}: {bid} still opens its sheet', page.locator('#overlay').is_visible())
            page.click('#closeSheet'); page.wait_for_timeout(250)
        page.click('#moreFajr'); page.wait_for_timeout(300)
        check(f'{width}: Rijal Al-Fajr card opens the Fajr tab', page.locator('#fajrTab.active').count() == 1)
        hrefs = page.eval_on_selector_all('.hac-card a', 'els=>els.map(e=>e.href)')
        check(f'{width}: HAC links unchanged', hrefs == ['https://www.hac.lk/en/certified-brands/consumer', 'https://www.hac.lk/en/cancelled-brands', 'https://www.hac.lk/en/cancelled-companies'], hrefs)
        check(f'{width}: no page errors', not errors, errors)
        page.close()
    b.close()
print(f'v43 browser: {passed} checks passed, TOTAL PASSED {passed}')
