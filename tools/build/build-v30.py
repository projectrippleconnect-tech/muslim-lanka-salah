"""Create v30 from the exact v29 release (release/index-v29.ts): "My Fajr", phase 1 of Rijal Al-Fajr.

Owner decision 2026-12-06: build Rijal Al-Fajr in phases, simplicity first. Phase 1 is personal and login-free:
  * A small "My Fajr" card at the end of the Today tab, under the prayer times (which do not move):
      - "Did you pray Fajr today?"  [At masjid] [At home]  (one tap; "Undo" afterwards)
      - streak and total, shown only once there is something to show
      - start a 7, 30 or 40 day challenge; progress bar "12 of 40 days"
      - a missed day never erases progress: challenges count days prayed, not an unbroken run
      - "Fajr reminder" opens the existing reminder settings (no second reminder system)
  * Self-reported and saved on this phone only (localStorage key ml.fajr.v1). Nothing is sent to any server.
    No accounts, no GPS, no masjids, no prizes, no rankings, no sharing.
  * Owner switch: app_settings key "fajr" = {"enabled": false} hides the card. A missing key means "on",
    so this release works before or after migration 20261206125023_app_settings_fajr_switch.sql.
Server: ?api=settings also returns fajr:{enabled}. Nothing else on the server changes.
Rollback: release/index-v29.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v29.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


def sswap(old, new):
    global base
    assert base.count(old) == 1, (old[:100], base.count(old))
    base = base.replace(old, new, 1)


# ---------------------------------------------------------------- markup: the card sits at the end of Today, under the prayer times
# (prayer times stay exactly where they were: the core app comes first)
CARD = (
    '<div class="fajr-card" id="fajrCard" role="region" aria-labelledby="fajrTitle">'
    '<div class="fajr-top"><span class="fajr-title" id="fajrTitle" data-ui="fjTitle">My Fajr</span><span class="fajr-stats" id="fajrStats"></span></div>'
    '<div id="fajrAsk"><p class="fajr-q" data-ui="fjAsk">Did you pray Fajr today?</p>'
    '<div class="fajr-btns"><button type="button" class="fajr-btn" id="fajrMasjid" data-ui="fjMasjid">At masjid</button>'
    '<button type="button" class="fajr-btn fajr-btn2" id="fajrHome" data-ui="fjHome">At home</button></div></div>'
    '<div class="fajr-done" id="fajrDone" hidden><p class="fajr-ok" id="fajrOk"></p><button type="button" class="fajr-link" id="fajrUndo" data-ui="fjUndo">Undo</button></div>'
    '<p class="fajr-msg" id="fajrMsg" hidden></p>'
    '<div class="fajr-ch" id="fajrCh"></div>'
    '<div class="fajr-foot"><button type="button" class="fajr-link" id="fajrRemind"><span data-ui="fjReminder">Fajr reminder</span> ›</button></div>'
    '</div>'
)
END_TODAY = '<p class="additional-note" id="additionalNote"></p></details></section>'
swap(END_TODAY, END_TODAY[:-len('</section>')] + CARD + '</section>')

# ---------------------------------------------------------------- CSS
CSS = (
    '.fajr-card{flex:none;margin-top:14px;padding:11px 14px 6px;background:#fff;border:1px solid #e0e9e1;border-radius:18px;box-shadow:0 5px 14px #284c3710}'
    '.fajr-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}'
    '.fajr-title{font-size:10px;font-weight:850;letter-spacing:1.4px;color:#61766a;text-transform:uppercase}'
    '.fajr-stats{font-size:11.5px;color:#3d775d;font-weight:760;text-align:right}'
    '.fajr-q{margin:5px 0 8px;font-size:15px;font-weight:770;color:#223a33}'
    '.fajr-btns{display:flex;gap:8px}'
    '.fajr-btn{flex:1;min-height:46px;border:0;border-radius:13px;background:#194c3e;color:#fff;font-weight:790;font-size:15px}'
    '.fajr-btn2{background:#e4efe6;color:#194c3e}'
    '.fajr-done{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:7px 0 2px}'
    '.fajr-ok{margin:0;font-size:15px;font-weight:770;color:#14563b}'
    '.fajr-link{border:0;background:none;color:#3d775d;font-weight:780;font-size:12.5px;padding:8px 2px;min-height:36px}'
    '.fajr-msg{margin:7px 0 0;font-size:12.5px;color:#5e7869}'
    '.fajr-ch{margin-top:9px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12.5px;color:#61766a}'
    '.fajr-ch:empty{display:none}'
    '.fajr-bar{flex:1;min-width:120px;height:8px;border-radius:9px;background:#e9efe9;overflow:hidden}'
    '.fajr-bar>i{display:block;height:100%;background:#3b8a63;border-radius:9px}'
    '.fajr-prog{font-weight:760;color:#194c3e}'
    '.fajr-win{font-weight:770;color:#14563b;flex-basis:100%}'
    '.fajr-label{flex-basis:100%}.fajr-chip{flex:1;border:1px solid #cfe0d4;background:#fff;color:#194c3e;border-radius:999px;padding:6px 14px;font-weight:790;font-size:13px;min-height:36px}'
    '.fajr-foot{display:flex;justify-content:flex-end}'
)
swap('.osm-credit{', CSS + '.osm-credit{')

# ---------------------------------------------------------------- owner switch ("fajr"), default on
swap("photos:{enabled:false}});", "photos:{enabled:false},fajr:{enabled:true}});")
swap("photos:{...d.photos}};", "photos:{...d.photos},fajr:{...d.fajr}};")
swap("if(r.photos&&typeof r.photos==='object')o.photos={enabled:r.photos.enabled===true};",
     "if(r.photos&&typeof r.photos==='object')o.photos={enabled:r.photos.enabled===true};if(r.fajr&&typeof r.fajr==='object')o.fajr.enabled=r.fajr.enabled!==false;")

# ---------------------------------------------------------------- behaviour
swap("function paint(){paintNew();hacPaint();}", "function paint(){paintNew();hacPaint();fjPaint();}")
swap("function tick(){tickNew();}", "function tick(){tickNew();fjNewDay();}")
swap("$('moreReminders').onclick=()=>openReminders();",
     "$('moreReminders').onclick=()=>openReminders();$('fajrMasjid').onclick=()=>fjMark('m');$('fajrHome').onclick=()=>fjMark('h');$('fajrUndo').onclick=fjUndo;$('fajrRemind').onclick=()=>openReminders('fajr');")

STRINGS = {
    'en': dict(
        fjTitle='My Fajr', fjAsk='Did you pray Fajr today?', fjMasjid='At masjid', fjHome='At home',
        fjDoneMasjid='Fajr prayed today · at masjid', fjDoneHome='Fajr prayed today · at home', fjUndo='Undo',
        fjStats='{s}-day streak · {t} total', fjTotal='{t} total', fjStart='Start a challenge', fjDays='{n} days',
        fjProgress='{p} of {n} days', fjComplete='{n}-day challenge complete. May Allah accept it.', fjAgain='Start another',
        fjMissed='Missed a day? Your total still counts. Start again today.', fjReminder='Fajr reminder'),
    'ta': dict(
        fjTitle='என் ஃபஜ்ர்', fjAsk='இன்று ஃபஜ்ர் தொழுதீர்களா?', fjMasjid='பள்ளிவாசலில்', fjHome='வீட்டில்',
        fjDoneMasjid='இன்று ஃபஜ்ர் தொழுதீர்கள் · பள்ளிவாசலில்', fjDoneHome='இன்று ஃபஜ்ர் தொழுதீர்கள் · வீட்டில்', fjUndo='செயல்தவிர்',
        fjStats='தொடர்ச்சியாக {s} நாள் · மொத்தம் {t}', fjTotal='மொத்தம் {t}', fjStart='ஒரு சவாலைத் தொடங்குங்கள்', fjDays='{n} நாட்கள்',
        fjProgress='{n} நாட்களில் {p}', fjComplete='{n} நாள் சவால் நிறைவடைந்தது. அல்லாஹ் ஏற்றுக்கொள்வானாக.', fjAgain='இன்னொன்றைத் தொடங்கு',
        fjMissed='ஒரு நாள் தவறியதா? உங்கள் மொத்தம் அப்படியே இருக்கும். இன்றே மீண்டும் தொடங்குங்கள்.', fjReminder='ஃபஜ்ர் நினைவூட்டல்'),
    'si': dict(
        fjTitle='මගේ ෆජ්ර්', fjAsk='අද ෆජ්ර් සලාතය ඉටු කළාද?', fjMasjid='පල්ලියේ', fjHome='නිවසේ',
        fjDoneMasjid='අද ෆජ්ර් ඉටු කළා · පල්ලියේ', fjDoneHome='අද ෆජ්ර් ඉටු කළා · නිවසේ', fjUndo='අහෝසි කරන්න',
        fjStats='අඛණ්ඩ දින {s} · මුළු {t}', fjTotal='මුළු {t}', fjStart='අභියෝගයක් අරඹන්න', fjDays='දින {n}',
        fjProgress='දින {n}න් {p}', fjComplete='දින {n} අභියෝගය සම්පූර්ණයි. අල්ලාහ් එය පිළිගනීවා.', fjAgain='තවත් එකක් අරඹන්න',
        fjMissed='දිනයක් මඟ හැරුණාද? ඔබේ මුළු ගණන එලෙසම පවතී. අදම නැවත අරඹන්න.', fjReminder='ෆජ්ර් සිහිකැඳවීම'),
}
assert set(STRINGS['en']) == set(STRINGS['ta']) == set(STRINGS['si'])

FJ_JS = r"""
// ---- v30: My Fajr (Rijal Al-Fajr phase 1): personal, self-reported, saved on this phone only, never sent anywhere ----
Object.assign(UI.en,__EN__);Object.assign(UI.ta,__TA__);Object.assign(UI.si,__SI__);
var fjDay='';
function fjFmt(k,vars){let s=u(k);for(const [a,b] of Object.entries(vars||{}))s=s.split('{'+a+'}').join(String(b));return s}
function fjClean(d){const o={v:1,days:{},ch:null};if(!d||typeof d!=='object'||Array.isArray(d))return o;
 if(d.days&&typeof d.days==='object')for(const [k,v] of Object.entries(d.days))if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&(v==='m'||v==='h'))o.days[k]=v;
 if(d.ch&&typeof d.ch==='object'&&[7,30,40].includes(d.ch.len)&&/^\d{4}-\d{2}-\d{2}$/.test(d.ch.start))o.ch={len:d.ch.len,start:d.ch.start};return o}
