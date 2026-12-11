"""Headless Chrome test of v53: notifications while the app is closed (Web Push). The browser's push service is faked
(PushManager and the permission prompt), so the test checks what the app asks for and what it sends to the server:
the schedule of prayer reminders from the ACJU timetable, LIVE choices, deadline reminders, turning off, and the
messages for blocked, unsupported, iPhone and Android-app cases."""
import http.server, threading, os, json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v53.html')).read_bytes()
SW = Path('app/service-worker/prayer-sw-v23.js').read_bytes()
KEY = 'BEk9QlXj6V4vDAMhYVMbSq0nJOIpW0toggCRw_8d7UKgOJu4tWp29faYJ7QGh1ulBQvNeSLjSouvyEXzkz-DeAw'
def iso(d): return (datetime.now(timezone.utc) + d).strftime('%Y-%m-%dT%H:%M:%SZ')
ITEMS = [{"id": 41, "si": "slbfe", "c": "jobs", "l": "en", "t": {"en": "Vacancies for drivers"}, "src": "SLBFE", "of": 1, "at": iso(timedelta(days=-1)), "dl": (datetime.now(timezone(timedelta(hours=5, minutes=30))) + timedelta(days=9)).strftime('%Y-%m-%dT23:59:00+05:30')},
         {"id": 42, "si": "dmc", "c": "alerts", "l": "en", "t": {"en": "Weather notice"}, "src": "DMC", "of": 1, "at": iso(timedelta(hours=-2))}]
POSTS = []; STATE = {'enabled': True}
class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json'):
        b = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        p = self.path
        if p == '/': return self.reply(200, HTML, 'text/html; charset=utf-8')
        if p.startswith('/?asset=sw'): return self.reply(200, SW, 'application/javascript')
        if p.startswith('/?api=push'): return self.reply(200, {'enabled': STATE['enabled'], 'key': KEY})
        if p.startswith('/?api=settings'): return self.reply(200, {"settings": {"live": {"enabled": True}, "fajr": {"enabled": True}}, "source": "database", "as_of": None})
        if p.startswith('/?api=live'): return self.reply(200, {"format": 1, "as_of": iso(timedelta()), "items": ITEMS})
        return self.reply(200, {})
    def do_POST(self):
        n = int(self.headers.get('content-length') or 0); body = json.loads(self.rfile.read(n) or b'{}')
        if self.path.startswith('/?api=push'):
            POSTS.append(body)
            if not STATE['enabled'] and body.get('action') == 'subscribe': return self.reply(503, {'error': 'Push is off'})
            return self.reply(200, {'ok': True, 'queued': len(body.get('schedule', [])), 'test': 201 if body.get('test') else None})
        return self.reply(200, {})
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail); passed += 1; print('PASS ' + name)

FAKE = """(()=>{const keys={p256dh:'B'+'A'.repeat(86),auth:'Q'.repeat(22)};
 const mk=()=>({endpoint:'https://fcm.googleapis.com/fcm/send/test-1',toJSON(){return {endpoint:this.endpoint,expirationTime:null,keys}},unsubscribe:async()=>{localStorage.setItem('__unsub',String(Number(localStorage.getItem('__unsub')||0)+1));localStorage.removeItem('__sub');return true}});
 if(window.PushManager){PushManager.prototype.getSubscription=async function(){return localStorage.getItem('__sub')?mk():null};
  PushManager.prototype.subscribe=async function(o){window.__subKey=Array.from(new Uint8Array(o.applicationServerKey)).length;window.__userVisible=o.userVisibleOnly;localStorage.setItem('__sub','1');return mk()}}
 Object.defineProperty(Notification,'permission',{get(){return localStorage.getItem('__perm')||'default'},configurable:true});
 Notification.requestPermission=async()=>{const a=localStorage.getItem('__permAnswer')||'granted';localStorage.setItem('__perm',a);return a};})();"""

