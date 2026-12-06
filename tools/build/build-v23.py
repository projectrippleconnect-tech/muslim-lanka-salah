"""Create v23 from the exact v22 release (release/index-v22.ts).

Adds admin-controlled remote settings (announcement banner, Hijri offset, Discover switch),
a user App settings sheet (Hijri on/off and adjustment, 24-hour clock), offline support on
any HTTPS host (audit M6), and an updated Open Food Facts User-Agent (audit M8).
Every patch is an exact, single-occurrence replacement; the build fails if an anchor moved.
Outputs: release/index.ts (v23), live-v23.html, live-v23.mjs. Rollback: release/index-v22.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v22.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


def swap_ts(old, new):
    global base
    assert base.count(old) == 1, (old[:100], base.count(old))
    base = base.replace(old, new, 1)


# ---------- 1. Remote (admin) settings and user display settings: pure, testable helpers ----------
HELPERS = r'''const REMOTE_DEFAULTS=Object.freeze({announcement:{enabled:false,level:'info',text:{en:'',ta:'',si:''},expires_at:null},hijri:{enabled:true,offset_days:0},discover:{enabled:true}});
function cleanText(x,n){return typeof x==='string'?x.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n):''}
function sanitizeRemote(r){const d=REMOTE_DEFAULTS,o={announcement:{...d.announcement,text:{...d.announcement.text}},hijri:{...d.hijri},discover:{...d.discover}};if(!r||typeof r!=='object'||Array.isArray(r))return o;const a=r.announcement;if(a&&typeof a==='object'){o.announcement.enabled=a.enabled===true;o.announcement.level=a.level==='important'?'important':'info';for(const l of ['en','ta','si'])o.announcement.text[l]=cleanText(a.text?.[l],280);o.announcement.expires_at=typeof a.expires_at==='string'&&Number.isFinite(Date.parse(a.expires_at))?a.expires_at:null}const hj=r.hijri;if(hj&&typeof hj==='object'){o.hijri.enabled=hj.enabled!==false;const n=Number(hj.offset_days);o.hijri.offset_days=Number.isInteger(n)&&n>=-2&&n<=2?n:0}if(r.discover&&typeof r.discover==='object')o.discover.enabled=r.discover.enabled!==false;return o}
function sanitizeDisplay(x){const o={hijri:true,hijriOffset:null,clock24:false};if(x&&typeof x==='object'){o.hijri=x.hijri!==false;const n=Number(x.hijriOffset);o.hijriOffset=x.hijriOffset===null||x.hijriOffset===undefined||x.hijriOffset===''||!Number.isInteger(n)||n<-2||n>2?null:n;o.clock24=x.clock24===true}return o}
function activeAnnouncement(remote,lang,now=Date.now()){const a=remote?.announcement;if(!a||!a.enabled)return null;const text=a.text?.[lang]||a.text?.en||'';if(!text)return null;if(a.expires_at&&!(Date.parse(a.expires_at)>now))return null;return {text,level:a.level==='important'?'important':'info'}}
let mlRemote=sanitizeRemote(null);try{const c=JSON.parse(localStorage.getItem('ml.settings.v1')||'null');if(c)mlRemote=sanitizeRemote(c)}catch{}
'''
swap("let saved={};try{saved=JSON.parse(localStorage.getItem(STORE)||'{}')}catch{}",
     HELPERS + "let saved={};try{saved=JSON.parse(localStorage.getItem(STORE)||'{}')}catch{}")
swap("zoneConfirmed:saved.zoneConfirmed===true}",
     "zoneConfirmed:saved.zoneConfirmed===true,display:sanitizeDisplay(saved.display)}")

# ---------- 2. Hijri date: admin on/off and default offset; user on/off and override ----------
old_hijri = re.search(r"function hijriLabel\(now=new Date\(\)\)\{.*?catch\{return ''\}\}", h).group(0)
swap(old_hijri, r'''function hijriOffset(){const o=state.display?.hijriOffset;return Number.isInteger(o)?o:mlRemote.hijri.offset_days}
function hijriLabel(now=new Date()){if(!mlRemote.hijri.enabled||state.display?.hijri===false)return '';try{const d=new Date(now.getTime()+hijriOffset()*86400000);return new Intl.DateTimeFormat(({en:'en-LK',ta:'ta-LK',si:'si-LK'})[state.lang],{calendar:'islamic-civil',timeZone:'Asia/Colombo',day:'numeric',month:'long',year:'numeric'}).format(d)+' · '+u('hijriNote');}catch{return ''}}''')

# ---------- 3. 24-hour clock (user setting) ----------
swap("hour12:true}).format(t).toUpperCase()}", "hour12:!state.display?.clock24}).format(t).toUpperCase()}")

swap("const clock=safeElement('span','prayer-clock',format12(m.today?.times?.[p]));", "const clock=safeElement('span','prayer-clock',clockText(m.today?.times?.[p]));")
swap("function hijriOffset(){", "function clockText(hm){return state.display?.clock24&&validTime(hm)?hm:format12(hm)}\nfunction hijriOffset(){")

# ---------- 4. Announcement banner and Discover switch ----------
swap('<section class="tab-view active" id="todayTab" aria-labelledby="todayTabLabel">',
     '<section class="tab-view active" id="todayTab" aria-labelledby="todayTabLabel"><div id="announcement" class="announcement" role="status" hidden></div>')
swap('.hijri{font-size:11px;', '[hidden]{display:none!important}.announcement{margin:0 0 10px;padding:10px 12px;border-radius:12px;background:#eef6f1;border-left:4px solid #145a4c;color:#20453a;font-size:13px;line-height:1.45;white-space:pre-line}.announcement.important{background:#fff6e0;border-left-color:#c08a1e;color:#4d3a10;font-weight:600}.toggle-line{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid #edf1ed;font-size:14px}.toggle-line input{width:22px;height:22px}.hijri{font-size:11px;')
swap("function paintNew(){", r'''function paintRemote(){const el=$('announcement');if(el){const a=activeAnnouncement(mlRemote,state.lang);el.hidden=!a;el.className='announcement'+(a&&a.level==='important'?' important':'');el.textContent=a?a.text:''}const on=mlRemote.discover.enabled;document.querySelectorAll('[data-tab="discover"]').forEach(b=>b.hidden=!on);const hl=$('halalLink');if(hl)hl.hidden=!on;if(!on&&$('discoverTab')?.classList.contains('active'))selectTab('today')}
async function loadRemoteSettings(){if(!/^https?:$/.test(location.protocol)||location.hostname==='appassets.androidplatform.net')return;try{const r=await fetch('?api=settings',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(6000)});if(!r.ok)return;const j=await r.json();if(!j||typeof j.settings!=='object'||j.settings===null)return;mlRemote=sanitizeRemote(j.settings);try{localStorage.setItem('ml.settings.v1',JSON.stringify(mlRemote))}catch{}paint()}catch{}}
function paintNew(){paintRemote();''')
swap("paint();tick();initLive();setInterval(tick,1000);",
     "paint();tick();initLive();setInterval(tick,1000);loadRemoteSettings();setInterval(()=>{if(!document.hidden)loadRemoteSettings()},900000);")

# ---------- 5. User App settings sheet (built with safe DOM, no innerHTML) ----------
swap('<span>›</span></button></div><div class="hac-card">',
     '<span>›</span></button><button id="moreDisplay"><span class="more-icon">☾</span><span><strong data-ui="displayTitle">App settings</strong><small data-ui="displaySub">Hijri date and time format</small></span><span>›</span></button></div><div class="hac-card">')
swap("$('moreLanguage').onclick=openLanguage;", r"""$('moreLanguage').onclick=openLanguage;$('moreDisplay').onclick=openDisplay;""")
OPEN_DISPLAY = r'''function openDisplay(){const box=safeElement('div'),d={...state.display};const line=(label,input)=>{const l=safeElement('label','toggle-line');l.append(safeElement('span','',label),input);return l};
const hj=document.createElement('input');hj.type='checkbox';hj.checked=d.hijri!==false;hj.id='displayHijri';
const off=document.createElement('select');off.id='displayHijriOffset';const auto=safeElement('option','',u('hijriAuto')+' ('+(mlRemote.hijri.offset_days>0?'+':'')+mlRemote.hijri.offset_days+')');auto.value='';off.append(auto);for(const n of [-2,-1,0,1,2]){const o=safeElement('option','',(n>0?'+':'')+n+' '+u('days'));o.value=String(n);off.append(o)}off.value=Number.isInteger(d.hijriOffset)?String(d.hijriOffset):'';
const c24=document.createElement('input');c24.type='checkbox';c24.checked=d.clock24===true;c24.id='displayClock24';
const save=safeElement('button','primary-button',u('saveSettings'));save.type='button';
if(!mlRemote.hijri.enabled){hj.disabled=true;off.disabled=true}
box.append(line(u('showHijri'),hj),line(u('hijriAdjust'),off),safeElement('p','settings-intro',u('hijriHelp')),line(u('clock24'),c24),save);
save.onclick=()=>{state.display=sanitizeDisplay({hijri:hj.checked,hijriOffset:off.value===''?null:Number(off.value),clock24:c24.checked});persist();paint();closeSheet();toast(u('settingsSaved'))};
openSheet(u('displayTitle'),box)}
'''
swap("function openLanguage(){", OPEN_DISPLAY + "function openLanguage(){")

# ---------- 6. New UI strings (en/ta/si). Tamil and Sinhala need native-speaker review. ----------
WORDS = {
 'en': dict(displayTitle="App settings", displaySub="Hijri date and time format", showHijri="Show Hijri date", hijriAdjust="Hijri date adjustment", hijriAuto="Automatic", days="days", clock24="Use 24-hour time", saveSettings="Save settings", settingsSaved="Settings saved", hijriHelp="Moon sighting in Sri Lanka can differ from the calculated calendar. Adjust by up to two days, or keep Automatic to follow the Muslim Lanka setting."),
 'ta': dict(displayTitle="செயலி அமைப்புகள்", displaySub="ஹிஜ்ரி தேதி மற்றும் நேர வடிவம்", showHijri="ஹிஜ்ரி தேதியைக் காட்டு", hijriAdjust="ஹிஜ்ரி தேதி சரிசெய்தல்", hijriAuto="தானியங்கு", days="நாட்கள்", clock24="24 மணி நேர வடிவம்", saveSettings="அமைப்புகளைச் சேமி", settingsSaved="அமைப்புகள் சேமிக்கப்பட்டன", hijriHelp="இலங்கையில் பிறை பார்த்தல் கணக்கிடப்பட்ட நாட்காட்டியிலிருந்து மாறுபடலாம். இரண்டு நாட்கள் வரை சரிசெய்யலாம் அல்லது Muslim Lanka அமைப்பைப் பின்பற்ற தானியங்கு என வைத்திருக்கலாம்."),
 'si': dict(displayTitle="යෙදුම් සැකසුම්", displaySub="හිජ්රි දිනය සහ වේලා ආකෘතිය", showHijri="හිජ්රි දිනය පෙන්වන්න", hijriAdjust="හිජ්රි දින සකස් කිරීම", hijriAuto="ස්වයංක්‍රීය", days="දින", clock24="පැය 24 වේලාව භාවිත කරන්න", saveSettings="සැකසුම් සුරකින්න", settingsSaved="සැකසුම් සුරකින ලදී", hijriHelp="ශ්‍රී ලංකාවේ සඳ බැලීම ගණනය කළ දින දර්ශනයෙන් වෙනස් විය හැක. දින දෙකක් දක්වා සකස් කරන්න, නැතහොත් Muslim Lanka සැකසුම අනුගමනය කිරීමට ස්වයංක්‍රීය ලෙස තබන්න."),
}
ui_start = h.index('const UI={')
for lang in ['en', 'ta', 'si']:
    key = '\n' if False else None
    i = h.index(lang + ':{', ui_start)
    j = h.index('hijriNote:', i)
    k = h.index('"', h.index('"', j) + 1) + 1  # end of the hijriNote string value
    extra = ''.join(',%s:%s' % (n, json.dumps(v, ensure_ascii=False)) for n, v in WORDS[lang].items())
    h = h[:k] + extra + h[k:]

# ---------- 7. Offline mode on any HTTPS host, not only *.vercel.app (audit M6) ----------
swap("location.hostname.endsWith('vercel.app')", "location.hostname!=='appassets.androidplatform.net'")

# ---------- 8. Backend: public, cacheable, sanitized settings endpoint ----------
SETTINGS_TS = r'''const SETTINGS_DEFAULTS={announcement:{enabled:false,level:"info",text:{en:"",ta:"",si:""},expires_at:null},hijri:{enabled:true,offset_days:0},discover:{enabled:true}};
function settingsText(x){return typeof x==="string"?x.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,280):""}
function sanitizeSettings(r){const o=JSON.parse(JSON.stringify(SETTINGS_DEFAULTS));if(!r||typeof r!=="object")return o;const a=r.announcement;if(a&&typeof a==="object"){o.announcement.enabled=a.enabled===true;o.announcement.level=a.level==="important"?"important":"info";for(const l of ["en","ta","si"])o.announcement.text[l]=settingsText(a.text?.[l]);o.announcement.expires_at=typeof a.expires_at==="string"&&Number.isFinite(Date.parse(a.expires_at))?new Date(a.expires_at).toISOString():null;}const hj=r.hijri;if(hj&&typeof hj==="object"){o.hijri.enabled=hj.enabled!==false;const n=Number(hj.offset_days);o.hijri.offset_days=Number.isInteger(n)&&n>=-2&&n<=2?n:0;}if(r.discover&&typeof r.discover==="object")o.discover.enabled=r.discover.enabled!==false;return o;}
async function publicSettings(){try{const rows=await query("app_settings","key,value,updated_at","key.asc");const asOf=rows.map(x=>x.updated_at).filter(x=>typeof x==="string").sort().pop()||null;return {settings:sanitizeSettings(Object.fromEntries(rows.filter(x=>x&&typeof x.key==="string").map(x=>[x.key,x.value]))),source:"database",as_of:asOf};}catch{return {settings:sanitizeSettings(null),source:"defaults",as_of:null};}}
'''
swap_ts("Deno.serve(async req=>{", SETTINGS_TS + "Deno.serve(async req=>{")
swap_ts(' if(u.searchParams.get("api")==="status"){',
        ''' if(u.searchParams.get("api")==="settings"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only settings"},405);
  const s=await publicSettings();
  return new Response(req.method==="HEAD"?null:JSON.stringify(s),{headers:{...payloadHeaders,"cache-control":"public,max-age=60,stale-while-revalidate=300"}});
 }
 if(u.searchParams.get("api")==="status"){''')
swap_ts('"User-Agent":"MuslimLanka/0.16 (https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-web)"',
        '"User-Agent":"MuslimLanka/23 (+https://muslim-lanka-live.vercel.app)"')

# ---------- write outputs ----------
# Re-locate the embedded HTML: earlier TS patches (e.g. the User-Agent above it) shift offsets.
m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1)), 'embedded HTML changed unexpectedly'
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v23.html').write_text(h)
Path('app/snapshots/live-v23.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v23 written: index.ts', len(base), 'html', len(h))
