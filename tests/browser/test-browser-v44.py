"""Headless Chrome test of v44: Muslim Lanka LIVE (phase 1).

A fake server answers ?api=settings (LIVE on or off), ?api=live (the feed), ?api=live&id=N (one item, for shared links)
and ?api=live-report. Checks: the LIVE tab and nav button follow the owner's switch; the Today preview shows 3 items
under the Fajr card and leaves the rest of Today alone; category chips, district and search filter the list; an item opens
with its source link; Save keeps it on this phone; Report sends the right body; Share builds a link with the language;
a shared link opens its item even with LIVE switched off; English, Tamil and Sinhala; 390 and 360 px; no page errors.
"""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v44.html')).read_bytes()
SHOTS = os.getenv('SHOTS_DIR')
ITEMS = [
  {"id": 11, "c": "alerts", "p": 1, "r": 2, "l": "en", "t": {"en": "Red warning: cyclonic storm in the southwest Bay of Bengal", "ta": "சிவப்பு எச்சரிக்கை: தென்மேற்கு வங்காள விரிகுடாவில் சூறாவளி", "si": "රතු අනතුරු ඇඟවීම: බෙංගාල බොක්කේ සුළි කුණාටුව"},
   "s": {"en": "The Disaster Management Centre issued a Red warning at 11:00. Follow official updates."}, "src": "Disaster Management Centre: weather warnings",
   "u": "https://www.dmc.gov.lk/images/dmcreports/Warning__1796884788.pdf", "at": "2026-12-10T05:30:00Z", "d": ["trincomalee", "batticaloa"]},
  {"id": 12, "c": "official", "l": "en", "t": {"en": "ACJU calls upon the public to make Du'a amid the floods", "ta": "வெள்ளம்: துஆ செய்யுமாறு ACJU அழைப்பு"},
   "s": {"en": "ACJU asks everyone to make Du'a for those affected.", "ta": "பாதிக்கப்பட்டவர்களுக்காக துஆ செய்யுமாறு ACJU கேட்டுக்கொள்கிறது."},
   "src": "All Ceylon Jamiyyathul Ulama (ACJU)", "u": "https://www.acju.lk/p-26689/", "at": "2026-12-08T09:50:54Z"},
  {"id": 13, "c": "jobs", "l": "en", "t": {"en": "Job vacancies in Japan (caregivers)"}, "src": "Sri Lanka Bureau of Foreign Employment", "u": "https://www.slbfe.lk/a/", "at": "2026-12-09T05:00:00Z", "dl": "2026-12-31T18:29:00Z"},
  {"id": 14, "c": "local", "l": "en", "t": {"en": "Jumu'ah time change at Town Masjid, Kandy"}, "s": {"en": "From this Friday, 12:30."}, "src": "Muslim Lanka", "at": "2026-12-10T12:00:00Z", "d": ["kandy"]},
  {"id": 15, "c": "halal", "l": "en", "t": {"en": "HAC halal list update: 1 added, 1 cancelled by HAC", "ta": "HAC ஹலால் பட்டியல் புதுப்பிப்பு: 1 சேர்க்கப்பட்டது", "si": "HAC හලාල් ලැයිස්තු යාවත්කාලීනය: 1 එක් කළා"}, "src": "HAC halal list changes (our copy of hac.lk)", "u": "https://www.hac.lk/en/certified-brands/consumer", "at": "2026-12-09T14:30:00Z"},
  {"id": 16, "c": "hajj", "l": "en", "t": {"en": "Instructions to Masjids regarding Pilgrims Registration for Hajj 2027"}, "src": "Department of Muslim Religious and Cultural Affairs", "u": "https://muslimaffairs.gov.lk/instructions-to-masjid-hajj-registration-2027/", "at": "2026-12-07T03:42:38Z"},
  {"id": 17, "c": "official", "t": {"en": "<img src=x onerror=alert(1)> Bad link item"}, "src": "X", "u": "javascript:alert(1)", "at": "2026-12-06T00:00:00Z"},
]
STATE = {"live": True, "reports": [], "feed_hits": 0}

class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json'):
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body if isinstance(body, bytes) else json.dumps(body).encode())
    def do_GET(self):
        p = self.path
        if p == '/' or p.startswith('/?live='): return self.reply(200, HTML, 'text/html; charset=utf-8')
        if p.startswith('/?api=settings'): return self.reply(200, {"settings": {"discover": {"enabled": True}, "maps": {"enabled": False, "tiles": ""}, "photos": {"enabled": False}, "fajr": {"enabled": True}, "live": {"enabled": STATE["live"]}}, "source": "database", "as_of": None})
        if p.startswith('/?api=live&id='):
            i = int(p.split('=')[-1]); it = next((x for x in ITEMS if x['id'] == i), None)
            return self.reply(200, {"format": 1, "item": it}) if it else self.reply(404, {"error": "Not found"})
        if p.startswith('/?api=live'): STATE["feed_hits"] += 1; return self.reply(200, {"format": 1, "as_of": "2026-12-11T00:00:00Z", "items": ITEMS})
        return self.reply(200, {})
    def do_POST(self):
        n = int(self.headers.get('content-length') or 0); body = json.loads(self.rfile.read(n) or b'{}')
        if self.path.startswith('/?api=live-report'): STATE["reports"].append(body); return self.reply(200, {"saved": True})
        return self.reply(200, {})
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'
passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:300]; passed += 1; print('PASS ' + name)
def shot(page, name):
    if SHOTS: page.screenshot(path=f'{SHOTS}/{name}.png')
