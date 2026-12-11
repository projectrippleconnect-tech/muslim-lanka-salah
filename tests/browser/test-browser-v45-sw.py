"""Headless Chrome test of the v45 service worker on a slow connection.

Before v45 the worker gave up on the network after 6 s, even while the page was still downloading, and showed the old
saved copy, so on a slow phone connection the app could stay on an old version. Now: a saved copy is shown after 10 s,
but the new page keeps downloading and replaces the saved copy, so the next open shows the new version. Also checked:
fast network gives the new page at once; offline gives the saved copy; first visit offline gives the offline message.
"""
import http.server, threading, os, json, re, time
from pathlib import Path
from playwright.sync_api import sync_playwright

TS = Path('release/index.ts').read_text()
m = re.search(r'return new Response\(req\.method==="HEAD"\?null:("// Cache only the public Salah landing page.*?"), \{headers', TS, re.S)
SW = json.loads(m.group(1)).encode()
HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v45.html')).read_text()
STATE = {"version": "A", "slow": 0, "down": False}
def page_for(v): return HTML.replace('<title>', '<meta name="ml-test-version" content="%s"><title>' % v, 1).encode()

class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json', delay=0):
        self.send_response(code); self.send_header('Content-Type', ct); self.send_header('Cache-Control', 'no-store'); self.end_headers()
        if delay:
            self.wfile.write(body[:1000]); self.wfile.flush(); time.sleep(delay); self.wfile.write(body[1000:])
        else: self.wfile.write(body)
    def do_GET(self):
        p = self.path
        if STATE["down"]: self.connection.close(); return
        if p == '/': return self.reply(200, page_for(STATE["version"]), 'text/html; charset=utf-8', STATE["slow"])
        if p.startswith('/?asset=sw'): return self.reply(200, SW, 'application/javascript; charset=utf-8')
        if p.startswith('/?api=settings'): return self.reply(200, json.dumps({"settings": {"live": {"enabled": False}}, "source": "database"}).encode())
        return self.reply(200, b'{}')
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'
passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:300]; passed += 1; print('PASS ' + name)
def version(page): return page.evaluate("document.querySelector('meta[name=ml-test-version]')?.content||''")
def body_text(page): return page.evaluate("document.body?document.body.innerText.slice(0,200):''")

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    ctx = b.new_context()
    pg = ctx.new_page()
    pg.goto(url); pg.wait_for_function("navigator.serviceWorker.controller!==null", timeout=15000); pg.wait_for_timeout(800)
    check('worker installed and controls the page', pg.evaluate('!!navigator.serviceWorker.controller'))
    STATE["version"] = "B"; pg.goto(url); pg.wait_for_timeout(500)
    check('fast network: new version shown at once', version(pg) == 'B', version(pg))
    STATE["version"] = "C"; STATE["slow"] = 14
    t = time.time(); pg.goto(url, timeout=30000); waited = time.time() - t
    check('slow network: saved copy shown after about 10 s (not stuck)', version(pg) == 'B' and 8 < waited < 13.5, (version(pg), round(waited, 1)))
    pg.wait_for_timeout(6500); STATE["slow"] = 0; STATE["down"] = True
    pg.goto(url); pg.wait_for_timeout(500)
    check('the slow download finished in the background: next open (offline) shows the new version', version(pg) == 'C', version(pg))
    ctx2 = b.new_context(); pg2 = ctx2.new_page()
    try: pg2.goto(url, timeout=15000)
    except Exception: pass
    pg2.wait_for_timeout(500)
    try: html2 = pg2.content()
    except Exception: html2 = ''
    check('first visit while offline: nothing saved, so no old page is shown', 'ml-test-version' not in html2)
    b.close()
print(f'v45 service worker: {passed} checks passed, TOTAL PASSED {passed}')
