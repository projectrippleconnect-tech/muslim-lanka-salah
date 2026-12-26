"""Headless Chrome test of the phone-only parts (mobile/src/native-extras.js) with a fake Capacitor and a fake camera that
shows a real EAN-13 barcode: server addresses, scanner, privacy policy, About, share menu, back button, reminders."""
import http.server, threading, os, json, shutil, subprocess, sys, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright

WWW = Path(__file__).resolve().parents[1] / 'www'
SHOTS = os.getenv('SHOTS')
CODE = '4796027481798'
FAKE = """try{if(!localStorage.getItem("salah_minimal_preview_v25"))localStorage.setItem("salah_minimal_preview_v25",JSON.stringify({zoneConfirmed:true,zone:1}))}catch(e){}
window.__c={sched:[],cancel:[],share:[],files:[],exit:0,back:null};window.__pending=[{id:710003},{id:55}];
window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{
 LocalNotifications:{checkPermissions:async()=>({display:'granted'}),requestPermissions:async()=>({display:'granted'}),getPending:async()=>({notifications:window.__pending}),
  cancel:async o=>{window.__c.cancel.push(...o.notifications.map(n=>n.id))},schedule:async o=>{window.__c.sched.push(...o.notifications.map(n=>({id:n.id,title:n.title,at:+n.schedule.at})))},checkExactNotificationSetting:async()=>({exact_alarm:'granted'})},
 Share:{share:async o=>{window.__c.share.push(o)}},Filesystem:{rmdir:async()=>{},writeFile:async o=>{window.__c.files.push(o);return {uri:'file:///cache/'+o.path}}},
 App:{addListener:(n,f)=>{if(n==='backButton')window.__c.back=f},exitApp:()=>{window.__c.exit++}}}};
delete Navigator.prototype.share;delete Navigator.prototype.canShare;"""

def ean_svg(code):
    L = '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split()
    G = [''.join('1' if c == '0' else '0' for c in x)[::-1] for x in L]; R = [''.join('1' if c == '0' else '0' for c in x) for x in L]
    P = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split()[int(code[0])]
    bits = '101' + ''.join((L if p == 'L' else G)[int(d)] for p, d in zip(P, code[1:7])) + '01010' + ''.join(R[int(d)] for d in code[7:]) + '101'
    return '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#fff"/>' + ''.join('<rect x="%d" y="120" width="4" height="220"/>' % (130 + i * 4) for i, b in enumerate(bits) if b == '1') + '</svg>'

calls = []
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split('?')[0]; f = WWW / (path.lstrip('/') or 'index.html')
        if '?api=' in self.path or not f.is_file(): calls.append('LOCAL ' + self.path); self.send_response(404); self.end_headers(); return
        self.send_response(200); self.send_header('Content-Type', {'.js': 'text/javascript', '.wasm': 'application/wasm'}.get(f.suffix, 'text/html; charset=utf-8')); self.end_headers(); self.wfile.write(f.read_bytes())
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:600]; passed += 1; print('PASS ' + name)
def api(r):
    q = r.request.url.split('?', 1)[-1]; calls.append(q); now = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()); body = {}
    if 'api=settings' in q: body = {'settings': {'discover': {'enabled': True}, 'live': {'enabled': True}}, 'source': 'database', 'as_of': None}
    elif 'api=hac' in q: body = {'format': 1, 'source': 'https://www.hac.lk', 'synced_at': now, 'checked_at': now, 'categories': {}, 'changes': [], 'brands': [{'s': 'kik-cola', 'n': 'Kik Cola', 'c': 'Ceylon Beverage Can', 'st': 'certified', 'cat': [], 'x': [], 'o': []}]}
    r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type'}, body=json.dumps(body))

