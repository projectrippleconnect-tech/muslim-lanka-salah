"""Headless Chrome test of v54: Indo-Pak (Nastaleeq) script by default, reciter choice, verse audio that plays, falls back
to a second address and says clearly when it cannot load, and adhan recordings in the reminder sounds. The Quran source
and audio are faked here (placeholder text, a short generated tone)."""
import http.server, threading, os, json, re, subprocess
from urllib.parse import urlparse, parse_qs
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(os.getenv('APP_HTML', 'app/snapshots/live-v54.html')).read_bytes()
# A 1-second 440 Hz WAV tone built in Python, so CI needs no ffmpeg.
def _tone():
    import io, math, struct, wave
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000)
        w.writeframes(b''.join(struct.pack('<h', int(8000 * math.sin(2 * math.pi * 440 * i / 8000))) for i in range(8000)))
    return buf.getvalue()
TONE = _tone()
REQ = []; AUDIO = []; BROKEN = set()
def quran(q):
    lang = q.get('lang', ['en'])[0]; ip = q.get('script') == ['indopak']
    meta = {'translation': 'T-' + lang, 'arabic': 'King Fahd Complex Hafs Nastaleeq (Indo-Pak) text via Quran.com' if ip else 'Tanzil Uthmani text', 'script': 'indopak' if ip else 'uthmani'}
    if 'list' in q: return {**meta, 'surahs': [{'n': i, 'ar': 'س' + str(i), 'en': 'Surah' + str(i), 'meaning': 'M', 'ayahs': 3, 'type': 'Meccan'} for i in range(1, 115)]}
    if 'surah' in q:
        n = int(q['surah'][0]); return {**meta, 'n': n, 'ar': 'س', 'en': 'Surah' + str(n), 'meaning': 'M', 'ayahs': [{'k': k, 'g': 1000 + k, 'ar': ('IP ' if ip else 'UT ') + str(k), 'tr': lang + ' ' + str(k)} for k in (1, 2, 3)]}
    refs = q['ayahs'][0].split(','); return {**meta, 'ayahs': [{'ref': r, 'g': 7, 's': 1, 'k': 1, 'surah': 'S', 'ar': ('IP ' if ip else 'UT ') + r, 'tr': 'v ' + r} for r in refs]}
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        REQ.append(self.path); q = parse_qs(urlparse(self.path).query)
        if self.path == '/': b, ct = HTML, 'text/html; charset=utf-8'
        elif q.get('api') == ['quran']: b, ct = json.dumps(quran(q)).encode(), 'application/json'
        elif q.get('asset') == ['font-nastaleeq']: b, ct = b'\x00\x01\x00\x00' + b'\x00' * 100, 'font/ttf'
        elif q.get('api') == ['settings']: b, ct = json.dumps({"settings": {}, "source": "database", "as_of": None}).encode(), 'application/json'
        else: b, ct = b'{}', 'application/json'
        self.send_response(200); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % srv.server_address[1]; passed = 0
def check(name, cond, detail=''):
    global passed
    assert cond, name + ' ' + str(detail); passed += 1; print('PASS ' + name)
