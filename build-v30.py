"""Create v30 from the exact v29 release (release/index.ts == live-v29.html): the Qibla compass starts by itself
and is accurate; the Hijri date is calculated by the app.

Owner report 2026-12-06 16:18 (Android Chrome, screenshot): the compass still says "Enable compass" and never
turns; the Hijri line reads "June 25, 1448 BC".

Cause 1: the compass fix of PR #18 (claude/v27-auto-qibla, confirmed on a real phone on stage) was never merged,
because another release also took the number v27 (mosque photos). Chrome ships
DeviceOrientationEvent.requestPermission() (iPhone-style, default Allow), so the app treated Chrome like an iPhone
and waited for a tap before listening to the sensor. v30 carries that fix over:
  * always listen to the sensor on open; ask requestPermission silently once; if the browser still needs a tap
    (iPhone Safari), the FIRST tap anywhere starts the compass;
  * tilt-compensated heading: top edge of the phone when flat or tilted up to ~65 deg, back camera when upright;
  * light circular smoothing; a quick network location fix while the precise GPS fix comes.
New in v30, for accuracy:
  * phone compasses point to MAGNETIC north; the Qibla bearing is from TRUE north. In Sri Lanka magnetic north is
    about 1.5-1.9 deg west (WMM2025: Colombo -1.91, Kandy area -1.86, Jaffna about -1.5). The heading is corrected
    by the local declination (linear in latitude, clamped to the island);
  * "aligned" now means within 3 deg (stays aligned up to 6 deg, so it does not flicker), was 5/8.
Cause 2: the phone's Intl data has no Islamic calendar for en-LK, so it printed Hijri numbers with Gregorian month
names and era "BC". v30 computes the tabular (civil) Hijri date itself, with its own month names in EN/TA/SI.
Rollback: release/index-v29.ts.
"""
from pathlib import Path
import json, re, shutil

