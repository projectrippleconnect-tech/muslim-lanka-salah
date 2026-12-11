"""Headless Chrome test of v47: the LIVE News section (small cards, own language, apart from official announcements).

Based on the v46 test data plus news items.

Sections (urgent alerts, upcoming deadlines, latest), followed areas (several districts, by province, saved on the phone,
the old single district carried over), place labels, the Local / Dates / Laws / Muslim affairs shortcuts, ranking,
the item sheet (closing date with countdown, "date from the notice", official source, calendar file), search by place
names in Tamil, and the three languages.
"""
import http.server, threading, os, json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v47.html')).read_bytes()
now = datetime.now(timezone.utc)
iso = lambda d: (now + d).strftime('%Y-%m-%dT%H:%M:%SZ')
ITEMS = [
  {"id": 1, "c": "alerts", "l": "en", "t": {"en": "Red warning: heavy rain"}, "src": "Disaster Management Centre", "of": 1, "at": iso(timedelta(hours=-2)), "ex": iso(timedelta(hours=20))},
  {"id": 2, "c": "official", "l": "en", "t": {"en": "Press release on a ministry visit"}, "src": "Ministry", "of": 1, "at": iso(timedelta(hours=-1))},
  {"id": 3, "c": "utilities", "l": "en", "t": {"en": "Water interruption in Gampola"}, "src": "Water Board", "of": 1, "d": ["kandy"], "sc": "r", "at": iso(timedelta(hours=-20))},
  {"id": 4, "c": "utilities", "l": "en", "t": {"en": "Water interruption in Dehiwala"}, "src": "Water Board", "of": 1, "d": ["colombo"], "sc": "r", "at": iso(timedelta(hours=-3))},
  {"id": 5, "c": "jobs", "l": "en", "t": {"en": "Vacancies: closing soon"}, "src": "SLBFE", "of": 1, "at": iso(timedelta(days=-4)), "dl": iso(timedelta(days=2)), "ad": 1},
  {"id": 6, "c": "trade", "l": "en", "t": {"en": "Paperless customs declaration"}, "src": "Sri Lanka Customs", "of": 1, "at": iso(timedelta(days=-2))},
  {"id": 7, "c": "local", "l": "ta", "t": {"ta": "வட மாகாண அறிவித்தல்"}, "src": "Northern Provincial Council", "of": 1, "d": ["jaffna", "kilinochchi", "mannar", "mullaitivu", "vavuniya"], "sc": "r", "at": iso(timedelta(days=-1))},
  {"id": 8, "c": "hajj", "l": "en", "t": {"en": "Hajj 2027 registration"}, "src": "Department of Muslim Religious and Cultural Affairs", "of": 1, "at": iso(timedelta(days=-3)), "dl": iso(timedelta(days=20))},
  {"id": 9, "c": "halal", "l": "en", "t": {"en": "HAC halal list update"}, "src": "HAC halal list changes (our copy of hac.lk)", "at": iso(timedelta(days=-1))},
  {"id": 10, "c": "official", "l": "en", "t": {"en": "Old circular"}, "src": "Ministry", "of": 1, "at": iso(timedelta(days=-40))},
  {"id": 21, "c": "news", "l": "en", "t": {"en": "Parliament passes the budget"}, "x": "The budget was passed with a majority of 120 votes…", "src": "Daily News", "u": "https://www.dailynews.lk/a", "at": iso(timedelta(minutes=-30)), "ex": iso(timedelta(hours=40))},
  {"id": 22, "c": "news", "l": "en", "t": {"en": "Rupee steady against the dollar"}, "src": "EconomyNext", "u": "https://economynext.com/b", "at": iso(timedelta(hours=-2)), "ex": iso(timedelta(hours=40))},
  {"id": 23, "c": "news", "l": "en", "t": {"en": "Train services resume on the coastal line"}, "src": "Newswire", "u": "https://www.newswire.lk/c", "at": iso(timedelta(hours=-3)), "ex": iso(timedelta(hours=40))},
  {"id": 24, "c": "news", "l": "en", "t": {"en": "Fourth news story"}, "src": "The Island", "u": "https://island.lk/d", "at": iso(timedelta(hours=-4)), "ex": iso(timedelta(hours=40))},
  {"id": 25, "c": "news", "l": "ta", "t": {"ta": "தமிழ்ச் செய்தி"}, "src": "Tamil outlet", "u": "https://example.lk/t", "at": iso(timedelta(hours=-1)), "ex": iso(timedelta(hours=40))},
]

