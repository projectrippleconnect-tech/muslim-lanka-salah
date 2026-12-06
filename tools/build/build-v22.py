"""Create v22 from the exact v21 baseline: enforce fresh, valid GPS and useful zone-review prompts."""
from pathlib import Path
import json,re
base=Path('release/v21-rollback.ts').read_text()
m=re.search(r'const salahHtml=(".*");\n',base)
h=json.loads(m.group(1))
def swap(old,new):
 global h
 assert h.count(old)==1, (old[:120],h.count(old))
 h=h.replace(old,new,1)
# Explicit freshness validation on the actual browser fix timestamp (not callback receipt time).
old='function reading(){const z=ZONES[state.zone-1],pos=live.pos;'
swap(old,'''const GPS_MAX_AGE=300000;
function validFix(pos,now=Date.now()){return Boolean(pos&&Number.isFinite(pos.lat)&&pos.lat>=-90&&pos.lat<=90&&Number.isFinite(pos.lon)&&pos.lon>=-180&&pos.lon<=180&&Number.isFinite(pos.accuracy)&&pos.accuracy>=0&&Number.isFinite(pos.at)&&pos.at<=now+5000&&now-pos.at<=GPS_MAX_AGE)}
function usablePosition(now=Date.now()){return !live.pause&&validFix(live.pos,now)?live.pos:null}
function fixFromEvent(p,now=Date.now()){const c=p?.coords;if(!c)return null;const pos={lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,at:p.timestamp};return validFix(pos,now)?pos:null}
function suggestedZone(pos=usablePosition()){return pos&&pos.accuracy<=1000&&pos.lat>=5.7&&pos.lat<=10.1&&pos.lon>=79.5&&pos.lon<=82.2?nearestZone(pos.lat,pos.lon).zone:null}
function expireLocation(){if(live.pos&&!usablePosition()){live.pos=null;live.geo='error';try{window.SalahNative?.clearLocation()}catch{}return true}return false}
function reading(){const z=ZONES[state.zone-1],pos=usablePosition();''')
swap('fresh=Date.now()-live.headingAt<12000&&!live.tilted;','fresh=Date.now()-live.headingAt>=0&&Date.now()-live.headingAt<12000&&!live.tilted;')
swap("function updateCompass(){const r=reading();",'''const compassHints={
en:{gps:'Location accuracy too low for alignment',sensor:'Compass accuracy low · calibrate',zone:'Location suggests Zone',review:'review your prayer zone'},
ta:{gps:'கிப்லா திசைக்கு இருப்பிடத் துல்லியம் போதவில்லை',sensor:'திசைகாட்டி துல்லியம் குறைவு · அளவுத்திருத்தம் செய்யவும்',zone:'இருப்பிடம் பரிந்துரைக்கும் வலயம்',review:'தொழுகை வலயத்தைச் சரிபார்க்கவும்'},
si:{gps:'කිබ්ලා දිශාවට ස්ථාන නිරවද්‍යතාව ප්‍රමාණවත් නැත',sensor:'මාලිමා නිරවද්‍යතාව අඩුයි · ක්‍රමාංකනය කරන්න',zone:'ස්ථානය යෝජනා කරන කලාපය',review:'යාච්ඤා කලාපය පරීක්ෂා කරන්න'}};
function updateCompass(){expireLocation();const r=reading(),hint=compassHints[state.lang]||compassHints.en;''')
swap("!r.personal?u('noGpsDirection'):Math.abs(r.angle)<=5?u('aligned')", "!r.personal?u('noGpsDirection'):live.pos.accuracy>1000?hint.gps:!live.quality?hint.sensor:Math.abs(r.angle)<=5?u('aligned')")
swap("if(live.pos&&!state.zoneConfirmed)$('gpsState').textContent=u('locationReady')+' · Zone '+String(state.zone).padStart(2,'0')+' · '+u('chooseZone');if(live.pos&&document.querySelector('#zoneHint')&&!state.zoneConfirmed){const z=nearestZone(live.pos.lat,live.pos.lon);$('zoneHint').textContent=u('citySuggestion')+': '+ZONES[z.zone-1][0]+' · '+u('zoneConfirm');}",'''const suggested=suggestedZone();if(suggested!==null&&(!state.zoneConfirmed||suggested!==state.zone))$('gpsState').textContent=u('locationReady')+' · '+hint.zone+' '+String(suggested).padStart(2,'0')+' · '+hint.review;
 const zoneHint=$('zoneHint');if(zoneHint)zoneHint.textContent=suggested===null?u('zoneConfirm'):u('citySuggestion')+': '+ZONES[suggested-1][0]+' · '+u('zoneConfirm');''')
