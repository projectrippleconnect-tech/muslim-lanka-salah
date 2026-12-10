"""Headless-Chrome test of the staff portal's LIVE tab at phone size (390x844).

Serves the muslim-lanka-staff page with a mocked Supabase (sign-in, MFA, staff role, LIVE RPCs) and checks: the tab is
administrator-only; the review list shows all three languages, the private source text and the original link; Publish,
Reject, Pin and Withdraw send the right action with the item's version only after confirmation; the editor sends clean
fields (Sri Lanka times, districts, https link) and refuses bad ones; Merge sends both ids; New announcement can publish;
the Sources view saves health settings and warns before level A; the App settings tab has a LIVE switch; no JS errors.
"""
import http.server, threading, json, re, os
from pathlib import Path
from playwright.sync_api import sync_playwright

SRC = Path('supabase/functions/muslim-lanka-staff/index.ts').read_text()
HTML = json.loads(re.match(r'const documentSource=(".*?");\n', SRC, re.S).group(1))
UID = '11111111-1111-1111-1111-111111111111'
ITEM = {"id": 1, "source_id": "acju", "source_name": "All Ceylon Jamiyyathul Ulama (ACJU)", "source_key": "wp:26689", "source_url": "https://www.acju.lk/p-26689/",
        "lang": "en", "title_en": "ACJU calls for Du'a amid floods", "title_ta": None, "title_si": None, "summary_en": None, "summary_ta": None, "summary_si": None,
        "source_text": "The ACJU calls upon the public to make Du'a...", "category": "official", "districts": [], "published_at": "2026-12-08T09:50:54Z",
        "collected_at": "2026-12-08T10:00:00Z", "event_at": None, "deadline_at": None, "expires_at": None, "level": "B", "status": "review", "pinned": False,
        "priority": 0, "source_changed": False, "version": 3, "reports": 0}
TA = {**ITEM, "id": 2, "source_key": "wp:26679", "lang": "ta", "title_en": None, "title_ta": "வெள்ளம்: துஆ செய்யுமாறு அழைப்பு", "version": 1}
PUB = {**ITEM, "id": 3, "status": "published", "title_en": "Job vacancies in Japan", "source_name": "SLBFE", "pinned": False, "version": 5, "reports": 2}
state = {'role': 'administrator', 'calls': []}
SOURCES = [{"id": "acju", "name": "All Ceylon Jamiyyathul Ulama (ACJU)", "kind": "wp_json", "level": "B", "interval_minutes": 60, "enabled": True, "last_ok_at": "2026-12-11T00:00:00Z", "fail_count": 0, "waiting": 2},
           {"id": "mrca", "name": "Department of Muslim Religious and Cultural Affairs", "kind": "wp_json", "level": "B", "interval_minutes": 180, "enabled": True, "last_ok_at": None, "fail_count": 2, "last_error": "HTTP 503", "waiting": 0},
           {"id": "manual", "name": "Muslim Lanka", "kind": "manual", "level": "B", "interval_minutes": 10080, "enabled": True, "waiting": 0}]

