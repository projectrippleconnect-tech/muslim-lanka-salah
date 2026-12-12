"""Headless Chrome test of v58: the My Day planner. Islamic routines, a prayer-linked task, a timed task, ticking off,
attachments (IndexedDB), the calendar with Hijri dates, reminders in the push schedule, the in-app alarm, backup and
restore, Tamil, and that nothing leaves the phone unless notifications are on."""
import http.server, threading, os, json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v59.html')).read_bytes()
LK = timezone(timedelta(hours=5, minutes=30))
REQ = []
class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json'):
        b = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        REQ.append(self.path)
        if self.path == '/' or self.path.startswith('/?plan='): return self.reply(200, HTML, 'text/html; charset=utf-8')
        if self.path.startswith('/?api=settings'): return self.reply(200, {"settings": {}, "source": "database", "as_of": None})
        return self.reply(200, {})
    def do_POST(self):
        REQ.append('POST ' + self.path); return self.reply(200, {})
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:600]; passed += 1; print('PASS ' + name)

PNG = bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, accept_downloads=True)
    ctx.add_init_script("if(!localStorage.getItem('salah_minimal_preview_v25'))localStorage.setItem('salah_minimal_preview_v25',JSON.stringify({lang:'en',zone:7,zoneConfirmed:true}));")
    page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_selector('#planBlock .pl-head')
    t = page.inner_text('#planBlock')
    check('My Day is on the Today tab with the Hijri date and an empty-state hint', 'My day' in t and 'AH' in t and 'Nothing planned' in t, t)
    check('My Day shows the prayers as anchors', all(x in t for x in ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']), t)

    # Islamic routines: one tap each, nothing on until added.
    page.click('#planBlock .pl-act >> text=Islamic routines'); page.wait_for_selector('.pl-rt')
    check('routines list: 8 routines, none added yet, with the "not rulings" note', page.locator('.pl-rt').count() == 8 and page.locator('.pl-rt .pl-act.on').count() == 0
          and 'not rulings' in page.inner_text('.pl-routines'))
    page.click('[data-routine="morning"]'); page.click('[data-routine="duha"]'); page.click('[data-routine="bid"]')
    check('added routines are marked and cannot be added twice', page.locator('.pl-rt .pl-act.on').count() == 3 and page.is_disabled('[data-routine="morning"]'))
    page.click('#closeSheet'); page.wait_for_timeout(200); t = page.inner_text('#planBlock')
    check('Morning adhkar appears 15 minutes after Fajr with its clock time', 'Morning adhkar' in t and '15 minutes after Fajr ·' in t, t)
    check('Duha appears with its time', 'Duha prayer' in t and 'Duha ·' in t, t)
    tasks = page.evaluate("JSON.parse(localStorage.getItem('ml.plan.v1')).tasks")
    bid = [x for x in tasks if x['routine'] == 'bid'][0]
    check('Ayyam al-Bid repeats on Hijri 13, 14, 15 with a reminder 45 min before Fajr', bid['repeat'] == {'type': 'hijri', 'days': [], 'hdays': [13, 14, 15]} and bid['when']['prayer'] == 'fajr' and bid['when']['offset'] == -45 and bid['remind'], bid)
    order = page.eval_on_selector_all('#planBlock .pl-day > *', 'es=>es.map(e=>e.textContent.slice(0,14))')
    fi = next(i for i, x in enumerate(order) if x.startswith('Fajr')); mi = next(i for i, x in enumerate(order) if x.startswith('Morning adhkar')); si = next(i for i, x in enumerate(order) if x.startswith('Sunrise'))
    check('the timeline puts Morning adhkar between Fajr and Sunrise', fi < mi < si, order)

    # A timed task with a checklist and an attachment.
    soon = (datetime.now(LK) + timedelta(hours=2)).strftime('%H:%M')
    page.click('#planBlock .pl-add'); page.wait_for_selector('#plTitleIn')
    page.fill('#plTitleIn', 'Pick up the children'); page.select_option('#plWhenSel', 'time'); page.fill('.pl-edit input[type=time]', soon)
    page.select_option('#plRepeatSel', 'weekly')
    page.click('.pl-checklist .tl-link'); page.fill('.pl-checklist .tl-input', 'Water bottle')
    page.set_input_files('#plFileIn', files=[{'name': 'timetable.png', 'mimeType': 'image/png', 'buffer': PNG}]); page.wait_for_selector('.pl-file')
    check('the attachment is listed in the editor', 'timetable.png' in page.inner_text('.pl-files'))
    page.click('#plSaveBtn'); page.wait_for_timeout(300); t = page.inner_text('#planBlock')
    check('the timed task shows with checklist count, attachment and repeat marks', 'Pick up the children' in t and '☑ 0/1' in t and '📎 1' in t and '↻' in t, t)
    t2 = [x for x in page.evaluate("JSON.parse(localStorage.getItem('ml.plan.v1')).tasks") if x['title'] == 'Pick up the children'][0]
    check('weekly repeat defaults to today\'s weekday when none is chosen', t2['repeat']['type'] == 'weekly' and len(t2['repeat']['days']) == 1, t2)
    n = page.evaluate("new Promise(r=>{const q=indexedDB.open('ml-plan');q.onsuccess=()=>{const g=q.result.transaction('files').objectStore('files').count();g.onsuccess=()=>r(g.result)}})")
    check('the attachment is stored on the phone (IndexedDB), not in the task list', n == 1 and 'buffer' not in json.dumps(t2), n)

    # Tick off.
    row = page.locator('#planBlock .pl-row', has_text='Pick up the children'); row.locator('.pl-check').check(); page.wait_for_timeout(200)
    check('ticking a task marks it done for today', page.locator('#planBlock .pl-row.done', has_text='Pick up the children').count() == 1)
    row = page.locator('#planBlock .pl-row', has_text='Pick up the children'); row.locator('.pl-check').uncheck(); page.wait_for_timeout(200)

    # Reminders in the push schedule (sent only when notifications are on).
    sched = page.evaluate("mlPlanner.schedule()")
    tk = [x for x in sched if x['kind'] == 'task']
    check('task reminders join the push schedule with title, time text and a link to the day', any(x['title'] == 'Pick up the children' and x['url'].startswith('/?plan=') and x['tag'].startswith('t:') for x in tk) and any(x['title'] == 'Morning adhkar' for x in tk), tk[:3])
    check('no planner data was sent anywhere (notifications are off)', not any('api=push' in r for r in REQ), REQ)

    # In-app alarm: a task due this minute.
    now_hm = datetime.now(LK).strftime('%H:%M')
    page.evaluate("""(a)=>mlPlanner.add({id:'alarmtest01',title:'Call mother',date:a[0],when:{type:'time',time:a[1]},remind:true,sound:'beep'})""", [datetime.now(LK).strftime('%Y-%m-%d'), now_hm])
    page.evaluate("mlPlanner.tick()"); page.wait_for_timeout(200)
    check('the in-app alarm opens with the task and Done', 'Call mother' in page.inner_text('#sheetTitle') and page.locator('.pl-alarm .primary-button').count() == 1)
    page.click('.pl-alarm .primary-button'); page.wait_for_timeout(200)
    check('Done from the alarm ticks the task', page.evaluate("(d)=>mlPlanner.get().tasks.find(t=>t.id==='alarmtest01').done[d]", datetime.now(LK).strftime('%Y-%m-%d')) is True)
    page.evaluate("mlPlanner.tick()"); page.wait_for_timeout(150)
    check('the alarm does not ring twice', page.is_hidden('#overlay'))

    # v59: an alarm never replaces a sheet the person is using (an unsaved task).
    page.click('#planBlock .pl-add'); page.wait_for_selector('#plTitleIn'); page.fill('#plTitleIn', 'Half-written task')
    page.evaluate("""(a)=>mlPlanner.add({id:'alarmtest02',title:'Buy dates',date:a[0],when:{type:'time',time:a[1]},remind:true,sound:'none'})""", [datetime.now(LK).strftime('%Y-%m-%d'), datetime.now(LK).strftime('%H:%M')])
    page.evaluate("mlPlanner.tick()"); page.wait_for_timeout(200)
    check('an alarm while editing shows a toast and keeps the unsaved task', page.input_value('#plTitleIn') == 'Half-written task' and 'Buy dates' in page.inner_text('#toast'), page.inner_text('#toast'))
    page.click('#closeSheet'); page.wait_for_timeout(150)
    page.evaluate("(d)=>{const t=mlPlanner.get().tasks.find(x=>x.id==='alarmtest02');t.done[d]=true}", datetime.now(LK).strftime('%Y-%m-%d'))

    # Calendar with Hijri dates and Islamic day marks.
    page.click('#planBlock .pl-act >> text=Calendar'); page.wait_for_selector('.pl-grid .pl-cell')
    cells = page.locator('.pl-grid .pl-cell')
    check('calendar: every day has its Hijri day number, today is outlined', cells.count() >= 28 and all(c for c in page.eval_on_selector_all('.pl-grid .pl-cell .pl-h', 'es=>es.map(e=>e.textContent)')) and page.locator('.pl-cell.today').count() == 1)
    check('calendar title shows the Hijri month(s)', 'AH' not in page.inner_text('.pl-cal-title') and len(page.inner_text('.pl-cal-title small')) > 4, page.inner_text('.pl-cal-title'))
    fri = page.locator('.pl-cell.fri').first; fri.click(); page.wait_for_timeout(150)
    check('tapping a Friday shows Jumuʻah for that day', 'Jumuʻah' in page.inner_text('.pl-cal .pl-head small'), page.inner_text('.pl-cal .pl-head small'))
    page.click('.pl-nav >> nth=1'); page.wait_for_timeout(150)
    check('next month moves the calendar', page.locator('.pl-cell.today').count() == 0)

    # Backup and restore.
    with page.expect_download() as dl: page.click('.pl-cal .pl-act >> text=Back up')
    path = dl.value.path(); data = json.loads(Path(path).read_text())
    check('backup: a JSON file with the tasks and no attachment data', data['app'] == 'muslim-lanka-planner' and len(data['tasks']) == 6 and all(t['files'] == [] for t in data['tasks']), len(data['tasks']))
    page.evaluate("localStorage.removeItem('ml.plan.v1');mlPlanner.reload()")
    page.set_input_files('#plRestoreIn', path); page.wait_for_timeout(300)
    check('restore brings the tasks back', page.evaluate("mlPlanner.get().tasks.length") == 6)
    page.click('#closeSheet')

    # A shared reminder link opens that day.
    pg2 = ctx.new_page(); pg2.goto(url + '?plan=' + datetime.now(LK).strftime('%Y-%m-%d')); pg2.wait_for_selector('.pl-grid', timeout=5000)
    check('a reminder link (?plan=date) opens that day in the calendar', pg2.locator('.pl-cell.sel').count() == 1); pg2.close()

    # Tamil.
    page.click('#languageButton'); page.wait_for_timeout(300)
    (page.select_option('#langSelect', 'ta'), page.click('#saveLang')) if page.locator('#langSelect').count() else page.click('.lang-option[data-lang="ta"]')
    page.wait_for_timeout(300)
    check('Tamil: My Day is translated', 'என் நாள்' in page.inner_text('#planBlock'))
    check('no page errors', not errors, errors)
print('v58 planner: %d checks passed' % passed)
