"""Headless Chrome test of v38: tapping a language in the sheet applies it at once and closes the sheet.

No dropdown, no Save button; English / தமிழ் / සිංහල each in its own script; current one marked;
choice remembered after reload; works from the header button and from More; small phones; no errors.
"""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v38.html')).read_bytes()


class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = HTML if self.path == '/' else b'{}'
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8' if self.path == '/' else 'application/json'); self.end_headers(); self.wfile.write(body)

    def do_POST(self):
        self.send_response(405); self.end_headers()

    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0; errors = []
KEY = 'salah_minimal_preview_v25'


def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:400]; passed += 1; print('PASS ' + name)


def page(b, lang='en', vp=(390, 844)):
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script("if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('%s',JSON.stringify({lang:'%s',zone:7,zoneConfirmed:true}))}" % (KEY, lang))
    pg.goto(url); pg.wait_for_timeout(800); return pg


def saved_lang(pg):
    return json.loads(pg.evaluate("localStorage.getItem('%s')" % KEY) or '{}').get('lang')


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    pg = page(b, 'ta')
    check('header shows TA', pg.inner_text('#languageButton') == 'TA')
    pg.click('#languageButton'); pg.wait_for_timeout(200)
    check('sheet open with the trilingual title', pg.is_visible('#overlay') and pg.inner_text('#sheetTitle') == 'Language / மொழி / භාෂාව')
    check('no dropdown and no Save button', pg.locator('#sheetBody select').count() == 0 and pg.locator('#saveLang').count() == 0 and 'Save' not in pg.inner_text('#sheetBody'))
    names = pg.eval_on_selector_all('.lang-option b', 'e=>e.map(x=>x.textContent)')
    subs = pg.eval_on_selector_all('.lang-option small', 'e=>e.map(x=>x.textContent)')
    check('three options in their own scripts, with English name and code', names == ['English', 'தமிழ்', 'සිංහල'] and subs == ['EN', 'Tamil · TA', 'Sinhala · SI'], (names, subs))
    check('current language (Tamil) is marked', pg.eval_on_selector_all('.lang-option', "e=>e.map(x=>x.getAttribute('aria-checked'))") == ['false', 'true', 'false'])
    check('options are easy to tap (48px+ tall, full width)', pg.evaluate("""()=>[...document.querySelectorAll('.lang-option')].every(e=>{const r=e.getBoundingClientRect();return r.height>=48&&r.width>=300})"""))

    pg.tap('.lang-option[data-lang="si"]'); pg.wait_for_timeout(300)
    check('one tap on Sinhala: sheet closes, header SI, saved', pg.is_hidden('#overlay') and pg.inner_text('#languageButton') == 'SI' and saved_lang(pg) == 'si')
    check('page text switched to Sinhala', pg.evaluate("document.documentElement.lang") == 'si' or any('඀' <= ch <= '෿' for ch in pg.inner_text('main')))
    pg.reload(); pg.wait_for_timeout(800)
    check('Sinhala remembered after reload', pg.inner_text('#languageButton') == 'SI')

    pg.click('#languageButton'); pg.wait_for_timeout(200); pg.tap('.lang-option[data-lang="en"]'); pg.wait_for_timeout(300)
    check('one tap on English: header EN, English text', pg.inner_text('#languageButton') == 'EN' and saved_lang(pg) == 'en' and 'next prayer' in pg.inner_text('main').lower())
    pg.click('#languageButton'); pg.wait_for_timeout(200)
    check('marker follows the saved language', pg.eval_on_selector_all('.lang-option', "e=>e.map(x=>x.getAttribute('aria-checked'))") == ['true', 'false', 'false'])
    pg.tap('.lang-option[data-lang="en"]'); pg.wait_for_timeout(200)
    check('tapping the current language just closes the sheet', pg.is_hidden('#overlay') and pg.inner_text('#languageButton') == 'EN')
    pg.click('#languageButton'); pg.wait_for_timeout(200); pg.click('#closeSheet'); pg.wait_for_timeout(200)
    check('closing with X changes nothing', pg.is_hidden('#overlay') and saved_lang(pg) == 'en')

    pg.keyboard.press('Tab')
    pg.click('#languageButton'); pg.wait_for_timeout(200); pg.focus('.lang-option[data-lang="ta"]'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    check('keyboard: Enter on Tamil applies it', pg.inner_text('#languageButton') == 'TA' and pg.is_hidden('#overlay'))

    if pg.locator('#moreLanguage').count():
        pg.evaluate("document.getElementById('moreLanguage').click()"); pg.wait_for_timeout(200)
        check('the More > Language entry opens the same tap list', pg.locator('.lang-option').count() == 3 and pg.locator('#sheetBody select').count() == 0)
        pg.click('#closeSheet')

    small = page(b, 'si', (320, 568)); small.click('#languageButton'); small.wait_for_timeout(200)
    check('small phone (320x568): all three options visible without scrolling', small.evaluate("""()=>[...document.querySelectorAll('.lang-option')].every(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth})"""))
    small.tap('.lang-option[data-lang="ta"]'); small.wait_for_timeout(300)
    check('small phone: tap applies Tamil', small.inner_text('#languageButton') == 'TA')
    check('no page errors', not errors, errors)
    b.close()
print('TOTAL PASSED', passed)
