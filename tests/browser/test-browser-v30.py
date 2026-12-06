"""Headless Chrome test of v30: the "My Fajr" card on Today (Rijal Al-Fajr phase 1), in EN/TA/SI.

Checks the real UI path: one tap to record, undo, streak and total, 7/30/40 challenges, the gentle
missed-day message, completion, the owner switch, small screens, and that nothing about Fajr leaves the phone.
"""
import http.server, threading, os, json
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v30.html')).read_bytes()
MOSQUES = Path('data/mosques/mosque-snapshot-v20.json').read_bytes()
SW = Path('app/service-worker/prayer-sw-v22.js').read_bytes()
SHOTS = os.getenv('SHOTS_DIR')
STATE = {'fajr': None}
REQUESTS = []


class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json'):
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)

    def do_GET(self):
        REQUESTS.append(('GET', self.path, ''))
        if self.path == '/': return self.reply(200, HTML, 'text/html; charset=utf-8')
        if self.path.startswith('/?api=settings'):
            s = {"discover": {"enabled": True}, "maps": {"enabled": False, "tiles": ""}, "photos": {"enabled": False}}
            if STATE['fajr'] is not None: s['fajr'] = {'enabled': STATE['fajr']}
            return self.reply(200, json.dumps({"settings": s, "source": "database", "as_of": None}).encode())
        if self.path.startswith('/?api=mosques'): return self.reply(200, MOSQUES)
        if self.path == '/?asset=sw': return self.reply(200, SW, 'application/javascript')
        if self.path.startswith('/?api=hac'): return self.reply(503, b'{"available":false}')
        return self.reply(200, b'{}')

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode()
        REQUESTS.append(('POST', self.path, body)); return self.reply(405, b'{}')

    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0


def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:400]; passed += 1; print('PASS ' + name)


def colombo(days_ago=0):
    return (datetime.now(ZoneInfo('Asia/Colombo')).date() - timedelta(days=days_ago)).isoformat()


def seed(page, offsets, ch=None):
    """Write Fajr history relative to today (Asia/Colombo) and reload. offsets: days ago (0 = today)."""
    d = {'v': 1, 'days': {colombo(o): 'm' for o in offsets}, 'ch': {'len': ch[0], 'start': colombo(ch[1])} if ch else None}
    page.evaluate("d=>localStorage.setItem('ml.fajr.v1',JSON.stringify(d))", d)
    page.reload(); page.wait_for_timeout(700)