swap("const c=p.coords;if(!Number.isFinite(c.latitude)||!Number.isFinite(c.longitude)||!Number.isFinite(c.accuracy)||c.accuracy<0)return;live.pos={lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,at:Date.now()};live.geo='ready';if(!state.zoneConfirmed&&c.accuracy<=1000&&c.latitude>=5.7&&c.latitude<=10.1&&c.longitude>=79.5&&c.longitude<=82.2){const preview=nearestZone(c.latitude,c.longitude);if(preview.zone!==state.zone){state.zone=preview.zone;paint()}}",'''const pos=fixFromEvent(p);if(!pos)return;live.pos=pos;live.geo='ready';const preview=suggestedZone(pos);if(!state.zoneConfirmed&&preview!==null&&preview!==state.zone){state.zone=preview;paint()}''')
swap("if(e.code===1){stopGps();live.pos=null;live.geo='denied'}else{live.geo='error';if(!live.pos||Date.now()-live.pos.at>300000)live.pos=null}", "if(e.code===1){stopGps();live.pos=null;live.geo='denied'}else{live.geo='error';expireLocation()}")
# Clear location and alignment on backgrounding, then request again when the foreground returns.
swap("if(document.hidden){stopGps();detachOrientation()}else", "if(document.hidden){stopGps();live.pos=null;live.aligned=false;detachOrientation()}else")
swap("window.addEventListener('pagehide',()=>{stopGps();detachOrientation()})", "window.addEventListener('pagehide',()=>{stopGps();live.pos=null;live.aligned=false;detachOrientation()})")
swap("if(live.pos&&Date.now()-live.pos.at>300000){live.pos=null;live.geo='error'}updateCompass()", "expireLocation();updateCompass()")
swap("const hint=safeElement('p','settings-intro',u('zoneConfirm'));hint.id='zoneHint';", "const hint=safeElement('p','settings-intro',u('zoneConfirm'));hint.id='zoneHint';const suggested=suggestedZone();if(suggested!==null)$('zoneSelect').value=String(suggested);")
# Avoid trusting approximate or outdated fixes even if a nearby view is invoked immediately.
swap("const status=$('mosqueStatus'),p=live.pos,words=", "const status=$('mosqueStatus'),p=usablePosition(),words=")
swap("function onOrientation(e){if(document.hidden)return;const result=", "function onOrientation(e){if(document.hidden)return;const result=") # exact assertion
swap("if(!result)return;live.tilted=result.tilted;", "if(!result)return;const now=Date.now();if(!result.tilted&&live.tilted===false&&live.quality===result.quality&&now-live.headingAt<100&&now>=live.headingAt)return;live.tilted=result.tilted;")
# Extend service-worker marker (the app may open old cached v21 while offline, which is safe).
h=h.replace('muslim-lanka-salah-public-v4','muslim-lanka-salah-public-v5')
h=h.replace("body.includes('const RAMADAN_REFERENCE=')","body.includes('const RAMADAN_REFERENCE=')&&body.includes('function fixFromEvent(')")
base=base[:m.start(1)]+json.dumps(h,ensure_ascii=False)+base[m.end(1):]
sw=Path('app/service-worker/prayer-sw-v21.js').read_text()
new=sw.replace('muslim-lanka-salah-public-v4','muslim-lanka-salah-public-v5').replace("html.includes('const RAMADAN_REFERENCE=')","html.includes('const RAMADAN_REFERENCE=')&&html.includes('function fixFromEvent(')")
assert json.dumps(sw,ensure_ascii=False) in base
base=base.replace(json.dumps(sw,ensure_ascii=False),json.dumps(new,ensure_ascii=False),1)
Path('app/service-worker/prayer-sw-v22.js').write_text(new)
Path('release/index-v22.ts').write_text(base)
Path('app/snapshots/live-v22.html').write_text(h)
Path('app/snapshots/live-v22.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>',h,re.S)[-1])
print('v22 generated',len(base))
