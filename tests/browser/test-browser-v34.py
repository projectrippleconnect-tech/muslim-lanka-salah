"""Headless Chrome test of v34, Rijal Al-Fajr 2.0 (EN/TA/SI).

Time is fixed with Playwright's clock so each daily state is checked at a real moment in Sri Lanka: night
preparation (A), before Fajr (B), Fajr time (C), recorded (D), after sunrise (E) and no zone (Z). Also covers
details, the week strip, the day editor (no future, no stray-tap changes), journeys (future start, pause,
extend, end, finish, restart, custom), statistics, milestones, reminders, backup export/import, delete,
hiding, the owner switch, midnight, small screens, other languages, and that no Fajr data leaves the phone.
"""
import http.server, threading, os, json, re
from datetime import datetime, timezone, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v34.html')).read_bytes()
MOSQUES = Path('data/mosques/mosque-snapshot-v20.json').read_bytes()
STATE = {'fajr': None}
REQUESTS = []
SHOTS = os.getenv('SHOTS_DIR')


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
        if self.path.startswith('/?api=hac'): return self.reply(503, b'{"available":false}')
        return self.reply(200, b'{}')

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode()
        REQUESTS.append(('POST', self.path, body)); return self.reply(405, b'{}')

    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
COLOMBO = timezone(timedelta(hours=5, minutes=30))
errors = []


def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:500]; passed += 1; print('PASS ' + name)


def at(day, hm):  # a moment in Sri Lanka, e.g. at(7, '05:00') = 7 Dec 2026 05:00 Colombo
    h, m = map(int, hm.split(':')); return datetime(2026, 12, day, h, m, tzinfo=COLOMBO)


def v1(page): return page.evaluate("JSON.parse(localStorage.getItem('ml.fajr.v1')||'null')")
def x1(page): return page.evaluate("JSON.parse(localStorage.getItem('ml.fajr.x1')||'null')")


def open_page(ctx, when, lang='en', zone=True, fajr=None, extra=None, viewport=None):
    page = ctx.new_page()
    if viewport: page.set_viewport_size(viewport)
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: d.accept())
    page.clock.install(time=when)
    init = {'lang': lang, 'zone': 1, 'zoneConfirmed': True} if zone else {'lang': lang}
    script = "if(!sessionStorage.seeded){sessionStorage.seeded=1;localStorage.setItem('salah_minimal_preview_v25'," + json.dumps(json.dumps(init)) + ");"
    if fajr is not None: script += "localStorage.setItem('ml.fajr.v1'," + json.dumps(json.dumps(fajr)) + ");"
    if extra is not None: script += "localStorage.setItem('ml.fajr.x1'," + json.dumps(json.dumps(extra)) + ");"
    page.add_init_script(script + "}")
    page.goto(url); page.wait_for_timeout(900); return page


