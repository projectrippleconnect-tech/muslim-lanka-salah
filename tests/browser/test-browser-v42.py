"""Headless Chrome test of v42: Ask a Scholar in Tamil and Sinhala.

Fake ?api=qa in the shapes of qa_topics_public() / qa_branch_public() / search, now with the Tamil topic name (6th element)
and Tamil question titles (4th element) that the weekly sync takes from islamqa.info/ta. In Tamil, a question IslamQA has
in Tamil shows its Tamil title and opens /ta/answers/N; the others, and every question in Sinhala, open islamqa.info's own
page through Google Translate. Nothing is framed.
"""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v42.html')).read_bytes()
MOSQUES = Path('data/mosques/mosque-snapshot-v20.json').read_bytes()
SW = Path('app/service-worker/prayer-sw-v22.js').read_bytes()
SHOTS = os.getenv('SHOTS_DIR')
TOPICS = {'format': 2, 'synced_at': '2026-12-07T07:00:00Z', 'categories': [
    [208, None, 'Innovations in Religion and Worship', 2, 2, 'பித்ஆ'],
    [70, None, 'Prayer', 1, 1, None]]}
BRANCH = {208: [[178136, 'Why do Muslims not celebrate the birthday of Jesus?', [208], 'ஏன் முஸ்லிம்கள் ஈஸா நபியின் பிறந்தநாளைக் கொண்டாடுவதில்லை.'],
                [10070, 'Ruling on celebrating birthdays', [208], None]],
          70: [[36889, 'Does Sleeping Break Wudu?', [70], None]]}

class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json'):
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        if self.path == '/': return self.reply(200, HTML, 'text/html; charset=utf-8')
        if self.path.startswith('/?api=settings'):
            return self.reply(200, json.dumps({"settings": {"discover": {"enabled": True}, "maps": {"enabled": False, "tiles": ""}, "photos": {"enabled": False}}, "source": "database", "as_of": None}).encode())
        if self.path.startswith('/?api=mosques'): return self.reply(200, MOSQUES)
        if self.path == '/?asset=sw': return self.reply(200, SW, 'application/javascript')
        if self.path.startswith('/?api=qa'):
            if '&cat=' in self.path:
                c = int(self.path.split('&cat=')[1]); return self.reply(200, json.dumps({'format': 2, 'category': c, 'questions': BRANCH.get(c, [])}).encode())
            if '&q=' in self.path: return self.reply(200, json.dumps({'format': 2, 'fuzzy': True, 'questions': [BRANCH[208][0]]}).encode())
            return self.reply(200, json.dumps(TOPICS).encode())
        return self.reply(200, b'{}')
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:400]; passed += 1; print('PASS ' + name)
def shot(page, name):
    if SHOTS: os.makedirs(SHOTS, exist_ok=True); page.screenshot(path=os.path.join(SHOTS, name + '.png'))
def set_lang(page, lang):
    page.click('#languageButton'); page.wait_for_timeout(300)
    (page.select_option('#langSelect', lang), page.click('#saveLang')) if page.locator('#langSelect').count() else page.click('.lang-option[data-lang="%s"]' % lang)
    page.wait_for_timeout(300)
