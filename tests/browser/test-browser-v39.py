"""Headless Chrome test of v39: the Rijal Al-Fajr tab sits next to Today and shows its full name.

Order Today, Rijal Al-Fajr, Nearby, Discover; label fits (EN/TA/SI) at 320/360/412; tapping it opens the tracker;
no JS errors. The owner switch hiding it is covered by test-browser-v34.py, run on this snapshot.
"""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v39.html')).read_bytes()
SRC = HTML.decode()


class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = HTML if self.path == '/' else b'{}'
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8' if self.path == '/' else 'application/json'); self.end_headers(); self.wfile.write(body)

    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0; errors = []
LABEL = {'en': 'Rijal Al-Fajr', 'ta': 'ரிஜாலுல் ஃபஜ்ர்', 'si': 'රිජාලුල් ෆජ්ර්'}


def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:400]; passed += 1; print('PASS ' + name)


def open_app(b, lang='en', w=390):
    ctx = b.new_context(viewport={'width': w, 'height': 760}, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script("localStorage.setItem('salah_minimal_preview_v25',JSON.stringify({lang:'%s',zone:7,zoneConfirmed:true}))" % lang)
    pg.goto(url); pg.wait_for_timeout(900); return ctx, pg


NAV = '''els=>els.filter(e=>!e.hidden).map(e=>{const s=e.querySelector('span'),r=s.getBoundingClientRect(),n=e.getBoundingClientRect();
 return {tab:e.dataset.tab,text:s.textContent.trim(),fits:s.scrollWidth<=s.clientWidth+1&&r.left>=n.left-1&&r.right<=n.right+1&&r.bottom<=n.bottom+1,lines:Math.round(r.height/parseFloat(getComputedStyle(s).lineHeight)||1)}})'''

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
    ctx, pg = open_app(b)
    nav = pg.eval_on_selector_all('.bottom-nav .nav-button', NAV)
    check('order: Today, Rijal Al-Fajr, Nearby, Discover', [x['tab'] for x in nav] == ['today', 'fajr', 'nearby', 'discover'], nav)
    check('English label reads "Rijal Al-Fajr"', nav[1]['text'] == 'Rijal Al-Fajr', nav)
    check('accessible name is Rijal Al-Fajr', pg.get_attribute('.nav-button[data-tab="fajr"]', 'aria-label') == 'Rijal Al-Fajr')
    pg.click('[data-tab="fajr"]'); pg.wait_for_timeout(300)
    check('tapping it opens the tracker tab', pg.eval_on_selector('#fajrTab', 'e=>e.classList.contains("active")') and pg.inner_text('#fajrTabBody').strip() != '')
    check('Fajr button is selected, Today is not', pg.eval_on_selector('.nav-button[data-tab="fajr"]', 'e=>e.classList.contains("selected")') and not pg.eval_on_selector('.nav-button[data-tab="today"]', 'e=>e.classList.contains("selected")'))
    pg.click('[data-tab="today"]'); pg.wait_for_timeout(200)
    check('back to Today works; Today card still there', pg.eval_on_selector('#todayTab', 'e=>e.classList.contains("active")') and pg.is_visible('#fajrCard'))
    ctx.close()
    for lang in ['en', 'ta', 'si']:
        for w in [320, 360, 412]:
            ctx, pg = open_app(b, lang, w)
            nav = pg.eval_on_selector_all('.bottom-nav .nav-button', NAV)
            check('%s %dpx: label "%s", every label inside its button, at most 2 lines' % (lang, w, LABEL[lang]),
                  nav[1]['text'] == LABEL[lang] and all(x['fits'] for x in nav) and nav[1]['lines'] <= 2, nav)
            ctx.close()
    check('no JavaScript errors', not errors, errors)
print('v39 browser: %d passed' % passed)
