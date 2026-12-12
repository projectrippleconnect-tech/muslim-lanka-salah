"""Headless Chrome test of v52, the Islamic tools on the Today tab: Quran reader, Quranic duas, Zakat calculator,
Hajj & Umrah guide, AR Qibla and Ramadan mode. The Quran source is mocked here with placeholder text (never real verses):
the test checks that whatever the server sends is shown unchanged and safely, in the language chosen."""
import http.server, threading, os, json, re
from urllib.parse import urlparse, parse_qs
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v52.html')).read_bytes()
SETTINGS = json.dumps({"settings": {}, "source": "database", "as_of": None}).encode()
REQ = []; DOWN = {'on': False}
TR = {'en': 'Saheeh International', 'ta': 'Jan Trust Foundation', 'si': 'Naseem Ismail'}
def quran(q):
    lang = q.get('lang', ['en'])[0]; meta = {'source': 'AlQuran Cloud', 'translation': TR.get(lang, ''), 'lang': lang}
    if 'list' in q: return {**meta, 'surahs': [{'n': i, 'ar': 'سورة' + str(i), 'en': 'Surah' + str(i), 'meaning': 'Meaning' + str(i), 'ayahs': 3, 'type': 'Meccan' if i % 2 else 'Medinan'} for i in range(1, 115)]}
    if 'surah' in q:
        n = int(q['surah'][0]); return {**meta, 'n': n, 'ar': 'سورة' + str(n), 'en': 'Surah' + str(n), 'meaning': 'Meaning' + str(n), 'ayahs': [{'k': k, 'g': 1000 + k, 'ar': 'نص ' + str(k), 'tr': lang + '-text ' + str(k) + ' <img src=x onerror=alert(1)>'} for k in (1, 2, 3)]}
    if 'ayahs' in q:
        refs = q['ayahs'][0].split(','); return {**meta, 'ayahs': [{'ref': r, 'g': 7, 's': int(r.split(':')[0]), 'k': int(r.split(':')[1]), 'surah': 'S' + r.split(':')[0], 'ar': 'آية ' + r, 'tr': lang + ' verse ' + r} for r in refs]}
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        REQ.append(self.path); q = parse_qs(urlparse(self.path).query)
        if q.get('api') == ['quran']:
            if DOWN['on']: self.send_response(503); self.end_headers(); return
            body, ct = json.dumps(quran(q)).encode(), 'application/json'
        elif self.path == '/': body, ct = HTML, 'text/html; charset=utf-8'
        elif q.get('api') == ['settings']: body, ct = SETTINGS, 'application/json'
        else: body, ct = b'{}', 'application/json'
        self.send_response(200); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail); passed += 1; print('PASS ' + name)

def new_page(b, when=None, lang=None, store=None):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, geolocation={'latitude': 6.9271, 'longitude': 79.8612, 'accuracy': 10}, permissions=['geolocation', 'camera'])
    ctx.route('https://cdn.islamic.network/**', lambda r: (REQ.append(r.request.url), r.fulfill(status=200, content_type='audio/mpeg', body=b'')))
    init = ''
    if lang: init += "localStorage.setItem('salah_minimal_preview_v25',JSON.stringify({lang:%s}));" % json.dumps(lang)
    for k, v in (store or {}).items(): init += 'localStorage.setItem(%s,%s);' % (json.dumps(k), json.dumps(json.dumps(v)))
    if init: ctx.add_init_script(init)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: (errs.append('dialog'), d.dismiss()))
    if when: pg.clock.install(time=when)
    pg.goto(url, wait_until='load'); pg.wait_for_selector('#toolsGrid .tool'); return pg, errs, ctx
