"""Headless Chrome test of Ask a Scholar (IslamQA index) in Discover, in EN/TA/SI.

The fake ?api=qa is made up (two top categories, one with sub-categories) in the shapes of qa_topics_public(),
qa_branch_public() and qa_search_public(). Every answer must open on islamqa.info; no answer text is shown.
"""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

VERSION = json.loads(Path('app/src/build.json').read_text())['version']
HTML = Path(os.getenv('APP_HTML', f'app/snapshots/live-v{VERSION}.html')).read_bytes()
MOSQUES = Path('data/mosques/mosque-snapshot-v20.json').read_bytes()
SHOTS = os.getenv('SHOTS_DIR')
CATS = [[3, None, 'Basic Tenets of Faith', 6], [4, 3, 'Belief', 4], [15, 4, 'Tawhid (Divine Unity)', 2], [55, None, 'Fiqh & its Principles', 2], [99, None, 'Empty topic', 0]]
QS = [[1001, 'Is it permissible to pray in shoes?', [55]], [1002, 'Combining prayers while travelling', [55]],
      [2001, 'Meaning of Tawhid', [15]], [2002, 'Types of Tawhid', [15, 3]], [2003, 'Belief in the angels', [4]], [2004, 'Belief in the Last Day', [4]], [2005, 'Faith increases and decreases', [3]], [2006, 'What is iman?', [3]]]
TOPICS = {'format': 2, 'synced_at': '2026-12-06T20:30:00Z', 'categories': [[c[0], c[1], c[2], len([q for q in QS if c[0] in q[2]]), None] for c in CATS]}
KIDS = {c[0]: [k[0] for k in CATS if k[1] == c[0]] for c in CATS}
def branch(cid):
    out = {cid}
    for k in KIDS.get(cid, []): out |= branch(k)
    return out
for c in TOPICS['categories']: c[4] = len([q for q in QS if set(q[2]) & branch(c[0])])  # branch count, each question once
def answer(path):
    from urllib.parse import urlparse, parse_qs
    q = parse_qs(urlparse(path).query)
    if 'cat' in q:
        c = int(q['cat'][0]); return {'format': 2, 'category': c, 'questions': sorted([x for x in QS if c in x[2]], key=lambda x: -x[0])}  # the server keeps the topic's own questions
    if 'q' in q:
        t = q['q'][0].strip().lower().lstrip('#')
        if t.isdigit(): return {'format': 2, 'number': int(t), 'questions': [[x[0], x[1], []] for x in QS if x[0] == int(t)]}
        words = [w for w in t.split() if len(w) > 1]
        return {'format': 2, 'questions': [[x[0], x[1], []] for x in sorted(QS, key=lambda x: -x[0]) if words and all(w in x[1].lower() for w in words)]}
    return TOPICS
STATE = {'qa': 200}; REQUESTS = []

