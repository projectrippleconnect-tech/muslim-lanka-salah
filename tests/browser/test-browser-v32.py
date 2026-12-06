"""Headless Chrome test of v32: Rijal Al-Fajr as its own bottom tab, plus the compact Today screen, EN/TA/SI.

Based on the v31 test (same user paths), with the tracker in the Fajr tab instead of a sheet.

Covers marking, the optional where, undo, persistence, v30 data migration, the calendar (mark and unmark past
days, no future days), milestones, every challenge length, future starts, completion, hiding, deleting,
the owner switch, midnight in Sri Lanka, small screens, and that no Fajr data ever leaves the phone.
"""
import http.server, threading, os, json, re
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v32.html')).read_bytes()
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


def store(page):
    return page.evaluate("JSON.parse(localStorage.getItem('ml.fajr.v1')||'null')")


def seed(page, data):
    page.evaluate("d=>localStorage.setItem('ml.fajr.v1',JSON.stringify(d))", data); page.reload(); page.wait_for_timeout(700)


def tracker(page):
    page.click('[data-tab="fajr"]'); page.wait_for_timeout(300)


def close(page):
    page.click('[data-tab="today"]'); page.wait_for_timeout(200)


def rows_visible(page):
    return page.evaluate("""()=>{const nav=document.querySelector('.bottom-nav').getBoundingClientRect().top;const rows=[...document.querySelectorAll('#prayerList .prayer-row')];return rows.length===6&&rows.every(r=>{const b=r.getBoundingClientRect();return b.top>=0&&b.bottom<=nav+1})}""")


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    page.goto(url); page.wait_for_timeout(900)

    # ---- v32: four tabs, compact Today
    check('bottom bar: Today, Nearby, Discover, Fajr', page.eval_on_selector_all('.bottom-nav .nav-button', 'els=>els.map(e=>e.dataset.tab).join()') == 'today,nearby,discover,fajr')
    check('all six prayer times visible on opening (390×844)', rows_visible(page))
    check('compact next-prayer card (under 110px) without its own Qibla button', page.eval_on_selector('#todayTab .hero', 'e=>e.getBoundingClientRect().height') < 110 and not page.locator('#heroQibla').is_visible())
    check('countdown still shown on the card', page.locator('#countdown').is_visible() and page.inner_text('#countdown').strip() not in ('', '—'))
    check('timetable status line kept on the card', page.locator('#heroStatus').is_visible())

    # ---- Today card
    card = page.inner_text('#fajrCard')
    check('card shows the campaign title in English and Arabic', 'RIJAL AL-FAJR' in card.upper() and 'رجال الفجر' in card, card)
    check('first visit: one big button, no stats, no message', page.locator('#fajrMark').is_visible() and page.inner_text('#fajrStats') == '' and page.eval_on_selector('#fajrMsg', 'e=>e.hidden'))
    check('the main button is large (52px+)', page.eval_on_selector('#fajrMark', 'e=>e.getBoundingClientRect().height') >= 50)
    page.click('#fajrMark'); page.wait_for_timeout(150)
    check('marking shows "Alhamdulillah! Fajr completed."', 'Alhamdulillah! Fajr completed.' in page.inner_text('#fajrDone') and not page.locator('#fajrMark').is_visible())
    check('saved as completed with no detail', store(page)['days'] == {colombo(): 'c'}, store(page))
    page.click('#fajrAtMasjid'); page.wait_for_timeout(100)
    check('optional detail: at the masjid', store(page)['days'][colombo()] == 'm' and page.get_attribute('#fajrAtMasjid', 'aria-pressed') == 'true')
    page.click('#fajrElsewhere'); page.wait_for_timeout(100)
    check('detail can change to elsewhere', store(page)['days'][colombo()] == 'h' and page.get_attribute('#fajrAtMasjid', 'aria-pressed') == 'false')
    page.click('#fajrElsewhere'); page.wait_for_timeout(100)
    check('tapping the chosen detail again clears it (stays completed)', store(page)['days'][colombo()] == 'c')
    page.reload(); page.wait_for_timeout(700)
    check('survives a reload', page.locator('#fajrDone').is_visible())
    page.click('#fajrUndo'); page.wait_for_timeout(100)
    check('undo removes today only', store(page)['days'] == {} and page.locator('#fajrMark').is_visible())

    # ---- v30 data migrates
    seed(page, {'v': 1, 'days': {colombo(1): 'm', colombo(2): 'h', colombo(3): 'm'}, 'ch': {'len': 40, 'start': colombo(3)}})
    check('v30 data: streak, total and challenge carried over', page.inner_text('#fajrStats') == '3-day streak · 3 total' and '3 of 40 · 8%' in page.inner_text('#fajrCh'), page.inner_text('#fajrCard'))
    page.click('#fajrMark'); page.wait_for_timeout(100)
    s = store(page)
    check('first save after the update writes v:2 and keeps v30 entries', s['v'] == 2 and s['days'][colombo(2)] == 'h' and s['ch'] == {'len': 40, 'start': colombo(3)}, s)

    # ---- tracker page
    page.click('#fajrOpen'); page.wait_for_timeout(300)
    check('"Open tracker" opens the Fajr tab (not a sheet)', page.eval_on_selector('#fajrTab', 'e=>e.classList.contains("active")') and page.eval_on_selector('#overlay', 'e=>e.hidden'))
    check('Fajr tab button is selected', page.get_attribute('.nav-button[data-tab="fajr"]', 'aria-current') == 'page')
    t = page.inner_text('#fjTracker')
    check('tab shows today as done at the top', 'Alhamdulillah! Fajr completed.' in page.inner_text('#fjTabToday'))
    check('tracker: total, current and longest streak, still to go', '4\nTotal Fajr' in t and '4\nCurrent streak' in t and '4\nLongest streak' in t and '36\nStill to go' in t, t[:300])
    check('calendar: today highlighted, future days disabled', page.locator(f'#fjGrid .fjt-day.today[data-date="{colombo()}"]').count() == 1
          and page.eval_on_selector_all('#fjGrid .fjt-day.soon', 'els=>els.every(e=>e.disabled)'))
    check('calendar: completed days marked', page.locator('#fjGrid .fjt-day.done').count() == sum(1 for d in range(4) if colombo(d)[:7] == colombo()[:7]))
    check('next month disabled on the current month', page.is_disabled('#fjNext'))
    past = colombo(5)
    if past[:7] != colombo()[:7]: page.click('#fjPrev'); page.wait_for_timeout(150)
    page.click(f'#fjGrid .fjt-day[data-date="{past}"]'); page.wait_for_timeout(150)
    check('tap a past day to record it', store(page)['days'].get(past) == 'c' and page.locator(f'#fjGrid .fjt-day.done[data-date="{past}"]').count() == 1)
    page.click(f'#fjGrid .fjt-day[data-date="{past}"]'); page.wait_for_timeout(150)
    check('tap again to correct a mistake', past not in store(page)['days'])
    check('month progress line', re.search(r': \d+ of \d+ days', page.inner_text('#fjMonth')) is not None, page.inner_text('#fjMonth'))
    check('milestones: First Fajr reached, 7 not yet', page.locator('#fjBadges .fjt-badge.got[data-n="1"]').count() == 1 and page.locator('#fjBadges .fjt-badge.got[data-n="7"]').count() == 0
          and 'Next: 7 days (3 to go)' in page.inner_text('#fjTracker'))
    check('privacy note and delete option present', "never sent anywhere" in t and page.locator('#fjDelete').is_visible())
    if SHOTS: page.screenshot(path=f'{SHOTS}/tab-top.png'); page.eval_on_selector('#fajrTab', 'e=>e.scrollTop=e.scrollHeight'); page.screenshot(path=f'{SHOTS}/tab-bottom.png')
    page.click('#fjEnd'); page.wait_for_timeout(200)
    check('end challenge keeps history and offers the picker', store(page)['ch'] is None and len(store(page)['days']) == 4 and page.locator('#fjLens').is_visible())
    lens = page.eval_on_selector_all('#fjLens .fajr-chip', 'els=>els.map(e=>e.dataset.len)')
    check('challenge choices 7, 30, 40, 100, 365 and continuous; 40 suggested and preselected', lens == ['7', '30', '40', '100', '365', '0']
          and page.get_attribute('#fjLens [data-len="40"]', 'aria-pressed') == 'true' and 'Suggested' in page.inner_text('#fjLens [data-len="40"]'))
    page.click('#fjLens [data-len="100"]'); page.click('#fjWhen [data-when="tomorrow"]'); page.click('#fjStart'); page.wait_for_timeout(200)
    check('100-day challenge starting tomorrow', store(page)['ch'] == {'len': 100, 'start': colombo(-1)})
    close(page)
    check('card says when it starts', 'Challenge starts' in page.inner_text('#fajrCh'))
    tracker(page); page.click('#fjEnd'); page.wait_for_timeout(150)
    page.click('#fjLens [data-len="0"]'); page.click('#fjStart'); page.wait_for_timeout(150); close(page)
    check('continuous tracking from today', store(page)['ch'] == {'len': 0, 'start': colombo()} and 'Tracking since' in page.inner_text('#fajrCh'))
    tracker(page); page.click('#fjEnd'); page.wait_for_timeout(150)
    page.click('#fjWhen [data-when="pick"]'); page.fill('#fjStartDate', colombo(-10)); page.dispatch_event('#fjStartDate', 'change'); page.click('#fjLens [data-len="365"]'); page.click('#fjStart'); page.wait_for_timeout(150)
    check('chosen future date and 365 days', store(page)['ch'] == {'len': 365, 'start': colombo(-10)})
    close(page)

    # ---- completion and milestones
    seed(page, {'v': 2, 'days': {colombo(d): 'c' for d in [0, 1, 2, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16]}, 'ch': {'len': 7, 'start': colombo(8)}, 'hide': False})
    check('challenge complete despite missed days', 'challenge complete' in page.inner_text('#fajrCh') and page.locator('#fajrAgain').is_visible())
    tracker(page)
    check('milestones up to 15 reached', all(page.locator(f'#fjBadges .fjt-badge.got[data-n="{n}"]').count() == 1 for n in (1, 7, 15)) and page.locator('#fjBadges .fjt-badge.got[data-n="30"]').count() == 0)
    check('longest streak 9 (days 8–16 ago)', '9\nLongest streak' in page.inner_text('#fjTracker'))
    check('after completion the picker is offered again', page.locator('#fjLens').is_visible())
    if SHOTS: page.screenshot(path=f'{SHOTS}/tracker-complete.png')

    # ---- marking from the tab updates the Today card too
    seed(page, {'v': 2, 'days': {}, 'ch': None, 'hide': False}); tracker(page)
    page.click('#fjTabMark'); page.wait_for_timeout(150)
    check('mark from the tab', store(page)['days'] == {colombo(): 'c'} and 'Alhamdulillah' in page.inner_text('#fjTabToday'))
    page.click('#fjTabToday [data-where="m"]'); page.wait_for_timeout(100)
    check('optional where from the tab', store(page)['days'][colombo()] == 'm' and page.get_attribute('#fjTabToday [data-where="m"]', 'aria-pressed') == 'true')
    close(page)
    check('Today card agrees', page.locator('#fajrDone').is_visible() and page.get_attribute('#fajrAtMasjid', 'aria-pressed') == 'true')
    tracker(page); page.click('#fjTabUndo'); page.wait_for_timeout(100)
    check('undo from the tab', store(page)['days'] == {} and page.locator('#fjTabMark').is_visible())
    close(page)

    # ---- hide from Today, reach from Discover
    tracker(page); page.uncheck('#fjShow'); page.wait_for_timeout(100); close(page)
    check('hidden from Today', page.eval_on_selector('#fajrCard', 'e=>e.hidden') and store(page)['hide'] is True)
    page.click('[data-tab="discover"]'); page.wait_for_timeout(300); page.click('#moreFajr'); page.wait_for_timeout(250)
    check('Discover > Rijal Al-Fajr opens the Fajr tab', page.eval_on_selector('#fajrTab', 'e=>e.classList.contains("active")') and page.locator('#fjTracker').is_visible())
    page.check('#fjShow'); close(page)
    check('shown again', page.locator('#fajrCard').is_visible())

    # ---- delete
    tracker(page); page.click('#fjDelete'); page.wait_for_timeout(200)
    check('delete removes everything from the phone', store(page) is None and page.locator('#fjTabMark').is_visible())
    close(page)
    check('Today card is empty again', page.locator('#fajrMark').is_visible() and page.inner_text('#fajrStats') == '')

    # ---- broken storage
    page.evaluate("localStorage.setItem('ml.fajr.v1','{nope')"); page.reload(); page.wait_for_timeout(700)
    check('broken saved data: still works', page.locator('#fajrMark').is_visible())

    # ---- reminders reuse the existing settings
    tracker(page); page.click('#fjReminders'); page.wait_for_timeout(300)
    check('Fajr and wake-up reminders open the existing reminder settings', 'reminders' in page.inner_text('#sheetBody').lower() and page.locator('#reminderRows').count() == 1)
    page.click('#closeSheet'); page.wait_for_timeout(150); close(page)

    # ---- languages
    for lang, word, title in [('ta', 'ஃபஜ்ர் தொழுதேன் எனக் குறி', 'ரிஜாலுல் ஃபஜ்ர்'), ('si', 'ෆජ්ර් ඉටු කළා ලෙස සලකුණු කරන්න', 'රිජාලුල් ෆජ්ර්'), ('en', 'Mark Fajr as completed', 'Rijal Al-Fajr')]:
        page.click('#languageButton'); page.wait_for_timeout(250); page.select_option('#langSelect', lang); page.click('#saveLang'); page.wait_for_timeout(350)
        c = page.inner_text('#fajrCard')
        check(f'{lang}: card translated', word in c and title.upper() in c.upper() and 'رجال الفجر' in c, c)
        tracker(page)
        check(f'{lang}: Fajr tab without overflow, tab label translated', page.eval_on_selector('#fajrTab', 'e=>e.scrollWidth<=e.clientWidth+1') and page.inner_text('.nav-button[data-tab="fajr"]').strip() == {'ta': 'ஃபஜ்ர்', 'si': 'ෆජ්ර්', 'en': 'Fajr'}[lang])
        if SHOTS: page.screenshot(path=f'{SHOTS}/tracker-{lang}.png')
        close(page)

    # ---- owner switch
    STATE['fajr'] = False; page.reload(); page.wait_for_timeout(1200)
    page.click('[data-tab="discover"]'); page.wait_for_timeout(200)
    check('owner switch off: card, Discover entry and Fajr tab button hidden', page.eval_on_selector('#fajrCard', 'e=>e.hidden') and page.eval_on_selector('#moreFajr', 'e=>e.hidden') and page.eval_on_selector('.nav-button[data-tab="fajr"]', 'e=>e.hidden'))
    STATE['fajr'] = None; page.evaluate("localStorage.removeItem('ml.settings.v1')"); page.reload(); page.wait_for_timeout(1200)
    check('missing setting means on', page.locator('#fajrCard').is_visible())

    # ---- privacy
    check('no request ever carries tracker data', not any(('fajr' in (pth + bd).lower() and not pth.startswith('/?api=settings')) or colombo() in (pth + bd) for _, pth, bd in REQUESTS), REQUESTS[-5:])
    check('no POST requests at all', not any(m == 'POST' for m, _, _ in REQUESTS))
    check('no JavaScript errors', not errors, errors)

    # ---- midnight in Sri Lanka (the phone is set to UTC)
    mid = ctx.new_page(); mid.on('pageerror', lambda e: errors.append(str(e)))
    mid.clock.install(time=datetime(2026, 12, 6, 18, 28, 30, tzinfo=timezone.utc))  # 23:58:30 in Colombo
    mid.goto(url); mid.wait_for_timeout(800); mid.evaluate("localStorage.removeItem('ml.fajr.v1')"); mid.reload(); mid.wait_for_timeout(800)
    mid.click('#fajrMark'); mid.wait_for_timeout(100)
    check('before midnight: recorded on 6 Dec (Colombo)', list(store(mid)['days']) == ['2026-12-06'])
    mid.clock.run_for(120000); mid.wait_for_timeout(300)
    check('after midnight: a new day, button back, yesterday kept and streak continues', mid.locator('#fajrMark').is_visible() and mid.inner_text('#fajrStats') == '1 total')
    mid.click('#fajrMark'); mid.wait_for_timeout(100)
    check('second day recorded on 7 Dec, streak 2', sorted(store(mid)['days']) == ['2026-12-06', '2026-12-07'] and mid.inner_text('#fajrStats') == '2-day streak · 2 total')
    mid.close()

    # ---- small phone
    small = ctx.new_page(); small.set_viewport_size({'width': 320, 'height': 568}); small.on('pageerror', lambda e: errors.append(str(e))); small.on('dialog', lambda d: d.accept())
    small.goto(url); small.wait_for_timeout(900)
    check('small phone: card within the screen', small.eval_on_selector('#fajrCard', 'e=>e.getBoundingClientRect().right<=320'))
    small.click('[data-tab="fajr"]'); small.wait_for_timeout(300)
    check('small phone: calendar fits and days are tappable (34px+)', small.eval_on_selector('#fjGrid', 'e=>e.getBoundingClientRect().right<=320')
          and small.eval_on_selector('#fjGrid .fjt-day', 'e=>e.getBoundingClientRect().height>=34'))
    if SHOTS: small.screenshot(path=f'{SHOTS}/tab-small.png')

    # ---- all prayer times at a glance on common phone sizes
    for w, hh in [(360, 640), (375, 667), (390, 680), (390, 707), (412, 780), (430, 860)]:
        pg = ctx.new_page(); pg.set_viewport_size({'width': w, 'height': hh}); pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(url); pg.wait_for_timeout(700)
        check(f'{w}×{hh}: all six prayer times visible on opening', rows_visible(pg))
        check(f'{w}×{hh}: card shown only when there is room ({"shown" if hh > 690 else "hidden"})', pg.locator('#todayTab .hero').is_visible() == (hh > 690))
        pg.close()
    on = ctx.new_page(); on.goto(url); on.wait_for_timeout(1800)
    shown = on.eval_on_selector('#offlineIndicator', 'e=>!e.hidden')
    if shown: check('offline note floats instead of taking a line', on.eval_on_selector('#offlineIndicator', 'e=>getComputedStyle(e).position') == 'fixed')
    on.wait_for_timeout(4200)
    check('"saved for offline use" disappears after a few seconds when online', on.eval_on_selector('#offlineIndicator', 'e=>e.hidden'))
    on.close()
    rm = b.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='reduce').new_page(); rm.goto(url); rm.wait_for_timeout(600)
    check('reduced motion: no tab animation', rm.eval_on_selector('#todayTab', 'e=>getComputedStyle(e).animationName') == 'none')
    check('still no JavaScript errors', not errors, errors)
    b.close()
print('TOTAL PASSED', passed)