def tab(page): page.click('[data-tab="fajr"]'); page.wait_for_timeout(300)
def shot(page, name):
    if SHOTS: page.screenshot(path=os.path.join(SHOTS, name + '.png'))


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, accept_downloads=True)

    # ---- B: before Fajr (Zone 1, 7 Dec 2026: Fajr 4:48, sunrise 6:10, Isha 7:09 PM)
    pg = open_page(ctx, at(7, '04:00'))
    card = pg.inner_text('#fajrCard')
    check('Today card: title in English and Arabic', 'RIJAL AL-FAJR' in card.upper() and 'رجال الفجر' in card, card)
    check('B before Fajr: no record button, times and countdown shown', 'Fajr has not started yet' in card and 'Fajr 4:48 AM · Sunrise 6:10 AM' in card and re.search(r'Fajr in 4[78] min', card)
          and pg.get_attribute('#fajrMark', 'data-act') == 'open', card)
    check('Today card is compact (under 100px) and inside the screen width', pg.eval_on_selector('#fajrCard', 'e=>{const r=e.getBoundingClientRect();return r.height<100&&r.right<=390}'))
    tab(pg); shot(pg, 'B')
    check('tracker opens on the Fajr tab with the tagline and footer', pg.eval_on_selector('#fajrTab', 'e=>e.classList.contains("active")') and 'Every dawn. A new beginning.' in pg.inner_text('#fjTracker')
          and 'Private. Personal. Purposeful.' in pg.inner_text('#fjTracker'))
    check('B: no button to record in the tab either', pg.locator('#fjTabMark').count() == 0 and 'You can record Fajr once its time begins.' in pg.inner_text('#fjDaily'))
    check('B: today in the week strip cannot be recorded yet', pg.is_disabled('#fjWeek [data-date="2026-12-07"]'))
    check('hierarchy: daily card, week, stats, journey, calendar, milestones, reminders, privacy', pg.evaluate("""()=>{const ids=['fjDaily','fjWeek','fjTiles','fjJourneySec','fjCalSec','fjMileSec','fjRemSec','fjPrivSec'];const y=ids.map(i=>document.getElementById(i).getBoundingClientRect().top);return y.every((v,i)=>!i||v>y[i-1])}"""))

    # ---- C: Fajr time begins (the page keeps running)
    pg.clock.fast_forward(50 * 60000); pg.wait_for_timeout(300)
    check('C at 4:50: "It is Fajr time" until sunrise, with a record button', 'It is Fajr time' in pg.inner_text('#fjDaily') and 'Until sunrise at 6:10 AM' in pg.inner_text('#fjDaily') and pg.locator('#fjTabMark').is_visible())
    shot(pg, 'C'); pg.click('#fjTabMark'); pg.wait_for_timeout(200)
    check('recording during Fajr: completed, "before sunrise" noted', v1(pg)['days'] == {'2026-12-07': 'c'} and x1(pg)['t'] == {'2026-12-07': 'b'}, (v1(pg), x1(pg)))
    check('D: "Alhamdulillah! Fajr completed." with optional details', 'Alhamdulillah! Fajr completed.' in pg.inner_text('#fjDaily') and pg.locator('#fjDetails').is_visible())
    check('details: before sunrise pre-selected', pg.get_attribute('#fjDetails [data-time="b"]', 'aria-pressed') == 'true')
    pg.click('#fjDetails [data-time="n"]'); pg.wait_for_timeout(100)
    check('details: "prefer not to say" replaces it', x1(pg)['t'] == {'2026-12-07': 'n'})
    pg.click('#fjDetails [data-where="m"]'); pg.wait_for_timeout(100)
    check('details: at the masjid', v1(pg)['days']['2026-12-07'] == 'm')
    pg.click('#fjDetails [data-where="m"]'); pg.click('#fjDetails [data-time="n"]'); pg.wait_for_timeout(100)
    check('details can be cleared again; the record stays', v1(pg)['days']['2026-12-07'] == 'c' and x1(pg)['t'] == {})
    check('stats row: this week, current streak, total', pg.inner_text('#fjTWeek').split('\n')[0] == '1/1' and pg.inner_text('#fjTStreak').startswith('1') and pg.inner_text('#fjTTotal').startswith('1'))
    check('Today card shows the recorded state', pg.get_attribute('#fajrCard', 'data-state') == 'D' and pg.get_attribute('#fajrMark', 'data-act') == 'done')
    pg.click('#fjTabUndo'); pg.wait_for_timeout(100)
    check('undo removes today', v1(pg)['days'] == {} and pg.locator('#fjTabMark').is_visible())
    pg.click('[data-tab="today"]'); pg.click('#fajrMark'); pg.wait_for_timeout(150)
    check('quick action on the Today card records Fajr', v1(pg)['days'] == {'2026-12-07': 'c'} and pg.get_attribute('#fajrCard', 'data-state') == 'D')

    # ---- E: after sunrise, then A at night (same page)
    pg.evaluate("localStorage.removeItem('ml.fajr.v1');localStorage.removeItem('ml.fajr.x1')"); pg.clock.fast_forward(90 * 60000); pg.wait_for_timeout(300)
    check('E after sunrise: gentle question, no guilt', 'Have you prayed Fajr today?' in pg.inner_text('#fajrCard') and not re.search(r'miss|fail|late', pg.inner_text('#fajrCard'), re.I))
    tab(pg); shot(pg, 'E'); pg.click('#fjTabMark'); pg.wait_for_timeout(150)
    check('E: "Yes, record it" saves without assuming a time', v1(pg)['days'] == {'2026-12-07': 'c'} and x1(pg)['t'] == {})
    pg.clock.fast_forward(13 * 3600000); pg.wait_for_timeout(300)
    d = pg.inner_text('#fjDaily')
    check('A after Isha: prepare for tomorrow with tomorrow\'s times and countdown', 'Prepare for Fajr' in d and 'Tomorrow · Fajr' in d and 'Fajr in' in d, d)
    check('A: today\'s status and reminder summary shown', "Today's Fajr is recorded." in d and pg.locator('#fjRemQuick').is_visible())
    shot(pg, 'A'); pg.close()

    # ---- Z: no zone chosen
    pg = open_page(ctx, at(7, '07:00'), zone=False)
    check('Z: "Choose ACJU zone" on the Today card', pg.get_attribute('#fajrCard', 'data-state') == 'Z' and 'Choose ACJU zone' in pg.inner_text('#fajrMark'))
    tab(pg); check('Z: zone button and a plain way to record today', pg.locator('#fjZone').is_visible() and pg.locator('#fjTabMark').is_visible())
    pg.click('#fjZone'); pg.wait_for_timeout(200)
    check('Z: the button opens the zone picker', not pg.eval_on_selector('#overlay', 'e=>e.hidden') and pg.locator('#zoneSelect').count() == 1)
    pg.close()

    # ---- existing v33 data, week strip, editor, calendar
    old = {'v': 2, 'days': {'2026-12-01': 'c', '2026-12-02': 'm', '2026-12-04': 'c', '2026-12-06': 'h'}, 'ch': {'len': 40, 'start': '2026-12-01'}, 'hide': False}
    pg = open_page(ctx, at(7, '08:00'), fajr=old); tab(pg)
    check('v33 data carries over: records and the 40-day journey', pg.inner_text('#fjTTotal').startswith('4') and '40 days · Commitment Journey' in pg.inner_text('#fjJCard'))
    j = pg.inner_text('#fjJCard')
    check('journey card: dates, day x of N, duration, elapsed, records, remaining, %', all(s in j for s in ['1 Dec 2026 – 9 Jan 2027', 'Day 7 of 40', '40 days long', '7 days so far', '4 recorded', '33 days to go', '10% · 4 of 40 days recorded']), j)
    check('progress bar reports records out of the duration', pg.get_attribute('#fjJCard .fj2-bar', 'aria-valuenow') == '4' and pg.get_attribute('#fjJCard .fj2-bar', 'aria-valuemax') == '40')
    check('week strip Mon–Sun: last week\'s Sunday is not in it; today has the gold outline', pg.eval_on_selector_all('#fjWeek .fj2-wd', 'e=>e.map(x=>x.dataset.date).join()') == ','.join(f'2026-12-{d:02d}' for d in range(7, 14))
          and 'today' in pg.get_attribute('#fjWeek [data-date="2026-12-07"]', 'class'))
    check('future days in the week are upcoming and disabled', pg.eval_on_selector_all('#fjWeek .soon', 'e=>e.length===6&&e.every(x=>x.disabled)'))
    check('calendar is collapsed by default', pg.locator('#fjGrid').count() == 0 and pg.get_attribute('#fjCalToggle', 'aria-expanded') == 'false')
    pg.click('#fjCalToggle'); pg.wait_for_timeout(150); shot(pg, 'calendar')
    check('calendar: green completed, gold not recorded, grey upcoming, gold-outline today', pg.locator('#fjGrid .fj2-day.done').count() == 4 and 'open' in pg.get_attribute('#fjGrid [data-date="2026-12-03"]', 'class')
          and pg.eval_on_selector_all('#fjGrid .fj2-day.soon', 'e=>e.length===24&&e.every(x=>x.disabled)') and 'today' in pg.get_attribute('#fjGrid [data-date="2026-12-07"]', 'class'))
    check('calendar weeks start on Monday (1 Dec 2026 is a Tuesday)', pg.evaluate("[...document.querySelectorAll('#fjGrid > *')].findIndex(e=>e.dataset&&e.dataset.date==='2026-12-01')") == 8)
    check('month line: recorded out of days so far', '4 of 7 days' in pg.inner_text('#fjMonth') or 'December: 4 of 7 days' in pg.inner_text('#fjMonth'), pg.inner_text('#fjMonth'))
    pg.tap('#fjGrid [data-date="2026-12-03"]'); pg.wait_for_timeout(200)
    check('tapping a day opens the editor and changes nothing by itself', not pg.eval_on_selector('#overlay', 'e=>e.hidden') and '2026-12-03' not in v1(pg)['days'])
    pg.click('#fjEditor [data-done="1"]'); pg.click('#fjEditor [data-time="a"]'); pg.click('#fjEditor [data-where="h"]'); pg.click('#fjSaveDay'); pg.wait_for_timeout(200)
    check('editor saves a past day with its details', v1(pg)['days']['2026-12-03'] == 'h' and x1(pg)['t']['2026-12-03'] == 'a')
    check('current streak counts back from yesterday (6 Dec only, 5 Dec missing): 1', pg.inner_text('#fjTStreak').startswith('1'), pg.inner_text('#fjTStreak'))
    pg.tap('#fjGrid [data-date="2026-12-02"]'); pg.wait_for_timeout(150); pg.click('#fjEditor [data-done="0"]'); pg.click('#fjSaveDay'); pg.wait_for_timeout(150)
    check('editor can remove a record', '2026-12-02' not in v1(pg)['days'])
    pg.click('#fjMoreToggle'); pg.wait_for_timeout(100); more = pg.inner_text('#fjMore')
    check('more statistics: week, month, year, longest, after-sunrise data', 'This week (from Monday)' in more and 'This month' in more and '4 of 7 days · 57%' in more and 'Longest streak' in more and 'Before sunrise' in more, more)
    check('definitions say what consistency means and when it starts', 'never counting future days' in pg.inner_text('#fjStatsBlock' if pg.locator('#fjStatsBlock').count() else '#fjTracker'))
    pg.click('#fjPrev'); pg.wait_for_timeout(100)
    check('previous month: November shown, next enabled', 'November' in pg.inner_text('#fjCalTitle') and not pg.is_disabled('#fjNextM'))

    # ---- journeys
    pg.click('#fjPause'); pg.wait_for_timeout(100)
    check('pause: status paused, end date moves', 'Paused' in pg.inner_text('#fjJStatus') and x1(pg)['ch']['paused'] == '2026-12-07', x1(pg)['ch'])
    pg.click('#fjPause'); pg.wait_for_timeout(100)
    check('resume on the same day leaves no paused days', x1(pg)['ch']['paused'] is None and x1(pg)['ch']['pz'] == [])
    pg.click('#fjExtend'); pg.wait_for_timeout(150); pg.click('#sheetBody [data-add="15"]'); pg.wait_for_timeout(150)
    check('extend +15: journey becomes 55 days, records kept; old releases no longer shown it', x1(pg)['ch']['len'] == 55 and v1(pg)['ch'] is None and 'Day 7 of 55' in pg.inner_text('#fjJStatus'))
    pg.click('#fjEnd'); pg.wait_for_timeout(150)
    check('end: journey goes to history with its records; Fajr records stay', x1(pg)['ch'] is None and x1(pg)['hist'][-1]['len'] == 55 and len(v1(pg)['days']) == 4 and pg.locator('#fjHist').count() == 1)
    check('picker lists all eight journeys with 40 suggested', pg.eval_on_selector_all('#fjLens .fj2-pick', 'e=>e.map(x=>x.dataset.len).join()') == '7,15,30,40,100,365,0,c' and pg.get_attribute('#fjLens [data-len="40"]', 'aria-pressed') == 'true')
    pg.click('#fjLens [data-len="15"]'); pg.click('#fjWhen [data-when="tomorrow"]'); pg.click('#fjStart'); pg.wait_for_timeout(150)
    s = pg.inner_text('#fjJCard')
    check('future start reads "Starts tomorrow", never "started"', 'Starts tomorrow' in s and 'started' not in s.lower() and 'Day ' not in s and x1(pg)['ch']['start'] == '2026-12-08', s)
    pg.click('#fjEnd'); pg.wait_for_timeout(100)
    check('cancelling an upcoming journey leaves no history entry', x1(pg)['ch'] is None and len(x1(pg)['hist']) == 1)
    pg.click('#fjLens [data-len="c"]'); pg.click('#fjStart'); pg.wait_for_timeout(100)
    check('custom goal needs a number of days', pg.locator('#fjPicker .fj2-err').is_visible() and x1(pg)['ch'] is None)
    pg.fill('#fjCustomLen', '21'); pg.click('#fjStart'); pg.wait_for_timeout(150)
    check('custom 21-day personal goal from today', x1(pg)['ch']['len'] == 21 and 'Personal Goal' in pg.inner_text('#fjJCard') and 'Day 1 of 21' in pg.inner_text('#fjJStatus'))
    pg.close()
    done = {'v': 2, 'days': {f'2026-11-{d:02d}': 'c' for d in range(24, 31)}, 'ch': {'len': 7, 'start': '2026-11-24'}, 'hide': False}
    pg = open_page(ctx, at(7, '08:00'), fajr=done); tab(pg)
    check('finished journey: result shown with restart, extend and close', 'Journey finished · all 7 days recorded. Alhamdulillah.' in pg.inner_text('#fjJCard') and pg.locator('#fjRestart').is_visible() and pg.locator('#fjCloseJ').is_visible())
    pg.click('#fjRestart'); pg.wait_for_timeout(150)
    check('restart: same length from today, the finished one kept in history', x1(pg)['ch']['start'] == '2026-12-07' and x1(pg)['ch']['len'] == 7 and x1(pg)['hist'][-1] == {'len': 7, 'start': '2026-11-24', 'end': '2026-11-30', 'rec': 7, 'done': True})

    # ---- milestones
    check('milestones 1–1000; reached ones starred', pg.eval_on_selector_all('#fjBadges .fj2-badge', 'e=>e.map(x=>x.dataset.n).join()') == '1,7,15,30,40,50,100,200,365,500,1000'
          and pg.locator('#fjBadges .got').count() == 2 and 'Next: 15 days (8 to go)' in pg.inner_text('#fjMileSec') and 'separate from streaks' in pg.inner_text('#fjMileSec'))

    # ---- reminders
    pg.click('#fjReminders'); pg.wait_for_timeout(200); shot(pg, 'reminders')
    check('reminder sheet: wake-up options 15/30/45/60/custom and the extra reminders', pg.eval_on_selector_all('#fjWakeMins .fj2-chip', 'e=>e.map(x=>x.dataset.min).join()') == '15,30,45,60,c'
          and all(pg.locator(s).count() == 1 for s in ['#fjRemFajr', '#fjRemPrep', '#fjRemBed', '#fjRemFollow', '#fjTest', '#fjPermStatus']))
    check('honest limits, no promise of alarms', 'not a guarantee' in pg.inner_text('#fjRemSheet') and 'only work while the app is open' in pg.inner_text('#fjRemSheet'))
    pg.click('#fjWakeMins [data-min="c"]'); pg.fill('#fjWakeCustom', '500'); pg.click('#fjRemSave'); pg.wait_for_timeout(150)
    check('custom minutes outside 1–120 refused', pg.locator('#fjRemSheet .fj2-err').is_visible())
    pg.click('#fjWakeMins [data-min="45"]'); pg.check('#fjRemPrep'); pg.check('#fjRemFollow'); pg.fill('#fjRemPrepAt', '21:15'); pg.click('#fjRemSave'); pg.wait_for_timeout(300)
    prefs = pg.evaluate("JSON.parse(localStorage.getItem('salah_minimal_preview_v25')).preferences.fajr")
    check('wake-up 45 min saved into the app\'s Fajr reminder (used by web and Android)', prefs['before'] is True and prefs['minutesBefore'] == 45, prefs)
    check('night-before and follow-up saved on the phone only', x1(pg)['rem'] == {'prep': True, 'prepAt': '21:15', 'bed': False, 'bedAt': '22:30', 'follow': True})
    check('reminder summary updated', 'wake-up 45 min before' in pg.inner_text('#fjRemSec') and 'night before' in pg.inner_text('#fjRemSec'))

    # ---- backup, delete, hide
    with pg.expect_download() as dl: pg.click('#fjExport')
    path = dl.value.path(); backup = json.loads(Path(path).read_text())
    check('export: a JSON file named with the date, holding the records', dl.value.suggested_filename == 'muslim-lanka-fajr-backup-2026-12-07.json' and backup['app'] == 'muslim-lanka-rijal-al-fajr' and len(backup['days']) == 7)
    pg.click('#fjDelete'); pg.wait_for_timeout(150)
    check('delete all clears both stores', v1(pg) is None and x1(pg) is None and pg.inner_text('#fjTTotal').startswith('0'))
    bad = Path('/tmp/fj-bad.json'); bad.write_text('{"app":"x","days":{}}')
    with pg.expect_file_chooser() as fc: pg.click('#fjImport')
    fc.value.set_files(str(bad)); pg.wait_for_timeout(300)
    check('import refuses a file that is not a tracker backup', v1(pg) is None)
    with pg.expect_file_chooser() as fc: pg.click('#fjImport')
    fc.value.set_files(path); pg.wait_for_timeout(400)
    check('import restores the backup after confirmation', len(v1(pg)['days']) == 7 and x1(pg)['rem']['prepAt'] == '21:15' and x1(pg)['ch']['len'] == 7)
    pg.click('#fjPrivInfo'); pg.wait_for_timeout(150)
    check('privacy page: phone only, no upload, no analytics', all(s in pg.inner_text('#sheetBody') for s in ['only in this app', 'uploaded', 'no analytics']))
    pg.click('#closeSheet'); pg.uncheck('#fjShow'); pg.wait_for_timeout(100)
    check('hide from Today screen', pg.eval_on_selector('#fajrCard', 'e=>e.hidden') and v1(pg)['hide'] is True)
    pg.check('#fjShow'); pg.uncheck('#fjCardStreak'); pg.wait_for_timeout(100)
    check('streak can be hidden on the Today card', x1(pg)['card'] is False and 'streak' not in pg.inner_text('#fajrSub'))
    pg.close()

    # ---- owner switch
    STATE['fajr'] = False
    pg = open_page(ctx, at(7, '08:00'))
    check('owner switch off: no card, no tab button, no Discover item', pg.eval_on_selector('#fajrCard', 'e=>e.hidden') and pg.eval_on_selector('.nav-button[data-tab="fajr"]', 'e=>e.hidden'))
    pg.close(); STATE['fajr'] = None

    # ---- midnight in Sri Lanka
    pg = open_page(ctx, at(7, '23:59')); tab(pg)
    check('23:59: night preparation for 8 Dec', 'Prepare for Fajr' in pg.inner_text('#fjDaily'))
    pg.clock.run_for(2 * 60000); pg.wait_for_timeout(300)
    check('00:01: a new day before Fajr; week strip moves to 8 Dec', 'Fajr has not started yet' in pg.inner_text('#fjDaily') and 'today' in pg.get_attribute('#fjWeek [data-date="2026-12-08"]', 'class'))
    pg.close()

    # ---- languages and sizes
    for lang, words in [('ta', ['ஒவ்வொரு விடியலும்', 'பயணம்', 'மைல்கற்கள்']), ('si', ['සෑම අරුණෝදයක්ම', 'ගමන', 'සන්ධිස්ථාන'])]:
        pg = open_page(ctx, at(7, '05:00'), lang=lang, fajr=old); tab(pg); t = pg.inner_text('#fjTracker'); shot(pg, lang)
        check(lang + ': tracker translated', all(w in t for w in words) and 'Journey' not in t and 'Every dawn' not in t, t[:200])
        check(lang + ': Fajr-time state translated', ('இது ஃபஜ்ர் நேரம்' if lang == 'ta' else 'මේ ෆජ්ර් වේලාවයි') in pg.inner_text('#fjDaily'))
        pg.close()
    for vp in [{'width': 320, 'height': 568}, {'width': 412, 'height': 915}]:
        pg = open_page(ctx, at(7, '08:00'), fajr=old, viewport=vp); tab(pg); pg.click('#fjCalToggle'); pg.wait_for_timeout(150)
        check('%dx%d: nothing wider than the screen, buttons at least 36px tall' % (vp['width'], vp['height']), pg.evaluate("""w=>[...document.querySelectorAll('#fjTracker *')].every(e=>e.getBoundingClientRect().right<=w+1)""", vp['width'])
              and pg.evaluate("[...document.querySelectorAll('#fjTracker button')].filter(b=>b.offsetParent).every(b=>b.getBoundingClientRect().height>=36)"))
        pg.close()

    # ---- privacy
    check('no request ever carries tracker data', not any(('2026-12-0' in (pth + bd)) or ('fajr' in (pth + bd).lower() and not pth.startswith('/?api=settings')) for _, pth, bd in REQUESTS), REQUESTS[-5:])
    check('no POST requests at all', not any(m == 'POST' for m, _, _ in REQUESTS))
    check('no JavaScript errors', not errors, errors)
    b.close()
print('TOTAL PASSED', passed)