class Handler(http.server.BaseHTTPRequestHandler):
    def reply(self, obj, code=200, ct='application/json'):
        body = obj if isinstance(obj, bytes) else json.dumps(obj).encode()
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        if self.path == '/':
            port = self.server.server_address[1]
            return self.reply(HTML.replace('__CONFIG__', json.dumps({"base": f"http://127.0.0.1:{port}", "key": "anon"})).encode(), ct='text/html; charset=utf-8')
        if self.path.startswith('/auth/v1/user'):
            return self.reply({"id": UID, "factors": [{"id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "status": "verified", "factor_type": "totp"}]})
        if self.path.startswith('/rest/v1/staff_members'): return self.reply([{"role": state['role'], "active": True}])
        if self.path.startswith('/rest/v1/app_settings'): return self.reply([{"key": "live", "value": {"enabled": False}, "version": 1, "updated_at": "x"}])
        if self.path.startswith('/rest/v1/'): return self.reply([])
        self.reply({}, 404)
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
        if self.path.startswith('/auth/v1/token'): return self.reply({"access_token": "t1", "user": {"id": UID}})
        if self.path.endswith('/challenge'): return self.reply({"id": "c1"})
        if self.path.endswith('/verify'): return self.reply({"access_token": "t2"})
        if self.path.startswith('/rest/v1/rpc/'):
            fn = self.path.split('/')[-1]; state['calls'].append((fn, body))
            if fn == 'facility_review_queue': return self.reply([])
            if fn == 'live_admin_list': return self.reply({'review': [ITEM, TA], 'published': [PUB], 'reported': [PUB], 'all': [ITEM, TA, PUB]}[body['p_view']])
            if fn == 'live_admin_sources': return self.reply(SOURCES)
            if fn in ('live_admin_save', 'live_admin_create', 'live_admin_merge', 'live_admin_source_set', 'settings_save'): return self.reply({"id": 1})
        self.reply({}, 404)
    def log_message(self, *a): pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_address[1]}/'
passed = 0
def ok(c, m):
    global passed
    if not c: raise SystemExit('FAIL ' + m)
    print('PASS', m); passed += 1
def calls(fn): return [b for f, b in state['calls'] if f == fn]
def sign_in(page):
    page.goto(URL); page.fill('#email', 'owner@example.com'); page.fill('#password', 'x'); page.click('#signform button')
    page.wait_for_selector('#mfa:not([hidden])'); page.fill('#code', '123456'); page.click('#codeform button')
    page.wait_for_selector('#main:not([hidden])'); page.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox']); page = b.new_page(viewport={'width': 390, 'height': 844}); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    sign_in(page)
    ok(page.is_visible('#liveTabBtn'), 'administrator sees the LIVE tab')
    page.click('#liveTabBtn'); page.wait_for_selector('#records .item')
    ok(page.inner_text('#tabtitle') == 'Muslim Lanka LIVE', 'LIVE tab title')
    ok(page.is_hidden('#new'), 'the general Add button is hidden on LIVE')
    rows = page.locator('#records .item'); ok(rows.count() == 2, 'waiting list shows both items')
    t = rows.nth(0).inner_text()
    ok('EN: ACJU calls for Du' in t and 'do not copy' in t and '#1' in t and 'All Ceylon Jamiyyathul Ulama (ACJU)' in t, 'row shows source, headline, private source text and number')
    ok(rows.nth(0).locator('a').get_attribute('href') == 'https://www.acju.lk/p-26689/', 'link to the original')
    ok('TA: வெள்ளம்' in rows.nth(1).inner_text(), 'Tamil item shown in Tamil')

    page.once('dialog', lambda d: d.dismiss()); rows.nth(0).locator('button', has_text='Publish').click(); page.wait_for_timeout(200)
    ok(not calls('live_admin_save'), 'cancelling the confirmation sends nothing')
    page.once('dialog', lambda d: d.accept()); rows.nth(0).locator('button', has_text='Publish').click(); page.wait_for_timeout(300)
    ok(calls('live_admin_save')[-1] == {"p_id": 1, "p_version": 3, "p_fields": None, "p_action": "publish"}, 'Publish sends the action with the item version')
    page.once('dialog', lambda d: d.accept()); page.locator('#records .item').nth(0).locator('button', has_text='Reject').click(); page.wait_for_timeout(300)
    ok(calls('live_admin_save')[-1]['p_action'] == 'reject', 'Reject')

    page.once('dialog', lambda d: d.accept('#1')); page.locator('#records .item').nth(1).locator('button', has_text='Merge into').click(); page.wait_for_timeout(300)
    ok(calls('live_admin_merge')[-1] == {"p_into": 1, "p_from": 2}, 'Merge sends both item numbers')

    page.locator('#records .item').nth(0).locator('button', has_text='Edit').click(); page.wait_for_timeout(200)
    page.fill('#records input[type=text] >> nth=1', 'வெள்ளம்: துஆ செய்யுமாறு ACJU அழைப்பு')
    page.fill('#records textarea >> nth=0', "ACJU asks everyone to make Du'a for those affected by the floods.")
    page.fill('#records input[type=text] >> nth=3', 'Kandy, nuwara eliya')
    page.fill('#records input[type=datetime-local] >> nth=1', '2026-12-31T23:59')
    page.select_option('#records select >> nth=1', '2')
    page.fill('#records input[type=url]', 'http://insecure.example')
    page.click('#records button:has-text("Save draft")'); page.wait_for_timeout(200)
    ok('https://' in page.inner_text('#status') and len(calls('live_admin_save')) == 2, 'non-https link refused before sending')
    page.fill('#records input[type=url]', 'https://www.acju.lk/p-26689/')
    page.fill('#records input[type=text] >> nth=3', 'Kandy, Atlantis')
    page.click('#records button:has-text("Save draft")'); page.wait_for_timeout(200)
    ok('Unknown district' in page.inner_text('#status') and len(calls('live_admin_save')) == 2, 'unknown district refused before sending')
    page.fill('#records input[type=text] >> nth=3', 'Kandy, nuwara eliya')
    page.once('dialog', lambda d: d.accept()); page.click('#records button:has-text("Save and publish")'); page.wait_for_timeout(300)
    f = calls('live_admin_save')[-1]
    ok(f['p_action'] == 'publish' and f['p_version'] == 3 and f['p_fields']['districts'] == ['kandy', 'nuwaraeliya'] and f['p_fields']['deadline_at'] == '2026-12-31T23:59:00+05:30'
       and f['p_fields']['priority'] == 2 and f['p_fields']['title_ta'].startswith('வெள்ளம்') and f['p_fields']['summary_en'].startswith('ACJU asks') and f['p_fields']['source_url'] == 'https://www.acju.lk/p-26689/', 'editor sends clean fields in Sri Lanka time')

    page.click('#records button:has-text("Published")'); page.wait_for_timeout(300)
    r = page.locator('#records .item').nth(0)
    ok('2 report(s)' in r.inner_text(), 'published view shows reports')
    page.once('dialog', lambda d: d.accept()); r.locator('button', has_text='Pin').click(); page.wait_for_timeout(300)
    ok(calls('live_admin_save')[-1] == {"p_id": 3, "p_version": 5, "p_fields": None, "p_action": "pin"}, 'Pin')
    page.once('dialog', lambda d: d.accept()); page.locator('#records .item').nth(0).locator('button', has_text='Withdraw').click(); page.wait_for_timeout(300)
    ok(calls('live_admin_save')[-1]['p_action'] == 'withdraw', 'Withdraw')
    page.once('dialog', lambda d: d.accept()); page.locator('#records .item').nth(0).locator('button', has_text='Mark checked').click(); page.wait_for_timeout(300)
    ok(calls('live_admin_save')[-1]['p_action'] == 'seen', 'Mark checked clears reports')

    page.click('#records button:has-text("+ New announcement")'); page.wait_for_timeout(200)
    page.click('#records button:has-text("Save and publish")'); page.wait_for_timeout(200)
    ok('headline' in page.inner_text('#status') and not calls('live_admin_create'), 'a headline is required')
    page.fill('#records input[type=text] >> nth=0', "Jumu'ah time change at Town Masjid")
    page.select_option('#records select >> nth=0', 'local')
    page.once('dialog', lambda d: d.accept()); page.click('#records button:has-text("Save and publish")'); page.wait_for_timeout(300)
    c = calls('live_admin_create')[-1]
    ok(c['p_publish'] is True and c['p_fields']['title_en'] == "Jumu'ah time change at Town Masjid" and c['p_fields']['category'] == 'local' and c['p_fields']['districts'] == [], 'New announcement can be published')

    page.click('#records button:has-text("Sources")'); page.wait_for_timeout(300)
    s = page.locator('#records .item')
    ok(s.count() == 3 and 'failed 2× (HTTP 503)' in s.nth(1).inner_text() and s.nth(2).locator('button').count() == 0, 'source health shown; the manual source has no controls')
    s.nth(0).locator('select').select_option('A'); page.once('dialog', lambda d: d.dismiss()); s.nth(0).locator('button', has_text='Save').click(); page.wait_for_timeout(200)
    ok(not calls('live_admin_source_set'), 'level A needs a confirmation')
    page.locator('#records .item').nth(1).locator('input[type=number]').fill('240'); page.locator('#records .item').nth(1).locator('button', has_text='Save').click(); page.wait_for_timeout(300)
    ok(calls('live_admin_source_set')[-1] == {"p_id": "mrca", "p_enabled": True, "p_level": "B", "p_interval": 240}, 'source settings saved')

    page.click('#settingsTab'); page.wait_for_timeout(300)
    ok('LIVE tab' in page.inner_text('#records') and 'Hidden' in page.inner_text('#records'), 'App settings lists the LIVE switch')
    page.click('#records button:has-text("Edit")'); page.check('#s-enabled'); page.fill('#reason', 'Turn LIVE on after checking stage'); page.click('#save'); page.wait_for_timeout(300)
    ok(calls('settings_save')[-1] == {"p_key": "live", "p_value": {"enabled": True}, "p_version": 1, "p_reason": "Turn LIVE on after checking stage"}, 'LIVE switch saved through settings_save')
    w = page.evaluate('document.documentElement.scrollWidth'); ok(w <= 390, 'fits a 390 px phone')
    ok(not errors, 'no JavaScript errors ' + str(errors))

    state['role'] = 'reviewer'; p2 = b.new_page(viewport={'width': 390, 'height': 844}); sign_in(p2)
    ok(p2.is_hidden('#liveTabBtn'), 'a reviewer does not see the LIVE tab')
    b.close()
print(f'staff LIVE: {passed} checks passed, TOTAL PASSED {passed}')