def page_for(b, lang='en', extra='', ua=None, store=None):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, user_agent=ua) if ua else b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    init = "if(!localStorage.getItem('salah_minimal_preview_v25'))localStorage.setItem('salah_minimal_preview_v25',JSON.stringify({lang:%s,zone:7,zoneConfirmed:true}));" % json.dumps(lang)
    for k, v in (store or {}).items(): init += "if(localStorage.getItem(%s)===null)localStorage.setItem(%s,%s);" % (json.dumps(k), json.dumps(k), json.dumps(v))
    ctx.add_init_script(init + extra + FAKE)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(url, wait_until='load'); pg.wait_for_selector('#settingsButton'); return pg, errs, ctx
def open_panel(pg): pg.click('#settingsButton'); pg.wait_for_selector('#pushPanel h3')
def last(action='subscribe'): return [p for p in POSTS if p.get('action') == action][-1]
def wait_posts(pg, n, t=8000):
    for _ in range(t // 100):
        if len(POSTS) >= n: return True
        pg.wait_for_timeout(100)
    return False

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    page, errors, ctx = page_for(b)
    open_panel(page)
    check('panel at the top of the reminders screen, off at first', page.locator('#pushPanel h3').inner_text() == 'Notifications when the app is closed' and page.locator('#pushToggle').inner_text() == 'Turn on notifications')
    n = len(POSTS); page.click('#pushToggle'); wait_posts(page, n + 1); page.wait_for_selector('#pushToggle:has-text("Turn off")')
    s = last()
    check('turning on asks the browser with the app key, visible notifications only', page.evaluate('window.__subKey') == 65 and page.evaluate('window.__userVisible') is True)
    check('server gets the subscription, language and a test request', s['subscription']['endpoint'].startswith('https://fcm.googleapis.com/') and s['subscription']['keys']['auth'] == 'Q' * 22 and s['lang'] == 'en' and s['test'] is True)
    sched = s['schedule']; now = datetime.now(timezone.utc)
    ats = [datetime.fromisoformat(x['at'].replace('Z', '+00:00')) for x in sched]
    check('schedule: prayer reminders for about two weeks, at most 150', 100 <= len(sched) <= 150 and all(x['kind'] == 'prayer' for x in sched) and min(ats) > now and max(ats) < now + timedelta(days=16), len(sched))
    check('schedule: before and on-time reminders worded for each prayer', any(x['title'].startswith('10 minutes until ') for x in sched) and any(x['title'].startswith('It’s time for ') for x in sched) and len({x['tag'] for x in sched}) == len(sched))
    check('schedule: in time order', ats == sorted(ats))
    check('status says it is on, test notification sent', 'Test sent' in page.locator('#pushStatus').inner_text())
    check('LIVE: important notices on by default', page.locator('#pushLive').is_checked() and s['live'] is True and s['topics'] == [])
    n = len(POSTS); page.click('.push-chip[data-topic="jobs"]'); wait_posts(page, n + 1)
    check('LIVE: choosing Jobs is sent to the server', last()['topics'] == ['jobs'] and page.locator('.push-chip[data-topic="jobs"][aria-pressed="true"]').count() == 1)
    n = len(POSTS); page.uncheck('#pushLive'); wait_posts(page, n + 1)
    check('LIVE: turning important notices off hides the topics', last()['live'] is False and page.locator('.push-chip').count() == 0)
    page.check('#pushLive'); page.wait_for_selector('.push-chip')
    n = len(POSTS); page.click('.push-test'); wait_posts(page, n + 1)
    check('test button asks for another test', last()['test'] is True)
    page.click('#closeSheet')

    # Deadline reminder from a LIVE notice.
    page.click('#liveNav')
    page.wait_for_selector('#liveList .live-card'); page.locator('#liveList .live-card', has_text='Vacancies for drivers').click(); page.wait_for_selector('.live-remind')
    check('LIVE notice with a closing date has Remind me', page.locator('.live-remind').inner_text() == '🔔 Remind me')
    n = len(POSTS); page.click('.live-remind'); wait_posts(page, n + 1)
    d = [x for x in last()['schedule'] if x['kind'] == 'deadline']
    check('Remind me: two days before at 09:00 and on the day at 08:00, opening the notice', [x['tag'] for x in d] == ['d:41:2', 'd:41:0'] and d[0]['title'] == 'Closes in 2 days' and d[0]['body'] == 'Vacancies for drivers' and d[0]['url'] == '/?live=41', d)
    local = [datetime.fromisoformat(x['at'].replace('Z', '+00:00')) + timedelta(hours=5, minutes=30) for x in d]
    check('Remind me times are Sri Lanka 09:00 and 08:00', local[0].strftime('%H:%M') == '09:00' and local[1].strftime('%H:%M') == '08:00')
    check('button shows the reminder is set', page.locator('.live-remind').inner_text() == '🔔 Reminder set')
    n = len(POSTS); page.click('.live-remind'); wait_posts(page, n + 1)
    check('pressing again removes it', not any(x['kind'] == 'deadline' for x in last()['schedule']) and page.locator('.live-remind').inner_text() == '🔔 Remind me')
    page.click('#closeSheet')
    no_remind = page.locator('#liveList .live-card', has_text='Weather notice'); no_remind.click(); page.wait_for_selector('.live-item')
    check('no Remind me on a notice without a date', page.locator('.live-remind').count() == 0)
    page.click('#closeSheet')

    # Language change: the app re-sends the schedule by itself, in Tamil.
    n = len(POSTS); page.click('#languageButton'); page.wait_for_timeout(300); page.click('.lang-option[data-lang="ta"]'); wait_posts(page, n + 1)
    s = last()
    check('language change re-sends the schedule in Tamil without asking', s['lang'] == 'ta' and any('நேரம்' in x['title'] for x in s['schedule']) and s.get('test') is False, s['schedule'][:1])
    n = len(POSTS); page.reload(wait_until='load'); page.wait_for_timeout(2500)
    check('opening the app again with nothing changed sends nothing', len(POSTS) == n)

    page.click('#settingsButton'); page.wait_for_selector('#pushToggle')
    n = len(POSTS); page.click('#pushToggle'); wait_posts(page, n + 1)
    check('turning off unsubscribes the browser and tells the server', last('unsubscribe')['subscription']['endpoint'].startswith('https://fcm.googleapis.com/') and page.evaluate("localStorage.getItem('__unsub')") == '1')
    page.wait_for_selector('#pushToggle:has-text("அறிவிப்புகளை இயக்கு")')
    check('panel back to off (in Tamil)', True)
    check('no page errors', not errors, errors)
    ctx.close()

    page, errors, ctx = page_for(b, store={'__permAnswer': 'denied'}); open_panel(page); page.click('#pushToggle'); page.wait_for_timeout(500)
    check('blocked notifications: explains how to allow them', 'blocked' in page.locator('#pushPanel').inner_text()); ctx.close()
    STATE['enabled'] = False
    page, errors, ctx = page_for(b); open_panel(page); page.click('#pushToggle'); page.wait_for_selector('#pushStatus:has-text("not available")')
    check('server push off: says it is not available and stays off', page.locator('#pushToggle').inner_text() == 'Turn on notifications'); ctx.close()
    STATE['enabled'] = True
    page, errors, ctx = page_for(b, extra='delete window.PushManager;', ua='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1')
    open_panel(page); check('iPhone in Safari: how to add to Home Screen first', 'Add to Home Screen' in page.locator('#pushPanel').inner_text()); ctx.close()
    page, errors, ctx = page_for(b, extra='window.Capacitor={isNativePlatform:()=>true};'); open_panel(page)
    check('Android app: says it uses its own alarms', 'own alarms' in page.locator('#pushPanel').inner_text()); ctx.close()
    b.close()
print('%d passed' % passed)
