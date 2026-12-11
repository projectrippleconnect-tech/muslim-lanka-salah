"""Headless Chrome test of v48: LIVE filters (panel, chip counts, filter line) on the v47 data.

Originally the v47 News test (small cards, own language, apart from official announcements).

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

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v48.html')).read_bytes()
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
    page.click('#liveNav'); page.wait_for_timeout(400)
    chips = page.eval_on_selector_all('.live-chip', 'els=>els.map(e=>e.textContent.trim())')
    check('chips show how many items they have', 'Jobs 1' in chips and 'News 4' in chips and 'Dates 2' in chips, chips)
    check('a shortcut with nothing in it is hidden', not any(c.startswith('Education') for c in chips), chips)
    page.click('.live-filter-btn'); page.wait_for_timeout(300)
    sheet = page.text_content('.sheet')  # headings are shown in capitals by CSS
    check('panel: order, dates only, categories by group and sources', all(w in sheet for w in ['Order', 'Most relevant', 'Newest first', 'Only with a closing date or event', 'Categories', 'Muslim affairs', 'Sources']), sheet[:400])
    check('panel shows counts and the official mark for sources', '✓ Water Board' in sheet and 'Daily News' in sheet, sheet)
    btn = lambda: page.inner_text('.live-filter-sheet .primary-button')
    total = btn()
    page.check('.live-filter-sheet input[value="utilities"]'); page.wait_for_timeout(100)
    check('the Show button counts the results as you choose', btn() != total and btn().startswith('Show '), (total, btn()))
    page.click('.live-filter-sheet .primary-button'); page.wait_for_timeout(300)
    t = titles(page)
    check('category filter: only power and water items', t == ['Water interruption in Gampola', 'Water interruption in Dehiwala'] or sorted(t) == sorted(['Water interruption in Gampola', 'Water interruption in Dehiwala']), t)
    check('filter button shows the number of filters', page.inner_text('.live-filter-btn').strip() == '☰ 1')
    check('filter line says what is active', 'Filtered: 1 categories' in page.inner_text('.live-filterline'), page.inner_text('.live-filterline'))
    check('no sections while filtered', sections(page) == [], sections(page))
    stored = page.evaluate("JSON.parse(localStorage.getItem('ml.live.v1')).filter")
    check('filters are saved on the phone', stored.get('cats') == ['utilities'], stored)
    page.reload(); page.wait_for_timeout(1200); page.click('#liveNav'); page.wait_for_timeout(400)
    check('filters survive closing the app', page.inner_text('.live-filter-btn').strip() == '☰ 1')
    page.click('.live-filterline .link-button'); page.wait_for_timeout(300)
    check('Clear brings everything back', sections(page)[:1] == ['Urgent alerts'] and page.locator('.live-filterline').count() == 0)
    # source filter and newest first
    page.click('.live-filter-btn'); page.wait_for_timeout(300)
    page.check('.live-filter-sheet input[value="SLBFE"]'); page.check('.live-filter-sheet input[value="Department of Muslim Religious and Cultural Affairs"]')
    page.locator('.live-filter-sheet .live-chip', has_text='Newest first').click()
    page.click('.live-filter-sheet .primary-button'); page.wait_for_timeout(300)
    t = titles(page)
    check('source filter and newest first', t == ['Hajj 2027 registration', 'Vacancies: closing soon'], t)
    check('two filters counted', page.inner_text('.live-filter-btn').strip() == '☰ 2')
    page.click('.live-filter-btn'); page.wait_for_timeout(300)
    page.click('.live-filter-sheet .secondary-button'); page.wait_for_timeout(100)
    check('Clear all in the panel unticks everything', page.locator('.live-filter-sheet input:checked').count() == 0)
    page.check('.live-filter-sheet input[type=checkbox] >> nth=0')  # only with a date
    page.click('.live-filter-sheet .primary-button'); page.wait_for_timeout(300)
    check('only items with a closing date or event', sorted(titles(page)) == sorted(['Vacancies: closing soon', 'Hajj 2027 registration']), titles(page))
    page.click('.live-filterline .link-button'); page.wait_for_timeout(200)
    # news filter through the panel
    page.click('.live-filter-btn'); page.wait_for_timeout(300)
    page.check('.live-filter-sheet input[value="news"]'); page.click('.live-filter-sheet .primary-button'); page.wait_for_timeout(300)
    chip(page, 'News')
    check('News chip with a category filter still lists news', len(titles(page)) == 4, titles(page))
    page.click('.live-filterline .link-button'); page.wait_for_timeout(200)
    set_lang(page, 'ta'); page.click('#liveNav'); page.wait_for_timeout(300); page.click('.live-filter-btn'); page.wait_for_timeout(300)
    check('Tamil panel', 'வரிசை' in page.text_content('.sheet') and 'மூலங்கள்' in page.text_content('.sheet'))
    page.locator('.sheet .close-button').first.click(); page.wait_for_timeout(200)
    set_lang(page, 'si'); page.click('#liveNav'); page.wait_for_timeout(300); page.click('.live-filter-btn'); page.wait_for_timeout(300)
    check('Sinhala panel', 'අනුපිළිවෙළ' in page.inner_text('.sheet') and 'මූලාශ්‍ර' in page.text_content('.sheet'))
    check('no page errors', not errors, errors)
    b.close()
print(f'v48 filters: {passed} checks passed, TOTAL PASSED {passed}')