class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json'):
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body if isinstance(body, bytes) else json.dumps(body).encode())
    def do_GET(self):
        p = self.path
        if p == '/': return self.reply(200, HTML, 'text/html; charset=utf-8')
        if p.startswith('/?api=settings'): return self.reply(200, {"settings": {"discover": {"enabled": True}, "maps": {"enabled": False, "tiles": ""}, "photos": {"enabled": False}, "fajr": {"enabled": True}, "live": {"enabled": True}}, "source": "database", "as_of": None})
        if p.startswith('/?api=live'): return self.reply(200, {"format": 1, "as_of": iso(timedelta()), "items": ITEMS})
        return self.reply(200, {})
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'
passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:500]; passed += 1; print('PASS ' + name)
def set_lang(page, lang):
    page.click('#languageButton'); page.wait_for_timeout(300); page.click('.lang-option[data-lang="%s"]' % lang); page.wait_for_timeout(500)
def titles(page, sel='#liveList .live-title'):
    return page.eval_on_selector_all(sel, 'els=>els.map(e=>e.textContent)')
def sections(page):
    return page.eval_on_selector_all('#liveList .live-section', 'els=>els.map(e=>e.textContent)')
def chip(page, label):
    page.locator('.live-chip', has_text=label).first.click(); page.wait_for_timeout(250)
def areas(page, districts):
    page.click('.live-areas'); page.wait_for_timeout(300)
    page.click('.live-areas-sheet .secondary-button')  # clear
    for d in districts: page.check(f'.live-areas-sheet input[value="{d}"]')
    page.click('.live-areas-sheet .primary-button'); page.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='en-GB', timezone_id='Asia/Colombo')
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(1200)
    pv = titles(page, '#livePreviewList .live-title')
    check('Today preview has no news', not any(t in pv for t in ['Parliament passes the budget', 'Rupee steady against the dollar']), pv)
    page.click('#liveNav'); page.wait_for_timeout(400)
    s = sections(page)
    check('All: urgent, upcoming, latest news, then official announcements', s == ['Urgent alerts', 'Upcoming deadlines', 'Latest news', 'Latest official announcements'], s)
    news = titles(page, '#liveList .live-card.news .live-title')
    check('three newest English stories as small cards', news == ['Parliament passes the budget', 'Rupee steady against the dollar', 'Train services resume on the coastal line'], news)
    t = titles(page)
    official = t[t.index('Train services resume on the coastal line') + 1:]
    check('news not mixed into the official list', not any(x in official for x in ['Parliament passes the budget', 'Fourth news story']), official)
    card = page.locator('#liveList .live-card.news', has_text='Parliament passes').first.inner_text()
    check('news card: News label and outlet, no official mark', 'News' in card and 'Daily News' in card and '✓' not in card, card)
    page.click('.live-news-more'); page.wait_for_timeout(300)
    check('View all opens the News chip', page.locator('.live-chip.on').inner_text().startswith('News'))
    t = titles(page)
    check('News list: every English story, newest first, Tamil story left out', t == ['Parliament passes the budget', 'Rupee steady against the dollar', 'Train services resume on the coastal line', 'Fourth news story'], t)
    first = page.locator('#liveList .live-card.news').first.inner_text()
    check('News list cards show the outlet teaser', 'majority of 120 votes' in first, first)
    page.locator('#liveList .live-card.news').first.click(); page.wait_for_timeout(300)
    sheet = page.inner_text('.sheet')
    check('story sheet: teaser, not-official note, read the full story', 'majority of 120 votes' in sheet and 'not an official announcement' in sheet and 'Read the full story' in sheet, sheet)
    check('story link goes to the outlet', page.get_attribute('.sheet a.live-open', 'href') == 'https://www.dailynews.lk/a')
    page.locator('.sheet .close-button').first.click(); page.wait_for_timeout(200)
    set_lang(page, 'ta'); page.click('#liveNav'); page.wait_for_timeout(300); chip(page, 'செய்திகள்')
    check('Tamil reader sees the Tamil story only', titles(page) == ['தமிழ்ச் செய்தி'], titles(page))
    set_lang(page, 'si'); page.click('#liveNav'); page.wait_for_timeout(300); chip(page, 'පුවත්')
    check('Sinhala reader with no Sinhala news sees English', titles(page)[0] == 'Parliament passes the budget', titles(page))
    check('no page errors', not errors, errors)
    b.close()
print(f'v47 news: {passed} checks passed, TOTAL PASSED {passed}')
