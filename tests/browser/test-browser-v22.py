"""Headless Chromium mobile-width UI regression tests with explicitly simulated device inputs."""
import http.server,threading,os,re,json
from pathlib import Path
from playwright.sync_api import sync_playwright
HTML=Path('app/snapshots/live-v22.html').read_bytes()
SW=Path('app/service-worker/prayer-sw-v22.js').read_bytes()
MOSQUES=Path('data/mosques/mosque-snapshot-v20.json').read_bytes()
class Handler(http.server.BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path=='/': body,ct=HTML,'text/html; charset=utf-8'
  elif self.path=='/?asset=sw': body,ct=SW,'application/javascript'
  elif self.path=='/?api=mosques' or self.path=='/?api=mosque-snapshot': body,ct=MOSQUES,'application/json'
  else: body,ct=b'{}','application/json'
  self.send_response(200);self.send_header('Content-Type',ct);self.end_headers();self.wfile.write(body)
 def log_message(self,*a): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 c=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,device_scale_factor=2,has_touch=True,geolocation={'latitude':6.9271,'longitude':79.8612,'accuracy':12},permissions=['geolocation'])
 page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url)
 page.wait_for_function("live.pos!==null")
 assert page.locator('#stickyPrayer').is_visible() and page.locator('#stickyCountdown').is_visible()
 assert page.locator('#gpsState').inner_text().startswith('Location detected')
 print('PASS automatic geolocation on launch and sticky next-prayer header')
 # Simulated compass event: no device testing inferred.
 page.evaluate("onOrientation({absolute:true,alpha:(360-qiblaBearing(live.pos.lat,live.pos.lon))%360,beta:0,gamma:0})")
 assert page.locator('#stickyCompass').evaluate("(e)=>e.classList.contains('is-aligned') || !!e.querySelector('.is-aligned')") or page.locator('[data-live-compass].is-aligned').count()>0
 print('PASS simulated aligned heading illuminates compass')
 page.evaluate("onOrientation({absolute:true,alpha:0,beta:80,gamma:0})")
 assert page.locator('[data-live-compass].is-aligned').count()==0
 print('PASS tilted phone disables glow')
 page.evaluate("live.pos={...live.pos,at:Date.now()-310000};updateCompass()")
 assert page.locator('[data-live-compass].is-aligned').count()==0
 assert 'unavailable' in page.locator('#gpsState').inner_text().lower()
 print('PASS stale GPS removed before rendering')
 page.evaluate("live.pos={lat:6.9271,lon:79.8612,accuracy:12,at:Date.now()};state.zone=13;state.zoneConfirmed=true;updateCompass()")
 assert 'review your prayer zone' in page.locator('#gpsState').inner_text()
 page.locator('#gpsState').click()
 assert page.locator('#zoneSelect').input_value()==str(page.evaluate('suggestedZone()'))
 assert page.evaluate('state.zone')==13
 page.locator('#closeSheet').click()
 print('PASS travelling user sees suggested zone; no silent timetable change')
 page.locator('.nav-button[data-tab="nearby"]').click()
 assert page.locator('#stickyPrayer').is_visible()
 assert page.locator('#mosqueResults .mosque-row').count()>0
 page.locator('#mosqueSearchInput').fill('Akbar')
 assert page.locator('#stickyPrayer').is_visible()
 print('PASS nearby mosque search and sticky prayer on another tab')
 page.evaluate("document.querySelector('#nearbyTab').scrollTop=500")
 assert page.locator('#stickyBar').bounding_box()['y']>=0
 print('PASS sticky bar remains on-screen when scrolling')
 assert not errors,errors
 c.close()
 denied=browser.new_context(viewport={'width':390,'height':844})
 denied.add_init_script("Object.defineProperty(navigator,'geolocation',{value:{watchPosition(ok,err){setTimeout(()=>err({code:1}),0);return 1},clearWatch(){}}})")
 pp=denied.new_page();pp.goto(url);pp.wait_for_function("live.geo==='denied'")
 assert pp.locator('#stickyPrayer').is_visible()
 assert pp.locator('[data-live-compass].is-aligned').count()==0
 assert 'unavailable' in pp.locator('#gpsState').inner_text().lower()
 pp.locator('.nav-button[data-tab="nearby"]').click()
 assert pp.locator('#mosqueResults .mosque-row').count()>0
 print('PASS permission denied retains manual prayer and mosque browse, no false glow')
 browser.close()
server.shutdown()