def links(page): return page.eval_on_selector_all('#sheetBody .qa-q-link', 'els=>els.map(e=>[e.getAttribute("href"),e.querySelector("strong").textContent,e.target])')
MT = 'https://islamqa-info.translate.goog/en/answers/%d?_x_tr_sl=en&_x_tr_tl=%s&_x_tr_hl=%s&_x_tr_pto=wapp'

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(800)

    set_lang(page, 'ta')
    page.click('[data-tab="discover"]'); page.wait_for_timeout(400); page.click('#moreQa'); page.wait_for_timeout(700)
    tiles = page.eval_on_selector_all('#sheetBody .qa-tile span', 'els=>els.map(e=>e.textContent)')
    check('Tamil: topics show IslamQA\'s Tamil name, or our Tamil name', tiles == ['பித்ஆ', 'தொழுகை'], tiles)
    shot(page, 'v42-1-ta-topics')
    page.click('#sheetBody .qa-tile >> nth=0'); page.wait_for_timeout(600)
    l = links(page)
    check('Tamil: heading is the Tamil topic name', page.inner_text('#sheetBody .qa-head') == 'பித்ஆ')
    check('Tamil: a question IslamQA has in Tamil shows the Tamil title and opens /ta/answers', l[0] == ['https://islamqa.info/ta/answers/178136', BRANCH[208][0][3], '_blank'], l)
    check('Tamil: a question without Tamil opens translated by Google, in a new tab', l[1] == [MT % (10070, 'ta', 'ta'), 'Ruling on celebrating birthdays', '_blank'], l)
    body = page.inner_text('#sheetBody')
    check('Tamil: each row says how it opens; credit mentions Google translation', 'தமிழில் திறக்கும்' in body and 'Google மொழிபெயர்ப்புடன்' in body and '© Islam Q&A' in body, body[-300:])
    check('Tamil: IslamQA site button opens the Tamil section', page.locator('#sheetBody a[href="https://islamqa.info/ta"]').count() == 1)
    shot(page, 'v42-2-ta-questions')
    page.click('#sheetBody .qa-star >> nth=0'); page.wait_for_timeout(100)
    saved = page.evaluate("JSON.parse(localStorage.getItem('ml.qa.saved'))")
    check('Tamil: saving keeps the Tamil title too', saved and saved[0]['id'] == 178136 and saved[0]['ta'] == BRANCH[208][0][3], saved)
    check('no frames anywhere', page.locator('iframe').count() == 0)

    page.click('#closeSheet') if page.locator('#closeSheet').count() else page.keyboard.press('Escape'); page.wait_for_timeout(300)
    set_lang(page, 'si')
    page.click('[data-tab="discover"]'); page.wait_for_timeout(400); page.click('#moreQa'); page.wait_for_timeout(700)
    tiles = page.eval_on_selector_all('#sheetBody .qa-tile span', 'els=>els.map(e=>e.textContent)')
    check('Sinhala: topics in Sinhala', tiles == ['බිද්අත් (ආගමික නව නිපැයුම්)', 'සලාතය'], tiles)
    page.click('#sheetBody .qa-tile >> nth=1'); page.wait_for_timeout(600)
    l = links(page)
    check('Sinhala: answer opens islamqa.info translated into Sinhala by Google', l == [[MT % (36889, 'si', 'si'), 'Does Sleeping Break Wudu?', '_blank']], l)
    check('Sinhala: row says it opens in Sinhala', 'සිංහලෙන් විවෘත වේ' in page.inner_text('#sheetBody'))
    shot(page, 'v42-3-si-questions')

    page.click('#closeSheet') if page.locator('#closeSheet').count() else page.keyboard.press('Escape'); page.wait_for_timeout(300)
    set_lang(page, 'en')
    page.click('[data-tab="discover"]'); page.wait_for_timeout(400); page.click('#moreQa'); page.wait_for_timeout(700)
    page.click('#sheetBody .qa-tile >> nth=0'); page.wait_for_timeout(600)
    l = links(page)
    check('English unchanged: English titles, islamqa.info/en links', [x[:2] for x in l] == [['https://islamqa.info/en/answers/178136', BRANCH[208][0][1]], ['https://islamqa.info/en/answers/10070', 'Ruling on celebrating birthdays']], l)
    # Discover links are compact cards: Your space two per row, HAC links three per row, every card still opens
    page.click('#closeSheet') if page.locator('#closeSheet').count() else page.keyboard.press('Escape'); page.wait_for_timeout(300)
    page.click('[data-tab="discover"]'); page.wait_for_timeout(300)
    boxes = page.eval_on_selector_all('#discoverTab .more-list:not(.qa-entry) button', 'els=>els.map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width)]})')
    check('Your space: six cards, two per row', len(boxes) == 6 and boxes[0][1] == boxes[1][1] and boxes[0][0] < boxes[1][0] and boxes[2][1] > boxes[0][1], boxes)
    hac = page.eval_on_selector_all('.hac-card .nearby-actions a', 'els=>els.map(e=>Math.round(e.getBoundingClientRect().top))')
    check('HAC links: three cards in one row', len(hac) == 3 and len(set(hac)) == 1, hac)
    page.click('#moreReminders'); page.wait_for_timeout(400)
    check('a card still opens its sheet', page.locator('#overlay').is_visible())
    page.click('#closeSheet'); page.wait_for_timeout(300)
    check('no page errors', not errors, errors)
    b.close()
print(f'v42 browser: {passed} checks passed, TOTAL PASSED {passed}')