def set_lang(page, lang):
    page.click('#languageButton'); page.wait_for_timeout(300); page.click('.lang-option[data-lang="%s"]' % lang); page.wait_for_timeout(400)
def titles(page, sel='#liveList .live-title'):
    return page.eval_on_selector_all(sel, 'els=>els.map(e=>e.textContent)')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True)
    ctx.add_init_script("window.__shared=[];navigator.share=async d=>{window.__shared.push(d)};")
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(1200)

    check('LIVE nav button shows when the owner switch is on', page.is_visible('#liveNav'))
    nav = page.eval_on_selector_all('.nav-button', 'els=>els.filter(e=>!e.hidden).map(e=>e.dataset.tab)')
    check('five tabs: Today, LIVE, Fajr, Nearby, Discover', nav == ['today', 'live', 'fajr', 'nearby', 'discover'], nav)
    check('home preview shows 3 items under the Fajr card', page.is_visible('#livePreview') and page.locator('#livePreviewList .live-card').count() == 3)
    order = page.evaluate("[...document.querySelectorAll('#todayTab > *')].map(e=>e.id||e.className).filter(Boolean)")
    check('preview sits after the Fajr card, the rest of Today is untouched', order.index('livePreview') == order.index('fajrCard') + 1 and order[-1] == 'livePreview', order)
    check('pinned Red warning is first, marked Important', page.inner_text('#livePreviewList .live-card >> nth=0').find('Important') >= 0 and 'Red warning' in page.inner_text('#livePreviewList .live-card >> nth=0'))
    shot(page, 'v44-1-today')

    page.click('#liveViewAll'); page.wait_for_timeout(400)
    check('View all opens the LIVE tab', page.locator('#liveTab.active').count() == 1)
    t = titles(page)
    check('LIVE tab lists every item, pinned first', len(t) == 7 and t[0].startswith('Red warning'), t)
    check('unsafe title shown as text, never as HTML', any('<img src=x' in x for x in t) and page.locator('#liveList img').count() == 0)
    shot(page, 'v44-2-live')
    page.click('.live-chip:has-text("Jobs")'); page.wait_for_timeout(200)
    check('Jobs chip filters', titles(page) == ['Job vacancies in Japan (caregivers)'])
    page.click('.live-chip:has-text("More")'); page.wait_for_timeout(200)
    check('More reveals Alerts, Hajj & Umrah, Events, Services, Saved', all(page.locator('.live-chip:has-text("%s")' % c).count() == 1 for c in ['Alerts', 'Hajj & Umrah', 'Events', 'Services', 'Saved']))
    page.click('.live-chip:has-text("Hajj & Umrah")'); page.wait_for_timeout(200)
    check('Hajj chip filters', titles(page) == ['Instructions to Masjids regarding Pilgrims Registration for Hajj 2027'])
    page.click('.live-chip:has-text("All")'); page.wait_for_timeout(200)
    page.select_option('.live-district', 'kandy'); page.wait_for_timeout(200)
    t = titles(page)
    check('district keeps national items and that district, drops other districts', 'Jumu\'ah time change at Town Masjid, Kandy' in t and not any(x.startswith('Red warning') for x in t) and len(t) == 6, t)
    check('district remembered on this phone', page.evaluate("JSON.parse(localStorage.getItem('ml.live.v1')).district") == 'kandy')
    page.select_option('.live-district', ''); page.wait_for_timeout(200)
    page.fill('.live-bar input', 'ACJU floods'); page.wait_for_timeout(200)
    check('search finds by words in title and source', titles(page) == ["ACJU calls upon the public to make Du'a amid the floods"])
    page.fill('.live-bar input', 'zzzz'); page.wait_for_timeout(200)
    check('no match message', 'No announcements match' in page.inner_text('#liveList'))
    page.fill('.live-bar input', ''); page.wait_for_timeout(200)

    page.click('#liveList .live-card >> nth=2'); page.wait_for_timeout(300)
    body = page.inner_text('#sheetBody')
    check('item opens with summary, facts, source and the "check the source" note', 'Job vacancies in Japan' in body and 'Closing date' in body and 'From Sri Lanka Bureau of Foreign Employment' in body and 'check the source' in body)
    check('original link is https and opens outside', page.get_attribute('.live-open', 'href') == 'https://www.slbfe.lk/a/' and page.get_attribute('.live-open', 'target') == '_blank')
    page.click('.live-actions .secondary-button'); page.wait_for_timeout(100)
    check('Save keeps the item on this phone', page.evaluate("JSON.parse(localStorage.getItem('ml.live.v1')).saved.map(x=>x.id)") == [13] and 'Saved' in page.inner_text('.live-actions .secondary-button'))
    page.click('.live-share'); page.wait_for_timeout(200)
    sh = page.evaluate('window.__shared')
    check('Share sends title, text and a link with the language', len(sh) == 1 and sh[0]['url'] == 'https://muslim-lanka-live.vercel.app/?live=13&lang=en' and 'Muslim Lanka LIVE' in sh[0]['text'] and 'Closing date' in sh[0]['text'], sh)
    page.click('.live-report-btn'); page.wait_for_timeout(200)
    page.click('#sheetBody button:has-text("Out of date")'); page.wait_for_timeout(500)
    rep = STATE['reports']
    check('Report sends id, reason and an anonymous device id', len(rep) == 1 and rep[0]['id'] == 13 and rep[0]['reason'] == 'outdated' and len(rep[0]['device']) >= 22 and set(rep[0]) == {'id', 'reason', 'device'}, rep)
    page.click('.live-chip:has-text("More")') if page.locator('.live-chip:has-text("Saved")').count() == 0 else None
    page.click('.live-chip:has-text("Saved")'); page.wait_for_timeout(200)
    check('Saved chip lists saved items', titles(page) == ['Job vacancies in Japan (caregivers)'])
    page.click('.live-chip:has-text("All")'); page.wait_for_timeout(200)

    for lang, chip, dist in [('ta', 'அனைத்தும்', 'முழு இலங்கை'), ('si', 'සියල්ල', 'මුළු ශ්‍රී ලංකාව')]:
        set_lang(page, lang); page.click('.nav-button[data-tab="live"]'); page.wait_for_timeout(300)
        t = titles(page)
        check(f'{lang}: chips and district list translated', page.locator('.live-chip.on').inner_text() == chip and dist in page.inner_text('.live-district'))
        check(f'{lang}: item in this language when it exists, otherwise English', (lang == 'ta' and 'வெள்ளம்: துஆ செய்யுமாறு ACJU அழைப்பு' in t) or (lang == 'si' and any(x.startswith('රතු') for x in t) and "ACJU calls upon the public to make Du'a amid the floods" in t), t)
        shot(page, f'v44-3-{lang}')
    set_lang(page, 'en')

    page.set_viewport_size({'width': 360, 'height': 740}); page.click('.nav-button[data-tab="live"]'); page.wait_for_timeout(300)
    w = page.evaluate("[document.documentElement.scrollWidth, Math.max(...[...document.querySelectorAll('#liveTab .live-bar, #liveTab .live-chips, #liveTab .live-card')].map(e=>e.getBoundingClientRect().right))]")
    check('360 px: page does not scroll sideways; search, chip row and cards fit (chips scroll inside their row)', w[0] <= 360 and w[1] <= 361, w)
    nb = page.eval_on_selector_all('.nav-button:not([hidden])', 'els=>els.map(e=>e.getBoundingClientRect().right)')
    check('360 px: five nav buttons fit', max(nb) <= 360, nb)

    # owner switch off: nav, tab and preview disappear
    STATE['live'] = False
    page.reload(); page.wait_for_timeout(1200); page.click('.nav-button[data-tab="today"]'); page.wait_for_timeout(200)
    check('switch off hides the nav button, the preview, and leaves the LIVE tab', not page.is_visible('#liveNav') and not page.is_visible('#livePreview') and page.locator('#todayTab.active').count() == 1)
    check('no page errors (main page)', not errors, errors)
    page.close()

    # shared link, LIVE switched off, first visit, in Tamil
    ctx2 = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True)
    p2 = ctx2.new_page(); e2 = []; p2.on('pageerror', lambda e: e2.append(str(e)))
    p2.goto(url + '?live=12&lang=ta'); p2.wait_for_timeout(1200)
    body = p2.inner_text('#sheetBody') if p2.is_visible('#sheetBody') else ''
    check('shared link opens its item even with LIVE off, in the language it was shared in', 'வெள்ளம்: துஆ செய்யுமாறு ACJU அழைப்பு' in body, body[:200])
    check('shared item invites the visitor to the app without forcing anything', p2.locator('.live-getapp').count() == 1)
    check('shared link removed from the address bar after opening', p2.evaluate('location.search') == '')
    shot(p2, 'v44-4-shared')
    p2.goto(url + '?live=999'); p2.wait_for_timeout(1000)
    check('unknown shared item: a calm message, no sheet', 'no longer available' in p2.inner_text('#toast'))
    check('no page errors (shared link)', not e2, e2)
    b.close()
print(f'v44 browser: {passed} checks passed, TOTAL PASSED {passed}')