WORDS = {'en': ('Did you pray Fajr today?', 'At masjid', '7 days'), 'ta': ('இன்று ஃபஜ்ர் தொழுதீர்களா?', 'பள்ளிவாசலில்', '7 நாட்கள்'),
         'si': ('අද ෆජ්ර් සලාතය ඉටු කළාද?', 'පල්ලියේ', 'දින 7')}

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(900)

    # ---- first visit
    check('card is on Today and visible', page.locator('#todayTab #fajrCard').is_visible())
    check('first visit: question and two buttons, no stats, no missed message',
          page.inner_text('#fajrAsk').startswith('Did you pray Fajr today?') and page.locator('#fajrMasjid').is_visible() and page.locator('#fajrHome').is_visible()
          and page.inner_text('#fajrStats') == '' and page.eval_on_selector('#fajrMsg', 'e=>e.hidden'))
    check('first visit: challenge choices 7, 30, 40', page.eval_on_selector_all('#fajrCh .fajr-chip', 'els=>els.map(e=>e.dataset.len).join()') == '7,30,40')
    check('buttons are big enough to tap (44px+)', page.eval_on_selector('#fajrMasjid', 'e=>e.getBoundingClientRect().height') >= 44)
    if SHOTS: page.screenshot(path=f'{SHOTS}/fajr-first.png')

    # ---- one tap
    page.click('#fajrMasjid'); page.wait_for_timeout(200)
    check('one tap records it: done line shown, question hidden', page.locator('#fajrDone').is_visible() and not page.locator('#fajrAsk').is_visible())
    check('done line says where', 'at masjid' in page.inner_text('#fajrOk'))
    check('total appears after the first Fajr', page.inner_text('#fajrStats') == '1 total')
    saved = page.evaluate("JSON.parse(localStorage.getItem('ml.fajr.v1'))")
    check('saved on the phone with today\'s Colombo date', saved['days'] == {colombo(): 'm'}, saved)
    page.reload(); page.wait_for_timeout(700)
    check('survives a reload', page.locator('#fajrDone').is_visible())
    page.click('#fajrUndo'); page.wait_for_timeout(200)
    check('undo brings the question back and clears today', page.locator('#fajrAsk').is_visible() and page.evaluate("JSON.parse(localStorage.getItem('ml.fajr.v1')).days") == {})
    page.click('#fajrHome'); page.wait_for_timeout(200)
    check('at home is recorded as home', 'at home' in page.inner_text('#fajrOk'))

    # ---- challenge
    page.click('#fajrCh .fajr-chip[data-len="40"]'); page.wait_for_timeout(200)
    check('starting a 40-day challenge counts today', page.inner_text('#fajrCh').strip() == '1 of 40 days' and page.get_attribute('#fajrCh .fajr-bar', 'aria-valuenow') == '1')
    check('chips gone while a challenge runs', page.locator('#fajrCh .fajr-chip').count() == 0)

    # ---- streak, missed day, cumulative progress
    seed(page, [0, 1, 2, 3, 4], (7, 6))
    check('streak and total', page.inner_text('#fajrStats') == '5-day streak · 5 total', page.inner_text('#fajrStats'))
    check('7-day challenge progress', page.inner_text('#fajrCh').strip() == '5 of 7 days')
    seed(page, [2, 3, 5, 6], (7, 6))
    check('missed yesterday and today open: gentle message, total kept', not page.eval_on_selector('#fajrMsg', 'e=>e.hidden') and 'still counts' in page.inner_text('#fajrMsg') and page.inner_text('#fajrStats') == '4 total')
    check('missed days do not reset challenge progress', page.inner_text('#fajrCh').strip() == '4 of 7 days')
    page.click('#fajrMasjid'); page.wait_for_timeout(200)
    check('praying today hides the missed message', page.eval_on_selector('#fajrMsg', 'e=>e.hidden'))
    seed(page, [0, 1, 2, 4, 5, 6, 8], (7, 8))
    check('challenge complete message and start another', 'challenge complete' in page.inner_text('#fajrCh') and page.locator('#fajrAgain').is_visible())
    if SHOTS: page.screenshot(path=f'{SHOTS}/fajr-complete.png')
    page.click('#fajrAgain'); page.wait_for_timeout(200)
    check('start another: choices come back, history kept', page.locator('#fajrCh .fajr-chip').count() == 3 and page.inner_text('#fajrStats').endswith('7 total'))

    # ---- garbage in storage never breaks the app
    page.evaluate("localStorage.setItem('ml.fajr.v1','{not json')"); page.reload(); page.wait_for_timeout(700)
    check('broken saved data: card still works from empty', page.locator('#fajrAsk').is_visible() and page.inner_text('#fajrStats') == '')

    # ---- reminder link reuses the existing reminder settings
    page.click('#fajrRemind'); page.wait_for_timeout(400)
    check('Fajr reminder opens the existing reminder settings', not page.eval_on_selector('#overlay', 'e=>e.hidden'))
    page.click('#closeSheet'); page.reload(); page.wait_for_timeout(700)

    # ---- languages
    for lang in ['ta', 'si', 'en']:
        page.click('#languageButton'); page.wait_for_timeout(300)
        page.select_option('#langSelect', lang); page.click('#saveLang'); page.wait_for_timeout(400)
        q, btn, chip = WORDS[lang]; t = page.inner_text('#fajrCard')
        check(f'{lang}: card translated', q in t and btn in t and chip in t, t)
        if SHOTS: page.screenshot(path=f'{SHOTS}/fajr-{lang}.png')

    # ---- privacy: nothing about Fajr is sent
    check('no request carries Fajr data', not any('fajr' in (path + body).lower() and not path.startswith('/?api=settings') for _, path, body in REQUESTS), REQUESTS[-5:])
    check('no POST requests at all from the card', not any(m == 'POST' for m, _, _ in REQUESTS))

    # ---- owner switch
    STATE['fajr'] = False
    page.reload(); page.wait_for_timeout(1200)
    check('owner switched it off: card hidden, prayer table still there', page.eval_on_selector('#fajrCard', 'e=>e.hidden') and page.locator('#prayerList').is_visible())
    STATE['fajr'] = None
    page.evaluate("localStorage.removeItem('ml.settings.v1')"); page.reload(); page.wait_for_timeout(1200)
    check('missing setting means on', page.locator('#fajrCard').is_visible())

    # ---- small phone: card fits, prayer list reachable by scrolling, nothing overlaps
    small = ctx.new_page(); small.set_viewport_size({'width': 320, 'height': 568}); small.on('pageerror', lambda e: errors.append(str(e)))
    small.goto(url); small.wait_for_timeout(900)
    box = small.eval_on_selector('#fajrCard', 'e=>{const r=e.getBoundingClientRect();return [r.left,r.right,r.width]}')
    check('small phone: card within the screen width', box[0] >= 0 and box[1] <= 320, box)
    small.eval_on_selector('#todayTab', 'e=>e.scrollTop=e.scrollHeight'); small.wait_for_timeout(200)
    check('small phone: the prayer table is still reachable', small.eval_on_selector('#prayerList', 'e=>e.getBoundingClientRect().top<568'))
    check('small phone: buttons do not wrap their text into overflow', small.eval_on_selector('#fajrMasjid', 'e=>e.scrollWidth<=e.clientWidth+1'))
    if SHOTS: small.screenshot(path=f'{SHOTS}/fajr-small.png')

    check('no JavaScript errors', not errors, errors)
    b.close()
print('TOTAL PASSED', passed)
