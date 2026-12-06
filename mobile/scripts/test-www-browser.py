"""Headless Chrome check of the phone build (mobile/www/index.html) with a fake Capacitor that blocks exact alarms."""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
HTML = (ROOT / 'mobile' / 'www' / 'index.html').read_bytes()
FAKE = """try{if(!localStorage.getItem("salah_minimal_preview_v25"))localStorage.setItem("salah_minimal_preview_v25",JSON.stringify({zoneConfirmed:true,zone:1}))}catch(e){}
window.__ln={opened:0,checks:0};window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{LocalNotifications:{
 checkPermissions:async()=>({display:'granted'}),requestPermissions:async()=>({display:'granted'}),getPending:async()=>({notifications:[]}),
 cancel:async()=>{},schedule:async()=>{},checkExactNotificationSetting:async()=>{window.__ln.checks++;return {exact_alarm:'denied'}},
 changeExactNotificationSetting:async()=>{window.__ln.opened++;return {exact_alarm:'granted'}}}}};"""

class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.end_headers(); self.wfile.write(HTML)
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail); passed += 1; print('PASS ' + name)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    ctx.route('https://muslim-lanka-live.vercel.app/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({"settings": {}, "items": []})))
    ctx.add_init_script(FAKE)
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto('http://127.0.0.1:%d/' % srv.server_address[1], wait_until='load')
    page.wait_for_timeout(1500)
    page.wait_for_function("document.getElementById('exactAlarmButton')&&!document.getElementById('exactAlarmButton').hidden", timeout=10000)
    status = page.inner_text('#alertStatus')
    check('reminder status warns that reminders may be late', 'few minutes late' in status, status)
    check('the app checked the exact-alarm setting', page.evaluate('window.__ln.checks') >= 1)
    btn = page.locator('#exactAlarmButton')
    check('exact-alarm button is shown', btn.count() == 1 and btn.is_visible() and 'exact alarms' in btn.inner_text())
    btn.click(); page.wait_for_timeout(200)
    check('button opens the Android exact-alarm setting', page.evaluate('window.__ln.opened') == 1)
    check('no JavaScript errors', not errors, errors)
    b.close()
print('TOTAL PASSED %d' % passed)
