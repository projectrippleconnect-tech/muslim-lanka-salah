"""Real Chromium coverage for the compact public Masjid labels and custom icon set."""
import http.server, threading, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

html=Path('live-v36.html').read_bytes()
strings=json.loads(Path('v36/masjid-strings.json').read_text())
requests=[]
class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        requests.append(self.path)
        body=html if self.path=='/' else b'{}'
        self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8' if self.path=='/' else 'application/json')
        self.end_headers();self.wfile.write(body)
    def do_POST(self):
        requests.append('POST '+self.path);self.send_response(405);self.end_headers()
    def log_message(self,*args): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
url='http://127.0.0.1:%s/'%srv.server_address[1]
count=0
def check(label,ok):
    global count
    assert ok,label
    count+=1;print('PASS '+label)

with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for lang in ['en','ta','si']:
        ctx=b.new_context(viewport={'width':320,'height':700},is_mobile=True,has_touch=True)
        pg=ctx.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.add_init_script("localStorage.setItem('salah_minimal_preview_v25',JSON.stringify({lang:'%s',zone:7,zoneConfirmed:true}))"%lang)
        pg.goto(url);pg.locator('[data-tab=nearby]').click();pg.locator('#mosqueResults .mosque-row').first.wait_for()
        tr=strings[lang]
        pg.fill('#mosqueSearchInput','Aatrankarai')
        check(lang+': mapped Jumu’ah label',pg.locator('.masjid-category').first.inner_text()==tr['masjidJumuah'])
        check(lang+': unknown facilities hidden',pg.locator('.masjid-facility[data-facility]').count()==0)
        pg.locator('.masjid-category').first.click()
        check(lang+': badge explains name-only category',tr['masjidNameOnly'] in pg.inner_text('#sheetBody'))
        pg.locator('#closeSheet').click()
        pg.fill('#mosqueSearchInput','Takkiya Mosque')
        check(lang+': Taqiyah category',pg.locator('.masjid-category').first.inner_text()==tr['masjidTaqiyah'])
        pg.fill('#mosqueSearchInput','Aauisha Masjith')
        check(lang+': no assumption for unknown category',pg.locator('.masjid-category').count()==0)
        pg.locator('#masjidLegend').click()
        check(lang+': 4 distinct icons and localized legend',pg.locator('#sheetBody .masjid-legend-row svg').count()==4 and all(tr[k] in pg.inner_text('#sheetBody') for k in ['masjidLadiesPrayer','masjidParking','masjidWheelchair','masjidLadiesWC']))
        pg.locator('#closeSheet').click()
        # Synthetic browser-only fixture: no fake availability in release or live data.
        pg.evaluate("""()=>{const m=MOSQUE_SNAPSHOT.items.find(x=>x.name==='Aauisha Masjith');const evidence={available:true,checked_on:localDateKey(),source:'Browser fixture only'};MASJID_METADATA[m.source_url]={facilities:Object.fromEntries(MASJID_FACILITIES.map(x=>[x.id,evidence]))};renderNearby()}""")
        row=pg.locator('#mosqueResults .mosque-row').first
        check(lang+': four verified icons shown in compact row',row.locator('.masjid-facility[data-facility]').count()==4)
        for id,k in [('ladies_prayer','masjidLadiesPrayer'),('vehicle_parking','masjidParking'),('wheelchair_access','masjidWheelchair'),('ladies_washroom','masjidLadiesWC')]:
            button=row.locator('[data-facility='+id+']')
            check(lang+': '+id+' accessible label',button.get_attribute('aria-label')==tr[k])
            button.click()
            check(lang+': '+id+' tap reveals title and evidence',pg.inner_text('#sheetTitle')==tr[k] and 'Browser fixture only' in pg.inner_text('#sheetBody'))
            pg.locator('#closeSheet').click()
        check(lang+': no facility overflow at 320px',pg.evaluate("()=>[...document.querySelectorAll('.masjid-facility')].filter(e=>e.getBoundingClientRect().width).every(e=>e.getBoundingClientRect().right<=321)"))
        check(lang+': no browser errors',not errors)
        if lang=='en':pg.screenshot(path='/tmp/muslim-lanka-v36-facility-test.png')
        ctx.close()
    check('no POST or private data in requests',not any('POST' in r or 'Browser%20fixture' in r for r in requests))
    b.close()
print('TOTAL PASSED',count)