class H(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body, ct='application/json'):
        self.send_response(code); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        REQUESTS.append(self.path)
        if self.path == '/': return self.reply(200, HTML, 'text/html; charset=utf-8')
        if self.path.startswith('/?api=settings'):
            return self.reply(200, json.dumps({"settings": {"discover": {"enabled": True}, "maps": {"enabled": False, "tiles": ""}, "photos": {"enabled": False}}, "source": "database", "as_of": None}).encode())
        if self.path.startswith('/?api=mosques'): return self.reply(200, MOSQUES)
        if self.path.startswith('/?api=qa'): return self.reply(200, json.dumps(answer(self.path)).encode()) if STATE['qa'] == 200 else self.reply(503, b'{"available":false}')
        if self.path.startswith('/?api=hac'): return self.reply(503, b'{"available":false}')
        return self.reply(200, b'{}')
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail)[:400]; passed += 1; print('PASS ' + name)
def shot(page, name):
    if SHOTS: os.makedirs(SHOTS, exist_ok=True); page.screenshot(path=os.path.join(SHOTS, name + '.png'))

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url); page.wait_for_timeout(800)
    page.click('[data-tab="discover"]'); page.wait_for_timeout(600)
    check('Discover has the Ask a Scholar entry', page.locator('#moreQa').count() == 1 and 'Ask a Scholar' in page.inner_text('#moreQa'))
    check('index not fetched before it is opened', not any(r.startswith('/?api=qa') for r in REQUESTS))
    page.click('#moreQa'); page.wait_for_timeout(600)
    check('opening loads the topics only', [r for r in REQUESTS if r.startswith('/?api=qa')] == ['/?api=qa'], REQUESTS)
    page.click('#closeSheet'); page.wait_for_timeout(200)
    page.click('#moreQa'); page.wait_for_timeout(600)
    body = page.inner_text('#sheetBody')
    check('sheet opens with title and topics', page.inner_text('#sheetTitle') == 'Ask a Scholar' and 'TOPICS' in body.upper(), body[:300])
    tiles = page.eval_on_selector_all('#sheetBody .qa-tile span', 'els=>els.map(e=>e.textContent)')
    check('top topics in order; empty topic hidden', tiles == ['Basic Tenets of Faith', 'Fiqh & its Principles'], tiles)
    check('tile counts include sub-topics', '6 questions' in page.inner_text('#sheetBody .qa-tile >> nth=0'))
    check('ask card links to the IslamQA ask page', page.locator('#sheetBody a[href="https://islamqa.info/en/ask"]').count() == 1)
    check('credit line names IslamQA and the update date', 'islamqa.info' in body and '7 Dec 2026' in body, body[-200:])
    shot(page, 'qa-1-topics')

    page.click('#sheetBody .qa-tile >> nth=0'); page.wait_for_timeout(500)
    check('a topic loads its own questions when opened', '/?api=qa&cat=3' in REQUESTS)
    check('topic view: back to topics, heading, sub-topic tiles', page.inner_text('#sheetBody .qa-back') == '‹ Topics' and page.inner_text('#sheetBody .qa-head') == 'Basic Tenets of Faith'
          and page.eval_on_selector_all('#sheetBody .qa-tile span', 'els=>els.map(e=>e.textContent)') == ['Belief'])
    links = page.eval_on_selector_all('#sheetBody .qa-q-link', 'els=>els.map(e=>[e.getAttribute("href"),e.target,e.rel])')
    check('only its own questions, newest first, each opening islamqa.info in a new tab', [l[0] for l in links] == ['https://islamqa.info/en/answers/%d' % i for i in [2006, 2005, 2002]]
          and all(l[1] == '_blank' and 'noopener' in l[2] for l in links), links)
    shot(page, 'qa-2-topic')
    page.click('#sheetBody .qa-tile >> text=Belief'); page.wait_for_timeout(500)
    check('drill down: sub-topic with its own sub-topic tile and questions', page.inner_text('#sheetBody .qa-head') == 'Belief' and '/?api=qa&cat=4' in REQUESTS
          and page.inner_text('#sheetBody .qa-back') == '‹ Basic Tenets of Faith'
          and page.eval_on_selector_all('#sheetBody .qa-tile span', 'els=>els.map(e=>e.textContent)') == ['Tawhid (Divine Unity)'] and page.locator('#sheetBody .qa-q').count() == 2)
    page.click('#sheetBody .qa-star >> nth=0'); page.wait_for_timeout(100)
    check('star saves on this device', json.loads(page.evaluate("localStorage.getItem('ml.qa.saved')")) == [{'id': 2004, 't': 'Belief in the Last Day'}] and page.get_attribute('#sheetBody .qa-star >> nth=0', 'aria-pressed') == 'true')
    page.click('#sheetBody .qa-back'); page.wait_for_timeout(200)
    check('back goes up one level', page.inner_text('#sheetBody .qa-head') == 'Basic Tenets of Faith')
    page.click('#sheetBody .qa-back'); page.wait_for_timeout(200)
    page.click('#sheetBody .qa-chip >> text=Saved'); page.wait_for_timeout(200)
    check('saved view lists the saved question (title kept on the phone)', page.eval_on_selector_all('#sheetBody .qa-q-link strong', 'els=>els.map(e=>e.textContent)') == ['Belief in the Last Day'])
    page.click('#sheetBody .qa-star'); page.wait_for_timeout(100)
    check('unsaving removes it from the saved view', page.locator('#sheetBody .qa-q').count() == 0 and json.loads(page.evaluate("localStorage.getItem('ml.qa.saved')")) == [])

    page.fill('#sheetBody .qa-search input', 'tawhid'); page.press('#sheetBody .qa-search input', 'Enter'); page.wait_for_timeout(500)
    found = page.eval_on_selector_all('#sheetBody .qa-q-link strong', 'els=>els.map(e=>e.textContent)')
    check('word search asks the server', sorted(found) == ['Meaning of Tawhid', 'Types of Tawhid'] and '/?api=qa&q=tawhid' in REQUESTS, found)
    page.fill('#sheetBody .qa-search input', '#1002'); page.click('#sheetBody .qa-search button'); page.wait_for_timeout(500)
    check('number search finds a question in the index', page.eval_on_selector_all('#sheetBody .qa-q-link', 'els=>els.map(e=>e.getAttribute("href"))') == ['https://islamqa.info/en/answers/1002'])
    page.fill('#sheetBody .qa-search input', '329'); page.click('#sheetBody .qa-search button'); page.wait_for_timeout(500)
    check('number not in the index still opens on IslamQA', page.locator('#sheetBody a[href="https://islamqa.info/en/answers/329"]').count() == 1)
    page.fill('#sheetBody .qa-search input', 'zzzz qqqq'); page.click('#sheetBody .qa-search button'); page.wait_for_timeout(500)
    check('no match message', 'No questions match' in page.inner_text('#sheetBody'))
    page.click('#closeSheet'); page.wait_for_timeout(200)

    for lang, title in [('ta', 'அறிஞரிடம் கேளுங்கள்'), ('si', 'විද්වතෙකුගෙන් අසන්න'), ('en', 'Ask a Scholar')]:
        page.click('#languageButton'); page.wait_for_timeout(300)
        (page.select_option('#langSelect', lang), page.click('#saveLang')) if page.locator('#langSelect').count() else page.click('.lang-option[data-lang="%s"]' % lang)  # v38: one tap
        page.wait_for_timeout(400)
        page.click('[data-tab="discover"]'); page.wait_for_timeout(300)
        check(f'{lang}: entry translated', title in page.inner_text('#moreQa'))
        page.click('#moreQa'); page.wait_for_timeout(300)
        check(f'{lang}: sheet translated', page.inner_text('#sheetTitle') == title and page.get_attribute('#sheetBody .qa-search input', 'placeholder') != ('' if lang == 'en' else 'Search questions or #number'))
        if lang == 'ta': shot(page, 'qa-3-tamil')
        page.click('#closeSheet'); page.wait_for_timeout(200)

    # unavailable: fresh device, server has no index yet
    ctx2 = b.new_context(viewport={'width': 390, 'height': 844}); p2 = ctx2.new_page(); STATE['qa'] = 503
    p2.on('pageerror', lambda e: errors.append(str(e)))
    p2.goto(url); p2.wait_for_timeout(600); p2.click('[data-tab="discover"]'); p2.wait_for_timeout(300); p2.click('#moreQa'); p2.wait_for_timeout(600)
    t = p2.inner_text('#sheetBody')
    check('unavailable: says so and still offers IslamQA links', 'not available' in t and p2.locator('#sheetBody a[href="https://islamqa.info/en/ask"]').count() == 1, t)
    check('no page errors', not errors, errors)
    b.close()
print(f'qa browser: {passed} checks passed')
