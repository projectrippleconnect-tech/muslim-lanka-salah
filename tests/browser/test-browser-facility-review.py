"""Headless-Chrome test of the staff portal's Masjid facilities tab at phone size (390x844).

Serves the muslim-lanka-staff page with a mocked Supabase (sign-in, MFA, staff role, review RPCs) and checks:
the tab is shown only to an administrator who completed MFA, the queue renders Yes/No counts, each button sends
the right decision after confirmation, Cancel sends nothing, errors are shown, and there are no JavaScript errors.
Run: python3 tests/browser/test-browser-facility-review.py
"""
import http.server, threading, json, re, os
from pathlib import Path
from playwright.sync_api import sync_playwright

SRC = Path('supabase/functions/muslim-lanka-staff/index.ts').read_text()
HTML = json.loads(re.match(r'const documentSource=(".*?");\n', SRC, re.S).group(1))
state = {'role': 'administrator', 'queue': [
    {"osm_key": "way/9", "mosque_name": "Town Jumma Mosque", "facility": "ladies_prayer", "yes": 2, "no": 1,
     "first_report": "2026-12-10T18:30:51Z", "last_report": "2026-12-10T18:31:00Z", "published": None},
    {"osm_key": "node/5", "mosque_name": "Other Masjid", "facility": "vehicle_parking", "yes": 0, "no": 3,
     "first_report": "2026-12-10T10:00:00Z", "last_report": "2026-12-10T11:00:00Z", "published": True}],
    'reviews': [], 'fail': False}
UID = '11111111-1111-1111-1111-111111111111'

class Handler(http.server.BaseHTTPRequestHandler):
    def reply(self, obj, code=200, ct='application/json'):
        body = obj if isinstance(obj, bytes) else json.dumps(obj).encode()
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        if self.path == '/':
            port = self.server.server_address[1]
            html = HTML.replace('__CONFIG__', json.dumps({"base": f"http://127.0.0.1:{port}", "key": "anon"}))
            return self.reply(html.encode(), ct='text/html; charset=utf-8')
        if self.path.startswith('/auth/v1/user'):
            return self.reply({"id": UID, "factors": [{"id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "status": "verified", "factor_type": "totp"}]})
        if self.path.startswith('/rest/v1/staff_members'): return self.reply([{"role": state['role'], "active": True}])
        if self.path.startswith('/rest/v1/'): return self.reply([])
        self.reply({}, 404)
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
        if self.path.startswith('/auth/v1/token'): return self.reply({"access_token": "t1", "user": {"id": UID}})
        if self.path.endswith('/challenge'): return self.reply({"id": "c1"})
        if self.path.endswith('/verify'): return self.reply({"access_token": "t2"})
        if self.path == '/rest/v1/rpc/facility_review_queue':
            if self.headers.get('authorization') != 'Bearer t2': return self.reply({"message": "permission denied"}, 403)
            return self.reply(state['queue'])
        if self.path == '/rest/v1/rpc/facility_review':
            if state['fail']: return self.reply({"message": "Nothing pending for this masjid and facility"}, 404)
            state['reviews'].append(body)
            state['queue'] = [q for q in state['queue'] if not (q['osm_key'] == body['p_osm_key'] and q['facility'] == body['p_facility'])]
            return self.reply({"approved": 2, "rejected": 1})
        if self.path.startswith('/auth/v1/logout'): return self.reply({})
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

def sign_in(page):
    page.goto(URL); page.fill('#email', 'owner@example.com'); page.fill('#password', 'x'); page.click('#signform button')
    page.wait_for_selector('#mfa:not([hidden])'); page.fill('#code', '123456'); page.click('#codeform button')
    page.wait_for_selector('#main:not([hidden])')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox']); page = b.new_page(viewport={'width': 390, 'height': 844}); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    sign_in(page)
    page.wait_for_selector('#records .item')
    ok(page.is_visible('#facilitiesTab'), 'administrator sees the Masjid facilities tab')
    ok(page.inner_text('#tabtitle') == 'Masjid facility suggestions', 'administrator lands on the review queue')
    ok(page.is_hidden('#new'), 'no Add button on the queue')
    rows = page.locator('#records .item'); ok(rows.count() == 2, 'one line per masjid + facility')
    t = rows.nth(0).inner_text()
    ok('Town Jumma Mosque' in t and 'Ladies’ prayer area' in t and 'Yes 2' in t and 'No 1' in t and 'not set' in t, 'counts and status shown')
    ok('shown as Yes' in rows.nth(1).inner_text(), 'current published value shown')
    ok(rows.nth(0).locator('a').get_attribute('href') == 'https://www.openstreetmap.org/way/9', 'map link to the masjid')
    page.once('dialog', lambda d: d.dismiss()); rows.nth(0).locator('button', has_text='Publish Yes').click(); page.wait_for_timeout(300)
    ok(state['reviews'] == [], 'Cancel in the confirmation sends nothing')
    page.once('dialog', lambda d: d.accept()); rows.nth(0).locator('button', has_text='Publish Yes').click()
    page.wait_for_function("document.querySelectorAll('#records .item').length===1")
    ok(state['reviews'] == [{"p_osm_key": "way/9", "p_facility": "ladies_prayer", "p_decision": "yes"}], 'Publish Yes sends decision yes')
    ok('Publish Yes done' in page.inner_text('#status'), 'confirmation message shown')
    state['fail'] = True
    page.once('dialog', lambda d: d.accept()); page.locator('#records .item button', has_text='Reject').click(); page.wait_for_timeout(400)
    ok('Review failed' in page.inner_text('#status') and page.locator('#records .item button').first.is_enabled(), 'error shown, buttons usable again')
    state['fail'] = False
    page.once('dialog', lambda d: d.accept()); page.locator('#records .item button', has_text='Publish No').click()
    page.wait_for_selector('text=No suggestions waiting.')
    ok(state['reviews'][-1]['p_decision'] == 'no', 'Publish No sends decision no')
    ok(page.locator('#records .item').count() == 0, 'empty queue message')
    page.click('[data-tab="settings"]'); page.wait_for_timeout(200)
    ok(page.inner_text('#tabtitle') == 'App settings', 'other tabs still work')
    ok(page.locator('body').evaluate('e=>e.scrollWidth') <= 390, 'no sideways scrolling at 390 px')
    ok(not errors, 'no JavaScript errors: ' + '; '.join(errors))
    # A reviewer never sees the tab
    state['role'] = 'reviewer'; page2 = b.new_page(viewport={'width': 360, 'height': 800}); sign_in(page2); page2.wait_for_timeout(300)
    ok(page2.is_hidden('#facilitiesTab') and page2.inner_text('#tabtitle') == 'Listings', 'reviewer does not see the tab')
    b.close()
print('TOTAL PASSED', passed)