def sheet(pg): return pg.locator('#sheetBody')
def close(pg): pg.click('#closeSheet')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
    page, errors, ctx = new_page(b)
    tiles = page.locator('#toolsGrid .tool')
    check('six tools on the Today tab', tiles.count() == 6 and [tiles.nth(i).get_attribute('data-tool') for i in range(6)] == ['quran', 'duas', 'zakat', 'hajj', 'ar', 'ramadan'])
    check('tool titles in English', page.locator('#toolsTitle').inner_text() == 'Islamic tools' and 'Quran' in tiles.nth(0).inner_text())

    # Quran reader
    page.click('[data-tool="quran"]'); page.wait_for_selector('.qr-row')
    check('Quran: all 114 surahs listed', page.locator('.qr-row').count() == 114)
    page.fill('#qrFind', '36'); check('Quran: search by number', page.locator('.qr-row').count() == 1 and 'Surah36' in page.locator('.qr-row').inner_text())
    page.fill('#qrFind', 'meaning11'); check('Quran: search by meaning', page.locator('.qr-row').count() == 6, page.locator('.qr-row').count())
    page.fill('#qrFind', ''); page.click('.qr-row[data-s="2"]'); page.wait_for_selector('.qr-ayah')
    check('Quran: surah shows Arabic and English translation', page.locator('.qr-ayah').count() == 3 and page.locator('.qr-text-ar').first.inner_text() == 'نص 1' and page.locator('.qr-text-tr').first.inner_text().startswith('en-text 1'))
    check('Quran: Arabic marked right-to-left', page.locator('.qr-text-ar').first.get_attribute('dir') == 'rtl' and page.locator('.qr-text-ar').first.get_attribute('lang') == 'ar')
    check('Quran: source text is shown as text, never run as markup', '<img' in page.locator('.qr-text-tr').first.inner_text() and page.locator('.qr-text-tr img').count() == 0 and 'dialog' not in errors)
    check('Quran: source and translation named', 'Saheeh International' in page.locator('#qrSource').inner_text() and 'Tanzil' in page.locator('#qrSource').inner_text())
    page.select_option('#qrLang', 'si'); page.wait_for_function("document.querySelector('.qr-text-tr')&&document.querySelector('.qr-text-tr').textContent.startsWith('si-text')")
    check('Quran: switching translation to Sinhala asks the server for Sinhala', any('surah=2&lang=si' in r for r in REQ))
    page.locator('.qr-ayah').nth(1).locator('.qr-play').click(); page.wait_for_timeout(300)
    # The fake audio here is empty: v52 kept showing "playing"; from v54 the app says it could not load (both are fine here).
    check('Quran: play asks for that verse\'s recitation', any(r.endswith('/ar.alafasy/1002.mp3') for r in REQ) and (page.locator('.qr-ayah.playing').count() == 1 or 'could not be loaded' in page.locator('#qrStatus').inner_text()))
    page.locator('.qr-ayah').nth(2).locator('.qr-mark').click()
    close(page); page.click('[data-tool="quran"]'); page.wait_for_selector('#qrLast:not([hidden])')
    check('Quran: continue reading from the marked verse', '2:3' in page.locator('#qrLast').inner_text())
    DOWN['on'] = True; page.click('#qrLast'); page.wait_for_selector('.qr-ayah')
    check('Quran: a surah read before opens offline', page.locator('.qr-ayah').count() == 3)
    page.click('#qrBack'); page.wait_for_selector('.qr-row')
    page.fill('#qrFind', '5'); page.click('.qr-row[data-s="5"]'); page.wait_for_selector('#qrStatus .tl-link')
    check('Quran: unread surah offline shows a clear message and Try again', 'could not be loaded' in page.locator('#qrStatus').inner_text())
    DOWN['on'] = False; page.click('#qrStatus .tl-link'); page.wait_for_selector('.qr-ayah')
    check('Quran: Try again loads it', page.locator('.qr-ayah').count() == 3)
    close(page)

    # Duas
    page.click('[data-tool="duas"]'); page.wait_for_selector('.du-card')
    asked = [r for r in REQ if 'ayahs=' in r][-1]; refs = re.search(r'ayahs=([^&]+)', asked).group(1).split(',')
    check('Duas: one request for all dua verses', len(refs) == 50 and '2:201' in refs and '20:28' in refs, len(refs))
    check('Duas: 39 cards with Arabic, translation and reference', page.locator('.du-card').count() == 39 and 'S2 2:201' in page.locator('#sheetBody').inner_text())
    check('Duas: grouped verses shown together (Ta-Ha 25–28)', page.locator('.du-ref', has_text='20:25–28').count() == 1)
    page.click('.du-chip:has-text("Family & children")')
    check('Duas: filter by topic', page.locator('.du-card').count() == 6 and all('FAMILY' in page.locator('.du-cat').nth(i).inner_text().upper() for i in range(6)))
    close(page)

    # Zakat
    page.click('[data-tool="zakat"]'); page.wait_for_selector('#zkResult')
    check('Zakat: asks for a price before working out the nisab', 'price per gram' in page.locator('#zkResult').inner_text())
    page.fill('[data-z="goldP"]', '30000'); page.fill('[data-z="cash"]', '1000000')
    check('Zakat: below nisab (87.48 g gold at Rs 30,000 = Rs 2,624,400)', 'Rs 2,624,400' in page.locator('#zkResult').inner_text() and page.locator('#zkBelow').count() == 1)
    page.fill('[data-z="cash"]', '3000000'); check('Zakat: 2.5% due above the nisab', page.locator('#zkDue').inner_text() == 'Rs 75,000')
    page.fill('[data-z="cash"]', '2000000'); page.fill('[data-z="goldG"]', '100'); page.fill('[data-z="goldWorn"]', '60')
    check('Zakat: worn jewellery not counted by default (Shafi\'i)', 'Rs 3,200,000' in page.locator('#zkResult').inner_text())
    page.check('#zkWorn'); check('Zakat: Hanafi option counts it', 'Rs 5,000,000' in page.locator('#zkResult').inner_text() and page.locator('#zkDue').inner_text() == 'Rs 125,000')
    page.fill('[data-z="debts"]', '4000000'); check('Zakat: debts due now are taken off', page.locator('#zkBelow').count() == 1)
    page.check('input[name=zkb][value=silver]'); page.fill('[data-z="silverP"]', '400')
    check('Zakat: silver nisab (612.36 g x Rs 400 = Rs 244,944)', 'Rs 244,944' in page.locator('#zkResult').inner_text() and page.locator('#zkDue').inner_text() == 'Rs 25,000')
    close(page); page.click('[data-tool="zakat"]')
    check('Zakat: entries kept on the phone', page.locator('[data-z="debts"]').input_value() == '4000000')
    close(page)

    # Hajj & Umrah
    page.click('[data-tool="hajj"]'); page.wait_for_selector('.gd-step')
    check('Umrah: six steps with the Talbiyah', page.locator('.gd-step').count() == 6 and page.locator('.gd-talbiyah').count() == 1 and 'Labbayk' in page.locator('.gd-talbiyah').inner_text())
    page.wait_for_function("document.querySelectorAll('.gd-verse .qr-text-ar').length===3")
    check('Umrah: Quran verses for tawaf, the Station of Ibrahim and Safa come from the server', 'آية 2:201' in page.locator('#sheetBody').inner_text() and 'آية 2:158' in page.locator('#sheetBody').inner_text())
    page.click('[data-g="hajj"]'); page.wait_for_selector('.gd-step')
    check('Hajj: six days and steps, Arafah included', page.locator('.gd-step').count() == 6 and 'Arafah' in page.locator('#sheetBody').inner_text() and 'Tamattu' in page.locator('#sheetBody').inner_text())
    check('Guide: advises following the group scholar and ACJU', 'ACJU' in page.locator('#sheetBody').inner_text())
    close(page)

    # AR Qibla
    page.click('[data-tool="ar"]'); page.wait_for_selector('.arq')
    page.wait_for_timeout(600)
    check('AR: camera view opens full screen with distance and bearing', page.locator('.arq').is_visible() and 'km' in page.locator('#arqDeg').inner_text())
    check('AR: camera started', page.evaluate("!!document.querySelector('.arq video').srcObject"))
    def orient(a, beta=85): page.evaluate("([a,b])=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute',{alpha:a,beta:b,gamma:0,absolute:true}))", [a, beta]); page.wait_for_timeout(150)
    import math
    r = math.radians; la1, lo1, la2, lo2 = r(6.9271), r(79.8612), r(21.4225), r(39.8262)
    bearing = (math.degrees(math.atan2(math.sin(lo2 - lo1) * math.cos(la2), math.cos(la1) * math.sin(la2) - math.sin(la1) * math.cos(la2) * math.cos(lo2 - lo1))) + 360) % 360
    orient((360 - bearing) % 360)
    check('AR: facing the Qibla lights up, Kaaba in the middle', page.locator('.arq.aligned').count() == 1 and abs(float(page.locator('#arqMark').evaluate("e=>parseFloat(e.style.left)")) - 50) < 2, page.locator('#arqLabel').inner_text())
    orient((360 - (bearing - 20)) % 360)
    check('AR: 20 degrees off, the marker moves right and it says turn right', page.locator('.arq.aligned').count() == 0 and float(page.locator('#arqMark').evaluate("e=>parseFloat(e.style.left)")) > 75 and 'right' in page.locator('#arqLabel').inner_text().lower())
    orient((360 - (bearing + 90)) % 360)
    check('AR: Qibla behind you, an edge arrow points left', page.locator('#arqMark').is_hidden() and page.locator('#arqEdge.left').is_visible() and 'left' in page.locator('#arqLabel').inner_text().lower())
    page.click('#arqClose'); page.wait_for_timeout(200)
    check('AR: closing stops the camera', page.locator('.arq').count() == 0)
    page.evaluate("document.getElementById('stickyCompass').click()"); page.wait_for_selector('#arQibla')
    check('AR: also opens from the Qibla screen', page.locator('#arQibla').inner_text() == 'Camera view (AR)')
    page.click('#arQibla'); page.wait_for_selector('.arq'); page.click('#arqClose')
    check('Ramadan: card hidden in December (not Ramadan)', page.locator('#ramadanCard').is_hidden())
    check('no page errors', not errors, errors)
    ctx.close()

    # Ramadan 1448: ACJU Ramadan times start 8 Feb 2027.
    page, errors, ctx = new_page(b, when='2027-02-12T15:00:00+05:30')
    card = page.locator('#ramadanCard')
    check('Ramadan: card shows on a Ramadan afternoon', card.is_visible() and re.search(r'Ramadan · Day \d+', card.inner_text()), card.inner_text() if card.count() else '')
    check('Ramadan: suhoor and iftar times from the timetable, iftar countdown', 'Iftar in' in card.inner_text() and re.search(r'\d:\d\d [AP]M', card.inner_text()) and re.match(r'\d\d:\d\d:\d\d', page.locator('#rmdCount').inner_text()))
    page.click('#rmdOpen'); page.wait_for_selector('.rmd-table')
    rows = page.locator('.rmd-table tbody tr')
    check('Ramadan: 30-day suhoor and iftar timetable, today highlighted', rows.count() == 30 and page.locator('.rmd-table tr.today').count() == 1 and '—' not in rows.nth(0).inner_text(), rows.nth(0).inner_text())
    close(page); ctx.close()
    page, errors, ctx = new_page(b, when='2027-02-13T03:30:00+05:30')
    check('Ramadan: before Fajr it counts down to the end of suhoor', 'Suhoor ends in' in page.locator('#ramadanCard').inner_text())
    ctx.close()
    page, errors, ctx = new_page(b, when='2027-03-01T20:00:00+05:30')
    t = page.locator('#ramadanCard').inner_text()
    check('Ramadan: last ten nights, odd night noted after Maghrib', 'Last ten nights' in t, t)
    ctx.close()
    page, errors, ctx = new_page(b, store={'ml.ramadanCard': 'always'})
    check('Ramadan: "Always" shows how many days until Ramadan', 'Ramadan is expected in' in page.locator('#ramadanCard').inner_text() and 'ACJU' in page.locator('#ramadanCard').inner_text())
    ctx.close()

    # Tamil
    page, errors, ctx = new_page(b, lang='ta')
    check('Tamil: tool titles in Tamil', page.locator('#toolsTitle').inner_text() == 'இஸ்லாமிய கருவிகள்' and 'அல்குர்ஆன்' in page.locator('#toolsGrid').inner_text())
    page.click('[data-tool="duas"]'); page.wait_for_selector('.du-card')
    check('Tamil: duas ask for the Tamil translation', any('lang=ta' in r and 'ayahs=' in r for r in REQ) and 'ta verse' in page.locator('#sheetBody').inner_text())
    close(page); page.click('[data-tool="hajj"]'); page.wait_for_selector('.gd-step')
    check('Tamil: guide in Tamil', 'மீகாத்தில் இஹ்ராம்' in page.locator('#sheetBody').inner_text())
    check('no page errors (Tamil)', not errors, errors)
    ctx.close(); b.close()
print('%d passed' % passed)