def audio_route(route):
    u = route.request.url; AUDIO.append(u)
    if any(b in u for b in BROKEN): return route.fulfill(status=404, body=b'')
    route.fulfill(status=200, content_type='audio/wav', body=TONE)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    ctx.route('https://cdn.islamic.network/**', audio_route); ctx.route('https://cdn.aladhan.com/**', audio_route)
    page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='load'); page.wait_for_selector('[data-tool="quran"]')

    page.click('[data-tool="quran"]'); page.wait_for_selector('.qr-row'); page.click('.qr-row[data-s="2"]'); page.wait_for_selector('.qr-ayah')
    check('Indo-Pak script by default: asks for it and shows it with the Nastaleeq style', any('surah=2' in r and 'script=indopak' in r for r in REQ) and page.locator('.qr-text-ar.qr-indopak').count() == 3 and page.locator('.qr-text-ar').first.inner_text() == 'IP 1')
    check('script, translation and reciter pickers', page.locator('#qrScript').input_value() == 'indopak' and page.locator('#qrReciter option').count() == 12 and page.locator('#qrReciter').input_value() == 'ar.alafasy')
    check('source line names the Indo-Pak text and the reciter', 'Nastaleeq' in page.locator('#qrSource').inner_text() and 'Mishary Rashid Alafasy' in page.locator('#qrSource').inner_text())
    page.wait_for_timeout(300)
    check('the King Fahd Nastaleeq font is loaded from the app itself', any(r.startswith('/?asset=font-nastaleeq') for r in REQ))

    page.locator('.qr-play').nth(0).click()
    page.wait_for_function("document.querySelector('.qr-ayah[data-i=\"0\"] .qr-play').textContent==='❚❚'", timeout=5000)
    check('play: the verse plays (Alafasy 128 kbps address)', AUDIO[-1].endswith('/quran/audio/128/ar.alafasy/1001.mp3'))
    page.wait_for_function("document.querySelector('.qr-ayah[data-i=\"0\"] .qr-play').textContent==='▶'", timeout=8000)
    check('play: when the verse ends the button resets', page.locator('.qr-ayah.playing').count() == 0)

    page.select_option('#qrReciter', 'ar.abdurrahmaansudais'); page.locator('.qr-play').nth(1).click()
    page.wait_for_function("document.querySelector('.qr-ayah[data-i=\"1\"] .qr-play').textContent==='❚❚'", timeout=5000)
    check('reciter choice: Sudais at 192 kbps', AUDIO[-1].endswith('/192/ar.abdurrahmaansudais/1002.mp3') and 'Abdur-Rahman As-Sudais' in page.locator('#qrSource').inner_text())
    page.locator('.qr-play').nth(1).click(); page.wait_for_timeout(200)
    check('tapping again stops it', page.locator('.qr-ayah.playing').count() == 0)

    BROKEN.add('/192/ar.abdurrahmaansudais/1003'); n = len(AUDIO); page.locator('.qr-play').nth(2).click()
    page.wait_for_function("document.querySelector('.qr-ayah[data-i=\"2\"] .qr-play').textContent==='❚❚'", timeout=8000)
    check('first address fails: the lower bitrate is tried and plays', AUDIO[n:][-1].endswith('/64/ar.abdurrahmaansudais/1003.mp3'))
    page.wait_for_function("document.querySelector('.qr-ayah[data-i=\"2\"] .qr-play').textContent==='▶'", timeout=8000)

    BROKEN.update({'/192/ar.abdurrahmaansudais/1001', '/64/ar.abdurrahmaansudais/1001'}); page.locator('.qr-play').nth(0).click()
    page.wait_for_selector('#qrStatus:has-text("could not be loaded")', timeout=8000)
    check('both addresses fail: a clear message, and the button is not stuck on playing', page.locator('.qr-ayah.playing').count() == 0)
    BROKEN.clear()

    page.select_option('#qrReciter', 'ar.alafasy'); n = len(AUDIO); page.click('#qrPlayAll')
    page.wait_for_function("document.querySelector('.qr-ayah[data-i=\"2\"] .qr-play').textContent==='❚❚'", timeout=12000)
    check('listen from the start plays verse after verse', [u.rsplit('/', 1)[1] for u in AUDIO[n:]][:3] == ['1001.mp3', '1002.mp3', '1003.mp3'])
    page.wait_for_function("document.querySelectorAll('.qr-ayah.playing').length===0", timeout=8000)

    n = len(REQ); page.select_option('#qrScript', 'uthmani'); page.wait_for_selector('.qr-text-ar:not(.qr-indopak)')
    check('switching to Madinah (Uthmani) script', page.locator('.qr-text-ar').first.inner_text() == 'UT 1' and not any('script=indopak' in r for r in REQ[n:] if 'surah=' in r))
    page.click('#closeSheet'); page.click('[data-tool="quran"]'); page.wait_for_selector('.qr-row'); page.click('.qr-row[data-s="3"]'); page.wait_for_selector('.qr-ayah')
    check('script and reciter choices are remembered', page.locator('#qrScript').input_value() == 'uthmani' and page.locator('#qrReciter').input_value() == 'ar.alafasy')
    page.select_option('#qrScript', 'indopak'); page.wait_for_selector('.qr-indopak'); page.click('#closeSheet')

    page.click('[data-tool="duas"]'); page.wait_for_selector('.du-card')
    check('duas in Indo-Pak script', any('ayahs=' in r and 'script=indopak' in r for r in REQ) and page.locator('.du-card .qr-indopak').count() == 39)
    n = len(AUDIO); page.locator('.du-play').first.click()
    page.wait_for_function("document.querySelector('.du-play').textContent==='❚❚'", timeout=5000)
    check('dua audio plays', len(AUDIO) > n)
    page.click('#closeSheet')

    page.click('#settingsButton'); page.wait_for_selector('#soundSelect')
    opts = page.eval_on_selector_all('#soundSelect optgroup option', 'o=>o.map(x=>[x.value,x.textContent])')
    check('six adhan recordings in the reminder sounds', len(opts) == 6 and opts[0] == ['adh:a9', 'Mishary Rashid Alafasy'] and ['adh:a11', 'Mansour Al-Zahrani'] in opts, opts)
    page.select_option('#soundSelect', 'adh:a9'); n = len(AUDIO); page.click('#previewSound'); page.wait_for_timeout(600)
    check('preview plays the chosen adhan', any(u == 'https://cdn.aladhan.com/audio/adhans/a9.mp3' for u in AUDIO[n:]))
    page.click('#saveReminders'); page.wait_for_timeout(300); page.reload(wait_until='load'); page.wait_for_selector('#settingsButton')
    page.click('#settingsButton'); page.wait_for_selector('#soundSelect')
    check('the adhan choice is saved', page.locator('#soundSelect').input_value() == 'adh:a9')
    check('no page errors', not errors, errors)
    b.close()
print('%d passed' % passed)
