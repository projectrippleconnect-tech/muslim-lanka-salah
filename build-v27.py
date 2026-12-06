"""Create v27 from the exact v26 release (release/index.ts == live-v26.html): Qibla compass starts by itself.

Owner report 2026-12-06 (Android Chrome): the compass never turned and showed "Enable compass".
Root cause: Chrome now ships DeviceOrientationEvent.requestPermission() (iPhone-style API, default Allow),
so v21-v26 treated Chrome like iOS and waited for a tap before even listening to the sensor.
v27:
  * always listen to orientation events on load; ask requestPermission(true) silently once, and if the
    browser still needs a tap (iPhone Safari) the FIRST tap anywhere on the page starts the compass;
  * tilt-compensated heading: top edge of the phone when flat or tilted up to ~65 deg, back-camera direction
    when the phone is held upright (no more "hold flat" stalls while reading the screen);
  * light circular smoothing of the heading (no jitter);
  * a quick network location fix while the precise GPS fix is still coming, so Qibla is personalised fast.
Rollback: release/index-v26.ts.
"""
from pathlib import Path
import json, re, shutil

base = Path('release/index.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))
assert h == Path('live-v26.html').read_text(), 'release/index.ts must be v26'
if not Path('release/index-v26.ts').exists():
    shutil.copyfile('release/index.ts', 'release/index-v26.ts')


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


# ---- heading maths: tilt compensated (top edge, or back camera when upright) ----
OLD_READING = h[h.index('function orientationReading(e,portrait=true){'):h.index('function alignmentFor(')]
NEW_READING = r'''function orientationReading(e,portrait=true){if(!portrait)return {heading:null,tilted:true,quality:false};const num=v=>typeof v==='number'&&Number.isFinite(v);const b=num(e.beta)?e.beta:0,g=num(e.gamma)?e.gamma:0;let heading;
 if(num(e.webkitCompassHeading)&&e.webkitCompassHeading>=0){if(Math.abs(b)>150)return {heading:null,tilted:true,quality:false};heading=e.webkitCompassHeading}
 else if((e.absolute===true||e.type==='deviceorientationabsolute')&&num(e.alpha)){const r=Math.PI/180,sa=Math.sin(e.alpha*r),ca=Math.cos(e.alpha*r),sb=Math.sin(b*r),cb=Math.cos(b*r),sg=Math.sin(g*r),cg=Math.cos(g*r);let E,N;
  if(cb>=0.42){E=-sa*cb;N=ca*cb}else if(sb>0.5){E=-ca*sg-sa*sb*cg;N=-sa*sg+ca*sb*cg}else return {heading:null,tilted:true,quality:false};
  if(Math.hypot(E,N)<0.4)return {heading:null,tilted:true,quality:false};heading=Math.atan2(E,N)*180/Math.PI}
 else return null;
 heading=((heading%360)+360)%360;const accuracy=typeof e.webkitCompassAccuracy==='number'?e.webkitCompassAccuracy:null;return {heading,tilted:false,quality:accuracy===null||accuracy>=0&&accuracy<=20}}
'''
swap(OLD_READING, NEW_READING)

# ---- smoothing ----
swap("live.tilted=result.tilted;live.heading=result.heading;",
     "if(result.heading!==null&&live.heading!==null&&!live.tilted&&now-live.headingAt<1000&&now>=live.headingAt)result.heading=(live.heading+shortestTurn(result.heading,live.heading)*0.35+360)%360;live.tilted=result.tilted;live.heading=result.heading;")

# ---- start the sensor without waiting for a button ----
swap("setTimeout(()=>{if(live.sensor==='waiting'){live.sensor='unsupported';updateCompass()}},5000)}",
     "setTimeout(()=>{if(live.sensor==='waiting'){live.sensor=typeof DeviceOrientationEvent.requestPermission==='function'&&!live.sensorAllowed?'permission':'unsupported';if(live.sensor==='permission')armSensorGesture();updateCompass()}},4000)}")
OLD_START = h[h.index('async function startSensor(gesture=false){'):h.index('function stopGps(pause=false){')]
NEW_START = r'''function armSensorGesture(){if(live.gestureArmed||live.sensorAllowed)return;live.gestureArmed=true;const go=()=>{document.removeEventListener('click',go,true);document.removeEventListener('touchend',go,true);live.gestureArmed=false;if(!live.sensorAllowed&&!document.hidden)startSensor(true)};document.addEventListener('click',go,true);document.addEventListener('touchend',go,true)}
async function startSensor(gesture=false){if(!('DeviceOrientationEvent'in window)){live.sensor='unsupported';updateCompass();return}attachOrientation();
 if(typeof DeviceOrientationEvent.requestPermission==='function'&&!live.sensorAllowed&&(gesture||!live.silentAsked)){if(!gesture)live.silentAsked=true;try{if(await DeviceOrientationEvent.requestPermission(true)==='granted')live.sensorAllowed=true}catch{}
  if(!live.sensorAllowed&&live.sensor!=='live'){armSensorGesture();if(gesture){live.sensor='permission'}}}
 updateCompass()}
'''
swap(OLD_START, NEW_START)

# ---- fast first location: a quick network fix while the precise GPS fix comes ----
swap("if(live.watch!==null)return;if(!navigator.geolocation){live.geo='error';updateCompass();return}live.geo='waiting';const gen=++live.generation;updateCompass();",
     "if(live.watch!==null)return;if(!navigator.geolocation){live.geo='error';updateCompass();return}live.geo='waiting';const gen=++live.generation;updateCompass();\n try{navigator.geolocation.getCurrentPosition(p=>{if(gen!==live.generation||document.hidden)return;const pos=fixFromEvent(p);if(!pos||live.pos&&live.pos.accuracy<=pos.accuracy)return;live.pos=pos;live.geo='ready';const preview=suggestedZone(pos);if(!state.zoneConfirmed&&preview!==null&&preview!==state.zone){state.zone=preview;paint()}updateCompass()},()=>{},{enableHighAccuracy:false,maximumAge:120000,timeout:8000})}catch{}")
# a coarse fix must not overwrite a better precise one... but a newer precise fix always replaces it (watch handler unchanged)

# ---- wording: the state that needs a tap now says so plainly ----
swap('tapCompass:"Enable compass"', 'tapCompass:"Tap the screen to start the compass"')

m2 = re.search(r'const salahHtml=(".*");\n', base)
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('live-v27.html').write_text(h)
Path('live-v27.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v27 written: index.ts', len(base), 'html', len(h))