base = Path('release/index.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))
assert h == Path('live-v29.html').read_text(), 'release/index.ts must be v29'
if not Path('release/index-v29.ts').exists():
    shutil.copyfile('release/index.ts', 'release/index-v29.ts')


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


# ---- heading maths: tilt compensated, corrected to TRUE north ----
OLD_READING = h[h.index('function orientationReading(e,portrait=true){'):h.index('function alignmentFor(')]
NEW_READING = r'''function magneticDeclination(lat){const l=Number.isFinite(lat)?Math.min(10.1,Math.max(5.7,lat)):7.3;return -1.91+0.14*(l-6.93)}
function orientationReading(e,portrait=true){if(!portrait)return {heading:null,tilted:true,quality:false};const num=v=>typeof v==='number'&&Number.isFinite(v);const b=num(e.beta)?e.beta:0,g=num(e.gamma)?e.gamma:0;let heading;
 if(num(e.webkitCompassHeading)&&e.webkitCompassHeading>=0){if(Math.abs(b)>150)return {heading:null,tilted:true,quality:false};heading=e.webkitCompassHeading}
 else if((e.absolute===true||e.type==='deviceorientationabsolute')&&num(e.alpha)){const r=Math.PI/180,sa=Math.sin(e.alpha*r),ca=Math.cos(e.alpha*r),sb=Math.sin(b*r),cb=Math.cos(b*r),sg=Math.sin(g*r),cg=Math.cos(g*r);let E,N;
  if(cb>=0.42){E=-sa*cb;N=ca*cb}else if(sb>0.5){E=-ca*sg-sa*sb*cg;N=-sa*sg+ca*sb*cg}else return {heading:null,tilted:true,quality:false};
  if(Math.hypot(E,N)<0.4)return {heading:null,tilted:true,quality:false};heading=Math.atan2(E,N)*180/Math.PI}
 else return null;
 heading=heading+magneticDeclination(live.pos?.lat??ZONES[state.zone-1]?.[1]);
 heading=((heading%360)+360)%360;const accuracy=typeof e.webkitCompassAccuracy==='number'?e.webkitCompassAccuracy:null;return {heading,tilted:false,quality:accuracy===null||accuracy>=0&&accuracy<=20}}
'''
swap(OLD_READING, NEW_READING)

# ---- tighter alignment ----
swap("Math.abs(angle)<=(wasAligned?8:5)", "Math.abs(angle)<=(wasAligned?6:3)")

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

# ---- fast first location ----
swap("if(live.watch!==null)return;if(!navigator.geolocation){live.geo='error';updateCompass();return}live.geo='waiting';const gen=++live.generation;updateCompass();",
     "if(live.watch!==null)return;if(!navigator.geolocation){live.geo='error';updateCompass();return}live.geo='waiting';const gen=++live.generation;updateCompass();\n try{navigator.geolocation.getCurrentPosition(p=>{if(gen!==live.generation||document.hidden)return;const pos=fixFromEvent(p);if(!pos||live.pos&&live.pos.accuracy<=pos.accuracy)return;live.pos=pos;live.geo='ready';const preview=suggestedZone(pos);if(!state.zoneConfirmed&&preview!==null&&preview!==state.zone){state.zone=preview;paint()}updateCompass()},()=>{},{enableHighAccuracy:false,maximumAge:120000,timeout:8000})}catch{}")

# ---- wording: only an iPhone-style browser ever needs a tap, and then it says so ----
swap('tapCompass:"Enable compass"', 'tapCompass:"Tap the screen to start the compass"')
swap('tapCompass:"திசைகாட்டியை இயக்குக"', 'tapCompass:"திசைகாட்டியைத் தொடங்க திரையைத் தொடவும்"')
swap('tapCompass:"මාලිමාව සක්‍රීය කරන්න"', 'tapCompass:"මාලිමාව ආරම්භ කිරීමට තිරය ස්පර්ශ කරන්න"')

# ---- Hijri date computed by the app (tabular Islamic civil calendar, Asia/Colombo day) ----
OLD_HIJRI = h[h.index('function hijriLabel(now=new Date()){'):h.index('function safeElement(')]
NEW_HIJRI = r'''const HIJRI_MONTHS={en:['Muharram','Safar','Rabi al-Awwal','Rabi al-Akhir','Jumada al-Ula','Jumada al-Akhirah','Rajab','Shaban','Ramadan','Shawwal','Dhul Qadah','Dhul Hijjah'],ta:['முஹர்ரம்','ஸஃபர்','ரபீஉல் அவ்வல்','ரபீஉல் ஆகிர்','ஜுமாதல் ஊலா','ஜுமாதல் ஆகிரா','ரஜப்','ஷஃபான்','ரமழான்','ஷவ்வால்','துல் கஃதா','துல் ஹஜ்'],si:['මුහර්රම්','සෆර්','රබීඋල් අව්වල්','රබීඋල් ආකිර්','ජුමාදල් ඌලා','ජුමාදල් ආකිරා','රජබ්','ෂඃබාන්','රමළාන්','ෂව්වාල්','දුල් කඃදා','දුල් හජ්']};
function hijriDate(now=new Date()){const c=new Date(now.getTime()+19800000);const y=c.getUTCFullYear(),mo=c.getUTCMonth()+1,d=c.getUTCDate();const a=Math.floor((14-mo)/12),yy=y+4800-a,mm=mo+12*a-3;const jdn=d+Math.floor((153*mm+2)/5)+365*yy+Math.floor(yy/4)-Math.floor(yy/100)+Math.floor(yy/400)-32045;
 const start=(hy,hm)=>Math.ceil(29.5*(hm-1))+(hy-1)*354+Math.floor((3+11*hy)/30)+1948440;const hy=Math.floor((30*(jdn-1948440)+10646)/10631);const hm=Math.min(12,Math.ceil((jdn-29-start(hy,1))/29.5)+1);return {year:hy,month:hm,day:jdn-start(hy,hm)+1}}
function hijriLabel(now=new Date()){if(!mlRemote.hijri.enabled||state.display?.hijri===false)return '';try{const x=hijriDate(new Date(now.getTime()+hijriOffset()*86400000));const lang=HIJRI_MONTHS[state.lang]?state.lang:'en';const ah=({en:'AH',ta:'ஹி.',si:'හි.'})[lang];return x.day+' '+HIJRI_MONTHS[lang][x.month-1]+' '+x.year+' '+ah+' · '+u('hijriNote');}catch{return ''}}
'''
swap(OLD_HIJRI, NEW_HIJRI)

# ---- Discover polish found in the hardening pass ----
# a bulk import (first full copy: 621 brands at one timestamp) is not "recent changes"
swap(" const ch=hac.data.changes.filter(x=>['added','status','delisted','relisted'].includes(x.t)).slice(0,8);",
     " const bulk={};for(const x of hac.data.changes)if(x.t==='added'&&typeof x.at==='string')bulk[x.at]=(bulk[x.at]||0)+1;\n const ch=hac.data.changes.filter(x=>['added','status','delisted','relisted'].includes(x.t)&&!(x.t==='added'&&bulk[x.at]>=30)).slice(0,8);")
# HAC lists a sub-category under its parent too: show each category name once
swap("const catNames=b.cats.map(s=>hac.data.cats[s]||s).slice(0,6);", "const catNames=[...new Set(b.cats.map(s=>hac.data.cats[s]||s))].slice(0,6);")

base = base[:m.start(1)] + json.dumps(h, ensure_ascii=False) + base[m.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('live-v30.html').write_text(h)
Path('live-v30.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v30 written: index.ts', len(base), 'html', len(h))