with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
    exe = os.getenv('CHROMIUM_PATH') or None
    b = p.chromium.launch(executable_path=exe, args=['--no-sandbox']); g = b.new_page(viewport={'width': 640, 'height': 480}); g.set_content('<body style="margin:0">' + ean_svg(CODE)); g.screenshot(path=tmp + '/f.jpg', type='jpeg', quality=92); b.close()
    frame = Path(tmp + '/f.jpg').read_bytes(); Path(tmp + '/cam.mjpeg').write_bytes(frame * 10)
    b = p.chromium.launch(executable_path=exe, args=['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + tmp + '/cam.mjpeg'])
    ctx = b.new_context(viewport={'width': 412, 'height': 892}, device_scale_factor=2, is_mobile=True, has_touch=True, permissions=['camera'])
    ctx.route('https://**/*', api); ctx.add_init_script(FAKE)
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto('http://localhost:%d/' % srv.server_address[1], wait_until='load'); page.wait_for_timeout(1500)
    page.evaluate("document.documentElement.style.setProperty('--safe-area-inset-top','40px');document.documentElement.style.setProperty('--safe-area-inset-bottom','24px')")
    shot = lambda n: page.screenshot(path=SHOTS + '/' + n + '.png') if SHOTS else None
    shot('today')
    check('content starts below the status bar', page.evaluate("document.querySelector('.app-header').getBoundingClientRect().top") >= 40)
    check('tab buttons end above the gesture bar', page.evaluate("Math.max(...[...document.querySelectorAll('.nav-button')].map(b=>b.getBoundingClientRect().bottom))<=innerHeight-24"))
    c = page.evaluate('window.__c')
    check('refreshing prayer reminders keeps planner reminders', 55 in c['cancel'] and 710003 not in c['cancel'], c['cancel'])
    check('no prayer reminder uses a planner number', all(not 710000 <= n['id'] < 710200 for n in c['sched']) and len(c['sched']) > 50)
    page.evaluate("()=>{let b=document.getElementById('exactAlarmButton');b.hidden=false;document.getElementById('alertStatus').textContent='Reminders may arrive a few minutes late. Allow exact alarms so they come on time.'}")
    w = page.evaluate("[document.getElementById('alertStatus').getBoundingClientRect().width,document.getElementById('exactAlarmButton').getBoundingClientRect().width]"); page.evaluate("document.getElementById('alertStatus').scrollIntoView({block:'center'})"); shot('exact')
    check('late-reminder message has room to be read', w[0] > 180 and w[1] > 300, w)
    # Scanner
    page.click('.nav-button[data-tab=discover]'); page.wait_for_timeout(500); page.click('#dscScan')
    page.wait_for_function("document.getElementById('dscInput').value==='%s'" % CODE, timeout=20000)
    check('the camera scanner reads a real barcode with the bundled reader', True)
    page.wait_for_timeout(1200); check('the scanned product is looked up on the server', any('api=lookup' in x for x in calls), calls); shot('scan')
    # Privacy and About
    page.evaluate("document.getElementById('morePrivacy').scrollIntoView()"); page.click('#morePrivacy'); t = page.inner_text('#sheetBody')
    check('privacy policy opens in the app', all(x in t for x in ['Location', 'Camera', 'MapTiler', 'Children', '@']) and '{contact}' not in t); shot('privacy')
    page.evaluate('window.__c.back()'); check('back button closes the sheet', page.evaluate("document.getElementById('overlay').hidden"))
    page.click('#moreAbout'); t = page.inner_text('#sheetBody'); check('About says it is independent and links government sources', 'not a government app' in t and page.locator('#sheetBody a[href*=".gov.lk"]').count() >= 10); shot('about'); page.evaluate('window.__c.back()')
    # Friday reminder and reminder text
    page.click('#moreFriday'); check('Friday text matches the app', '9:00' in page.inner_text('#sheetBody')); page.check('#fridayToggle'); page.click('#saveFriday'); page.wait_for_timeout(800)
    check('Friday reminders are scheduled', sum(n['title'] == 'Surah Al-Kahf' for n in page.evaluate('window.__c.sched')) >= 1)
    page.click('#moreReminders'); check('reminder text describes the phone app', 'even when the app is closed' in page.inner_text('#sheetBody') and 'separately installed' not in page.inner_text('#sheetBody')); page.evaluate('window.__c.back()')
    # Share menu and backups
    page.evaluate("navigator.share({title:'a',text:'b',url:'https://x.lk'})"); page.evaluate("()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['{\"a\":1}']));a.download='backup 1.json';document.body.append(a);a.click();a.remove()}"); page.wait_for_timeout(500)
    c = page.evaluate('window.__c'); check('sharing and backup files use the phone share menu', len(c['share']) == 2 and c['files'][0]['path'] == 'share/backup 1.json' and c['share'][1]['files'][0].endswith('backup 1.json'), c['share'])
    # Tamil
    page.click('#languageButton'); page.click('[data-lang=ta]'); check('menu items follow the language', 'தனியுரிமைக்' in page.inner_text('#morePrivacy')); page.click('#languageButton'); page.click('[data-lang=en]')
    page.click('.nav-button[data-tab=live]'); page.wait_for_timeout(500); check('LIVE says the app is independent', 'not a government service' in page.inner_text('#liveTab') and 'Official information' not in page.inner_text('#liveTab')); shot('live')
    page.evaluate('window.__c.back()'); check('back goes to Today first', 'active' in page.get_attribute('#todayTab', 'class') and page.evaluate('window.__c.exit') == 0)
    page.evaluate('window.__c.back()'); check('then leaves the app', page.evaluate('window.__c.exit') == 1)
    bad = [x for x in calls if x.startswith('LOCAL') and 'api=' in x]; check('no server call stays inside the app', not bad, bad)
    check('no JavaScript errors', not errors, errors)
    b.close()
print('TOTAL PASSED %d' % passed)