function fjRead(){try{return fjClean(JSON.parse(localStorage.getItem('ml.fajr.v1')||'null'))}catch{return fjClean(null)}}
function fjWrite(d){try{localStorage.setItem('ml.fajr.v1',JSON.stringify(fjClean(d)));return true}catch{toast('Could not save on this phone');return false}}
function fjShift(k,n){const [y,m,d]=k.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10)}
function fjStats(d,today){let total=0,inCh=0;for(const k of Object.keys(d.days)){if(k>today)continue;total++;if(d.ch&&k>=d.ch.start)inCh++}
 let streak=0,k=d.days[today]?today:fjShift(today,-1);while(d.days[k]){streak++;k=fjShift(k,-1)}
 return {total,streak,inCh,today:d.days[today]||null,missed:!d.days[today]&&total>0&&!d.days[fjShift(today,-1)]}}
function fjMark(where){const d=fjRead();d.days[localDateKey()]=where;fjWrite(d);fjPaint()}
function fjUndo(){const d=fjRead();delete d.days[localDateKey()];fjWrite(d);fjPaint()}
function fjStart(n){const d=fjRead();d.ch={len:n,start:localDateKey()};fjWrite(d);fjPaint()}
function fjEndDone(){const d=fjRead();d.ch=null;fjWrite(d);fjPaint()}
function fjNewDay(){if(fjDay&&fjDay!==localDateKey())fjPaint()}
function fjPaint(){const card=$('fajrCard');if(!card)return;const on=mlRemote.fajr?.enabled!==false;card.hidden=!on;if(!on)return;
 const today=localDateKey(),d=fjRead(),st=fjStats(d,today);fjDay=today;
 $('fajrStats').textContent=st.streak>1?fjFmt('fjStats',{s:st.streak,t:st.total}):st.total?fjFmt('fjTotal',{t:st.total}):'';
 $('fajrAsk').hidden=!!st.today;$('fajrDone').hidden=!st.today;
 $('fajrOk').textContent=st.today?'✓ '+u(st.today==='m'?'fjDoneMasjid':'fjDoneHome'):'';
 const msg=$('fajrMsg');msg.textContent=st.missed?u('fjMissed'):'';msg.hidden=!st.missed;
 const ch=$('fajrCh');ch.replaceChildren();
 if(d.ch){const p=Math.min(st.inCh,d.ch.len);
  if(p>=d.ch.len){const again=safeElement('button','fajr-link',u('fjAgain'));again.type='button';again.id='fajrAgain';again.onclick=fjEndDone;ch.append(safeElement('span','fajr-win','✓ '+fjFmt('fjComplete',{n:d.ch.len})),again)}
  else{const bar=safeElement('div','fajr-bar');bar.setAttribute('role','progressbar');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(d.ch.len));bar.setAttribute('aria-valuenow',String(p));
   const fill=document.createElement('i');fill.style.width=(p/d.ch.len*100).toFixed(1)+'%';bar.append(fill);ch.append(bar,safeElement('span','fajr-prog',fjFmt('fjProgress',{p,n:d.ch.len})))}}
 else{ch.append(safeElement('span','fajr-label',u('fjStart')));for(const n of [7,30,40]){const c=safeElement('button','fajr-chip',fjFmt('fjDays',{n}));c.type='button';c.dataset.len=String(n);c.onclick=()=>fjStart(n);ch.append(c)}}}
"""
FJ_JS = (FJ_JS.replace('__EN__', json.dumps(STRINGS['en'], ensure_ascii=False))
              .replace('__TA__', json.dumps(STRINGS['ta'], ensure_ascii=False))
              .replace('__SI__', json.dumps(STRINGS['si'], ensure_ascii=False)))
NAV = "document.querySelectorAll('.nav-button').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));"
swap(NAV, FJ_JS + NAV)

# ---------------------------------------------------------------- server: ?api=settings also reports the fajr switch
sswap('photos:{enabled:!(raw.photos&&typeof raw.photos==="object"&&raw.photos.enabled===false)}}',
      'photos:{enabled:!(raw.photos&&typeof raw.photos==="object"&&raw.photos.enabled===false)},fajr:{enabled:!(raw.fajr&&typeof raw.fajr==="object"&&raw.fajr.enabled===false)}}')
sswap('maps:mapsSetting(),photos:{enabled:true}},source:"defaults"', 'maps:mapsSetting(),photos:{enabled:true},fajr:{enabled:true}},source:"defaults"')

# ---------------------------------------------------------------- write
m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1))
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v30.html').write_text(h)
Path('app/snapshots/live-v30.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v30 written: index.ts', len(base), 'html', len(h))
