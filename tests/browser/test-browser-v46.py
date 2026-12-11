"""Headless Chrome test of v46: LIVE official information, relevant to you.

Sections (urgent alerts, upcoming deadlines, latest), followed areas (several districts, by province, saved on the phone,
the old single district carried over), place labels, the Local / Dates / Laws / Muslim affairs shortcuts, ranking,
the item sheet (closing date with countdown, "date from the notice", official source, calendar file), search by place
names in Tamil, and the three languages.
"""
import http.server, threading, os, json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v46.html')).read_bytes()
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
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='en-GB', timezone_id='Asia/Colombo', accept_downloads=True)
    # A phone that used v45 with one district saved
    ctx.add_init_script("try{if(!localStorage.getItem('ml.live.v1'))localStorage.setItem('ml.live.v1',JSON.stringify({district:'kandy',saved:[]}))}catch(e){}")
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(1200)
    check('header says official information, relevant to you', 'Official information. Relevant to you.' in page.inner_text('#liveTab .live-header'))
    page.click('#liveNav'); page.wait_for_timeout(400)
    check('the v45 district carries over as a followed area', page.inner_text('.live-areas').strip() == '📍 Kandy', page.inner_text('.live-areas'))
    s = sections(page)
    check('All starts with urgent alerts, then upcoming deadlines, then the latest', s == ['Urgent alerts', 'Upcoming deadlines', 'Latest official announcements'], s)
    t = titles(page)
    check('urgent alert first, then the nearest closing dates', t[:3] == ['Red warning: heavy rain', 'Vacancies: closing soon', 'Hajj 2027 registration'], t)
    check('Kandy follower: Gampola interruption shown, Dehiwala and Northern items hidden', 'Water interruption in Gampola' in t and 'Water interruption in Dehiwala' not in t and 'வட மாகாண அறிவித்தல்' not in t, t)
    latest = t[3:]
    check('ranking: the local water interruption comes above the national press release', latest.index('Water interruption in Gampola') < latest.index('Press release on a ministry visit'), latest)
    check('ranking: a 40-day-old circular comes last', latest[-1] == 'Old circular', latest)
    card = page.locator('#liveList .live-card', has_text='Water interruption in Gampola').first
    check('card shows the place', 'Kandy' in card.inner_text(), card.inner_text())
    check('card marks an official source', '✓ Water Board' in card.inner_text())
    nat = page.locator('#liveList .live-card', has_text='Press release').first.inner_text()
    check('a national item says All Sri Lanka', 'All Sri Lanka' in nat, nat)
    hac = page.locator('#liveList .live-card', has_text='HAC halal list update').first.inner_text()
    check('our HAC copy is not marked official', '✓' not in hac, hac)
    dl = page.locator('#liveList .live-card', has_text='Vacancies: closing soon').first.inner_text()
    check('card shows when it closes', 'Closes' in dl, dl)

    # followed areas: a province and a second area
    areas(page, ['jaffna', 'kilinochchi', 'mannar', 'mullaitivu', 'vavuniya', 'colombo'])
    t = titles(page)
    check('following Northern Province and Colombo', 'வட மாகாண அறிவித்தல்' in t and 'Water interruption in Dehiwala' in t and 'Water interruption in Gampola' not in t, t)
    check('area button names the first area and the count', page.inner_text('.live-areas').strip() == '📍 Colombo +5', page.inner_text('.live-areas'))
    np_card = page.locator('#liveList .live-card', has_text='வட மாகாண').first.inner_text()
    check('an item covering a whole province says so', 'Northern Province' in np_card, np_card)
    chip(page, 'Local')
    t = titles(page)
    check('Local shows only items for your areas', sorted(t) == sorted(['Water interruption in Dehiwala', 'வட மாகாண அறிவித்தல்']), t)
    page.click('.live-areas'); page.wait_for_timeout(300)
    prov = page.locator('.live-prov', has_text='Northern Province').first
    check('a province box is ticked when all its districts are', prov.locator('legend input').is_checked())
    page.click('.live-areas-sheet .secondary-button'); page.click('.live-areas-sheet .primary-button'); page.wait_for_timeout(300)
    check('All Sri Lanka: no areas, everything shown', page.inner_text('.live-areas').strip() == '📍 All Sri Lanka')
    stored = page.evaluate("JSON.parse(localStorage.getItem('ml.live.v1'))")
    check('areas are saved on the phone only, in the new form', stored.get('areas') == [] and 'district' not in stored, stored)

    chip(page, 'Dates')
    t = titles(page)
    check('Dates: only items with a coming date, nearest first', t == ['Vacancies: closing soon', 'Hajj 2027 registration'], t)
    chip(page, 'Laws')
    check('Laws & rules includes import and export notices', titles(page) == ['Paperless customs declaration'], titles(page))
    chip(page, 'Muslim affairs')
    t = titles(page)
    check('Muslim affairs: Hajj, halal and community', set(t) == {'Hajj 2027 registration', 'HAC halal list update'} or set(t) >= {'Hajj 2027 registration', 'HAC halal list update'}, t)
    chip(page, 'All')

    # item sheet
    page.locator('#liveList .live-card', has_text='Vacancies: closing soon').first.click(); page.wait_for_timeout(400)
    sheet = page.inner_text('.sheet')
    check('item: closing date with a countdown', 'Closing date' in sheet and 'Closes' in sheet, sheet)
    check('item: a date taken from the notice says so', 'Date taken from the notice' in sheet, sheet)
    check('item: official source shown', 'Official source' in sheet, sheet)
    with page.expect_download() as dl_info:
        page.click('.live-cal')
    d = dl_info.value; path = d.path(); ics = Path(path).read_text()
    check('calendar file downloads with the date and a reminder', d.suggested_filename == 'muslim-lanka-5.ics' and 'DTSTART;VALUE=DATE:' in ics and 'TRIGGER:-P1D' in ics, ics[:300])
    page.keyboard.press('Escape'); page.wait_for_timeout(200)
    if page.locator('.sheet .close-button').count() and page.locator('.sheet .close-button').first.is_visible(): page.locator('.sheet .close-button').first.click()
    page.wait_for_timeout(200)
    page.locator('#liveList .live-card', has_text='Press release').first.click(); page.wait_for_timeout(300)
    check('an item without a date has no calendar button', page.locator('.live-cal').count() == 0)
    page.locator('.sheet .close-button').first.click(); page.wait_for_timeout(200)

    # search across languages and place names
    page.fill('.live-bar input', 'யாழ்ப்பாணம்'); page.wait_for_timeout(250)
    check('search by a Tamil district name finds the Northern notice', titles(page) == ['வட மாகாண அறிவித்தல்'], titles(page))
    page.fill('.live-bar input', 'kandy'); page.wait_for_timeout(250)
    check('search by district finds items in that district', titles(page) == ['Water interruption in Gampola'], titles(page))
    page.fill('.live-bar input', ''); page.wait_for_timeout(250)

    for lang, sub, up, area in [('ta', 'அதிகாரப்பூர்வ தகவல்', 'வரவிருக்கும் இறுதித் தேதிகள்', 'முழு இலங்கை'), ('si', 'නිල තොරතුරු', 'ළඟ එන අවසන් දින', 'මුළු ශ්‍රී ලංකාව')]:
        set_lang(page, lang); page.click('#liveNav'); page.wait_for_timeout(400)
        check(f'{lang}: header, sections and areas translated', sub in page.inner_text('#liveTab .live-header') and up in sections(page) and area in page.inner_text('.live-areas'), (sections(page), page.inner_text('.live-areas')))
    set_lang(page, 'en')
    page.click('#todayNav') if page.locator('#todayNav').count() else page.click('nav button >> nth=0'); page.wait_for_timeout(400)
    pv = titles(page, '#livePreviewList .live-title')
    check('Today preview shows the three most relevant', pv[0] == 'Red warning: heavy rain' and len(pv) == 3, pv)
    check('no page errors', not errors, errors)
    b.close()
print(f'v46 LIVE official: {passed} checks passed, TOTAL PASSED {passed}')
