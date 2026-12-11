"""Headless Chrome test of v48: organizing and filtering the LIVE feed (filter panel: sort, sources, dates only;
chip counts; removable filter tags; date headings).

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
  {"id": 1, "si": "dmc-weather", "c": "alerts", "l": "en", "t": {"en": "Red warning: heavy rain"}, "src": "Disaster Management Centre", "of": 1, "at": iso(timedelta(hours=-2)), "ex": iso(timedelta(hours=20))},
  {"id": 2, "si": "ministry", "c": "official", "l": "en", "t": {"en": "Press release on a ministry visit"}, "src": "Ministry", "of": 1, "at": iso(timedelta(hours=-1))},
  {"id": 3, "si": "nwsdb", "c": "utilities", "l": "en", "t": {"en": "Water interruption in Gampola"}, "src": "Water Board", "of": 1, "d": ["kandy"], "sc": "r", "at": iso(timedelta(hours=-20))},
  {"id": 4, "si": "nwsdb", "c": "utilities", "l": "en", "t": {"en": "Water interruption in Dehiwala"}, "src": "Water Board", "of": 1, "d": ["colombo"], "sc": "r", "at": iso(timedelta(hours=-3))},
  {"id": 5, "si": "slbfe", "c": "jobs", "l": "en", "t": {"en": "Vacancies: closing soon"}, "src": "SLBFE", "of": 1, "at": iso(timedelta(days=-4)), "dl": iso(timedelta(days=2)), "ad": 1},
  {"id": 6, "si": "customs", "c": "trade", "l": "en", "t": {"en": "Paperless customs declaration"}, "src": "Sri Lanka Customs", "of": 1, "at": iso(timedelta(days=-2))},
  {"id": 7, "si": "np-council", "c": "local", "l": "ta", "t": {"ta": "வட மாகாண அறிவித்தல்"}, "src": "Northern Provincial Council", "of": 1, "d": ["jaffna", "kilinochchi", "mannar", "mullaitivu", "vavuniya"], "sc": "r", "at": iso(timedelta(days=-1))},
  {"id": 8, "si": "mrca", "c": "hajj", "l": "en", "t": {"en": "Hajj 2027 registration"}, "src": "Department of Muslim Religious and Cultural Affairs", "of": 1, "at": iso(timedelta(days=-3)), "dl": iso(timedelta(days=20))},
  {"id": 9, "si": "hac", "c": "halal", "l": "en", "t": {"en": "HAC halal list update"}, "src": "HAC halal list changes (our copy of hac.lk)", "at": iso(timedelta(days=-1))},
  {"id": 10, "si": "ministry", "c": "official", "l": "en", "t": {"en": "Old circular"}, "src": "Ministry", "of": 1, "at": iso(timedelta(days=-40))},
  {"id": 21, "si": "n-dailynews", "c": "news", "l": "en", "t": {"en": "Parliament passes the budget"}, "x": "The budget was passed with a majority of 120 votes…", "src": "Daily News", "u": "https://www.dailynews.lk/a", "at": iso(timedelta(minutes=-30)), "ex": iso(timedelta(hours=40))},
  {"id": 22, "si": "n-economynext", "c": "news", "l": "en", "t": {"en": "Rupee steady against the dollar"}, "src": "EconomyNext", "u": "https://economynext.com/b", "at": iso(timedelta(hours=-2)), "ex": iso(timedelta(hours=40))},
  {"id": 23, "si": "n-newswire", "c": "news", "l": "en", "t": {"en": "Train services resume on the coastal line"}, "src": "Newswire", "u": "https://www.newswire.lk/c", "at": iso(timedelta(hours=-3)), "ex": iso(timedelta(hours=40))},
  {"id": 24, "si": "n-island", "c": "news", "l": "en", "t": {"en": "Fourth news story"}, "src": "The Island", "u": "https://island.lk/d", "at": iso(timedelta(hours=-4)), "ex": iso(timedelta(hours=40))},
  {"id": 25, "si": "n-tamil", "c": "news", "l": "ta", "t": {"ta": "தமிழ்ச் செய்தி"}, "src": "Tamil outlet", "u": "https://example.lk/t", "at": iso(timedelta(hours=-1)), "ex": iso(timedelta(hours=40))},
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
    jobs = page.locator('.live-chip', has_text='Jobs').first.inner_text()
    check('chips show how many items they hold', ''.join(jobs.split()) == 'Jobs1', jobs)
    news = page.locator('.live-chip', has_text='News').first.inner_text()
    check('News chip counts English stories', ''.join(news.split()) == 'News4', news)
    check('filter button starts plain', page.inner_text('.live-filter-btn').strip() == '⚙')
    page.click('.live-filter-btn'); page.wait_for_timeout(300)
    sheet = page.inner_text('.sheet')
    for g in ['Muslim institutions', 'Government', 'Safety, health and utilities', 'Local councils', 'News outlets']:
        check('filter panel groups sources: ' + g, g in sheet, sheet[:300])
    mi = page.locator('.live-src-opt', has_text='Ministry').first.inner_text()
    check('each source shows how many items it has', mi.strip().endswith('2'), mi)
    check('a source not in the list goes under Other', 'Other' in sheet)
    page.check('.live-src-opt input[value="mrca"]'); page.check('.live-src-opt input[value="customs"]')
    page.click('.live-seg-btn[data-sort="newest"]')
    page.click('.live-filter-sheet .primary-button'); page.wait_for_timeout(300)
    t = titles(page)
    check('two sources, newest first', t == ['Paperless customs declaration', 'Hajj 2027 registration'], t)
    check('the filter button shows two active filters', page.inner_text('.live-filter-btn').strip() == '⚙ 2', page.inner_text('.live-filter-btn'))
    pills = page.eval_on_selector_all('.live-pill', 'els=>els.map(e=>e.textContent)')
    check('active filters shown as removable tags', pills == ['Newest first ✕', '2 sources ✕'], pills)
    heads = page.eval_on_selector_all('#liveList .live-section', 'els=>els.map(e=>e.textContent)')
    check('newest first is grouped by day', heads == ['This week'], heads)
    stored = page.evaluate("JSON.parse(localStorage.getItem('ml.live.v1'))")
    check('filters are saved on the phone', stored['sort'] == 'newest' and sorted(stored['srcs']) == ['customs', 'mrca'], stored)
    page.locator('.live-pill', has_text='sources').click(); page.wait_for_timeout(300)
    check('removing the sources tag shows all sources again', 'Water interruption in Gampola' in titles(page), titles(page))
    page.locator('.live-pill', has_text='Newest').click(); page.wait_for_timeout(300)
    check('no filters: the sections come back', 'Urgent alerts' in page.eval_on_selector_all('#liveList .live-section', 'els=>els.map(e=>e.textContent)'))
    page.click('.live-filter-btn'); page.wait_for_timeout(300)
    page.check('.live-only-dates'); page.click('.live-seg-btn[data-sort="closing"]')
    page.click('.live-filter-sheet .primary-button'); page.wait_for_timeout(300)
    check('only items with a date, closing soonest first', titles(page) == ['Vacancies: closing soon', 'Hajj 2027 registration'], titles(page))
    page.click('.live-filter-btn'); page.wait_for_timeout(300)
    page.check('.live-src-opt input[value="n-economynext"]'); page.uncheck('.live-only-dates')
    page.click('.live-filter-sheet .primary-button'); page.wait_for_timeout(300)
    check('picking a news outlet shows its stories in All', titles(page) == ['Rupee steady against the dollar'], titles(page))
    page.click('.live-filter-btn'); page.wait_for_timeout(300); page.click('.live-filter-sheet .secondary-button'); page.click('.live-filter-sheet .primary-button'); page.wait_for_timeout(300)
    check('Clear all removes every filter', page.locator('.live-pill').count() == 0 and page.inner_text('.live-filter-btn').strip() == '⚙')
    chip(page, 'News')
    heads = page.eval_on_selector_all('#liveList .live-section', 'els=>els.map(e=>e.textContent)')
    check('News is grouped by day', heads[:1] == ['Today'], heads)
    set_lang(page, 'ta'); page.click('#liveNav'); page.wait_for_timeout(300)
    page.click('.live-filter-btn'); page.wait_for_timeout(300)
    check('Tamil filter panel', 'வரிசைப்படுத்து' in page.inner_text('.sheet') and 'செய்தி ஊடகங்கள்' in page.inner_text('.sheet'))
    page.locator('.sheet .close-button').first.click()
    check('no page errors', not errors, errors)
    b.close()
print(f'v48 filters: {passed} checks passed, TOTAL PASSED {passed}')
