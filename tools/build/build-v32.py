"""Create v32 from the exact v31 release (release/index-v31.ts): a Rijal Al-Fajr tab and a compact Today screen.

Owner request 2026-12-06:
  * Add Rijal Al-Fajr as its own tab in the bottom bar (Today · Nearby · Discover · Fajr). The tracker page
    that opened as a sheet in v31 now lives in that tab, with the day's "Mark Fajr as completed" at the top.
    "Open tracker" on the Today card and Discover > Your space > Rijal Al-Fajr open the tab.
  * Make the next-prayer card on Today much smaller (prayer, time and countdown in two short lines, the zone line
    below; its ring and Qibla button go because the sticky bar above shows the same and opens Qibla), and tighten
    the spacing, so all six prayer times show at a glance when the app opens. On short screens (690px or
    less) the card is hidden: the sticky bar already shows the next prayer and its countdown.
  * Smoother feel: tabs fade in, buttons respond to presses, the progress bar animates. All motion is off
    for people who ask their phone for reduced motion.
  * "Prayer page saved for offline use" no longer sits permanently above Today (it pushed the times down): online
    it floats for 4 seconds and goes; offline it stays, because then it matters.
  * Fix: on narrow or large-text phones the "At the masjid / Elsewhere" chips wrapped unevenly; they now sit
    in one even row under their label.
Nothing changes on the server or in storage (ml.fajr.v1 stays as in v31). Rollback: release/index-v31.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v31.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


# ---------------------------------------------------------------- markup: the Fajr tab and its bottom-bar button
swap('</main>', '<section class="tab-view" id="fajrTab" aria-labelledby="fajrTabTitle"><div class="section-header fjt-header">'
     '<p class="eyebrow" data-ui="fjTitle">Rijal Al-Fajr</p><h1 id="fajrTabTitle" lang="ar" dir="rtl">رجال الفجر</h1></div>'
     '<div id="fajrTabBody"></div></section></main>')
NAV_END = '<span data-i18n="discoverNav">Discover</span></button></nav>'
swap(NAV_END, '<span data-i18n="discoverNav">Discover</span></button>'
     '<button class="nav-button" data-tab="fajr" aria-label="Rijal Al-Fajr"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="22" height="22">'
     '<path d="M19.5 14.2A7.8 7.8 0 1 1 9.8 4.5a6.2 6.2 0 0 0 9.7 9.7z"/><path d="M17 3.5v3M15.5 5h3"/></svg><span data-ui="fjNav">Fajr</span></button></nav>')

# ---------------------------------------------------------------- CSS: compact Today, tab layout, motion (appended last so it wins)
CSS = (
    # compact next-prayer card
    '#todayTab .hero{min-height:0;max-height:none;flex:none;border-radius:18px}'
    '#todayTab .hero-pattern{width:170px;height:170px;right:-58px;top:-74px}'
    '#todayTab .hero-inner{display:grid;grid-template-columns:1fr auto;grid-template-areas:"top ring" "mid ring" "foot foot";align-items:center;column-gap:12px;row-gap:1px;padding:10px 14px 7px;height:auto}'
    '#todayTab .hero-top{grid-area:top}#todayTab .hero-qibla{display:none}'
    '#todayTab .hero-middle{display:contents}'
    '#todayTab .hero-copy{grid-area:mid;display:flex;align-items:baseline;flex-wrap:wrap;column-gap:8px;min-width:0}'
    '#todayTab .hero h2{font-size:23px;line-height:1.2;margin:0;letter-spacing:-.4px}'
    '#todayTab .hero-time{font-size:23px;line-height:1.2;letter-spacing:-.4px}'
    '#todayTab .hero-tomorrow{margin:0;font-size:11px}#todayTab .hero-tomorrow:empty{display:none}'
    '#todayTab .countdown-wrap{grid-area:ring;width:auto;height:auto;align-self:center;text-align:right}#todayTab .countdown-wrap svg{display:none}'
    '#todayTab .countdown-core{max-width:none}#todayTab .countdown-core span{font-size:8.5px;letter-spacing:.8px;margin-bottom:2px}'
    '#todayTab .countdown-wrap strong{font-size:17px;letter-spacing:.3px}'
    '#todayTab .hero-footer{grid-area:foot;margin-top:6px;padding-top:5px;min-height:0;font-size:10.5px;line-height:1.25}'
    '#todayTab .hero-footer button{height:24px;min-width:30px;font-size:14px}'
    # tighter spacing above the prayer times
    '#todayTab .topline{padding:6px 0 8px;min-height:0}#todayTab .gps-state{margin-bottom:8px}'
    '#todayTab .hijri{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#todayTab .topline>div:first-child{min-width:0}'
    '#todayTab .location-pill{white-space:nowrap}'
    '#todayTab .table-head{padding:9px 2px 6px}'
    '#todayTab .prayer-row{height:clamp(39px,5.7dvh,50px);min-height:39px}'
    '@media(max-height:690px){#todayTab .hero{display:none}}'
    '#offlineIndicator.ml-float{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 152px);transform:translateX(-50%);z-index:30;border:1px solid #d6e3d9;border-radius:999px;box-shadow:0 6px 18px #1f3d3022;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis}'
    # card chips: label on its own line, chips in one even row
    '.fajr-where>span{flex-basis:100%}.fajr-where .fajr-chip{flex:1 1 0;min-width:0}'
    # Fajr tab
    '.fjt-header h1{font-size:30px;margin-top:2px}'
    '#fajrTab .fjt{padding-bottom:22px}'
    '.fjt-today{background:#fff;border:1px solid #e0e9e1;border-radius:18px;padding:13px 14px;box-shadow:0 5px 14px #284c3710}'
    '.fjt-today .fajr-where{margin-top:8px}'
    # motion
    '@keyframes mlFade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}'
    '.tab-view.active{animation:mlFade .22s ease-out}'
    '.fajr-btn,.fajr-chip,.fjt-day,.fjt-primary,.fjt-plain,.nav-button,.fajr-link{transition:transform .12s ease,background-color .2s ease,color .2s ease,border-color .2s ease}'
    '.fajr-btn:active,.fajr-chip:active,.fjt-day:active,.fjt-primary:active,.fjt-plain:active{transform:scale(.97)}'
    '.fajr-bar>i{transition:width .45s ease}'
    '@media(prefers-reduced-motion:reduce){.tab-view.active{animation:none}.fajr-btn,.fajr-chip,.fjt-day,.fjt-primary,.fjt-plain,.nav-button,.fajr-link,.fajr-bar>i{transition:none}}'
)
assert h.count('</style>') == 1
swap('</style>', CSS + '</style>')

# ---------------------------------------------------------------- behaviour
# "Prayer page saved for offline use" no longer takes a permanent line above Today: when online it floats briefly
# (4 seconds) and goes; when the phone is offline the message stays in place, because then it matters.
swap("el.dataset.ready=offlineReady?'true':'false';el.hidden=!offlineReady&&navigator.onLine;}}",
     "el.dataset.ready=offlineReady?'true':'false';const brief=offlineReady&&navigator.onLine;el.classList.toggle('ml-float',brief);"
     "if(brief&&!window.mlOfflineTold){window.mlOfflineTold=1;setTimeout(()=>{window.mlOfflineTold=2;paintOffline()},4000)}"
     "el.hidden=(!offlineReady&&navigator.onLine)||(brief&&window.mlOfflineTold===2);}}")
swap("function selectTab(tab){", "function selectTab(tab){if(tab==='fajr')setTimeout(fjRenderTab,0);")

js_start = h.index('\n// ---- v31: Rijal Al-Fajr')
js_end = h.index("document.querySelectorAll('.nav-button').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));")
js = h[js_start:js_end]


def jswap(old, new, count=1):
    global js
    assert js.count(old) == count, (old[:80], js.count(old))
    js = js.replace(old, new)


# the tracker is a tab now: re-render it in place instead of reopening a sheet
fo_start = js.index('function fjOpenTracker(){'); fo_end = js.index('\nfunction fjCalendar(')
OLD_OPEN = js[fo_start:fo_end]
NEW_OPEN = r"""function fjOpenTracker(){selectTab('fajr')}
function fjTodayBlock(st){const b=safeElement('div','fjt-today');b.id='fjTabToday';
 if(!st.today){const m=safeElement('button','fajr-btn','✓ '+u('fjMark'));m.type='button';m.id='fjTabMark';m.onclick=()=>fjMark('c');b.append(m);return b}
 const row=safeElement('div','fajr-done-row'),un=safeElement('button','fajr-link',u('fjUndo'));un.type='button';un.id='fjTabUndo';un.onclick=fjUndo;row.append(safeElement('p','fajr-ok',u('fjDoneMsg')),un);
 const w=safeElement('div','fajr-where');w.append(safeElement('span','',u('fjWhere')));
 for(const [v,k] of [['m','fjMasjid'],['h','fjElse']]){const c=safeElement('button','fajr-chip',u(k));c.type='button';c.dataset.where=v;c.setAttribute('aria-pressed',String(st.today===v));c.onclick=()=>fjWhere(v);w.append(c)}
 b.append(row,w);return b}
function fjRenderTab(){const host=$('fajrTabBody');if(!host)return;const today=localDateKey();if(!fjCal)fjCal=today.slice(0,7);const d=fjRead(),st=fjStats(d,today),box=safeElement('div','fjt');box.id='fjTracker';
 box.append(fjTodayBlock(st));
 const tiles=safeElement('div','fjt-tiles');tiles.append(fjTile(st.total,u('fjTotalL')),fjTile(st.streak,u('fjStreakL')),fjTile(st.longest,u('fjLongL')));
 if(d.ch&&d.ch.len&&st.started)tiles.append(fjTile(st.complete?'✓':st.left,st.complete?fjFmt('fjDays',{n:d.ch.len}):u('fjLeftL')));
 box.append(tiles);if(d.ch){const strip=safeElement('div','fajr-ch');strip.append(...fjChallengeStrip(d,st));box.append(strip)}
 box.append(fjCalendar(d,today),fjMilestones(st),fjChallengePicker(d,st,today));
 const rem=safeElement('button','fjt-plain',u('fjReminder')+'  ›');rem.type='button';rem.id='fjReminders';rem.onclick=()=>openReminders('fajr');box.append(rem);
 const row=safeElement('label','fjt-row'),cb=document.createElement('input');cb.type='checkbox';cb.id='fjShow';cb.checked=!d.hide;cb.onchange=()=>{const x=fjRead();x.hide=!cb.checked;fjWrite(x);fjPaint()};row.append(safeElement('span','',u('fjShow')),cb);box.append(row);
 box.append(safeElement('p','fjt-note',u('fjPrivacy')));
 const del=safeElement('button','fjt-danger',u('fjDelete'));del.type='button';del.id='fjDelete';del.onclick=()=>{if(!confirm(u('fjDeleteAsk')))return;try{localStorage.removeItem('ml.fajr.v1')}catch{}fjCal=null;fjPaint();toast(u('fjDeleted'))};box.append(del);
 host.replaceChildren(box)}"""
assert 'openSheet(' in OLD_OPEN
js = js[:fo_start] + NEW_OPEN + js[fo_end:]
jswap("fjPaint();fjOpenTracker()", "fjPaint()", count=js.count("fjPaint();fjOpenTracker()"))
jswap(";fjOpenTracker()};next.onclick=", ";fjRenderTab()};next.onclick=")
jswap(".slice(0,7);fjOpenTracker()};", ".slice(0,7);fjRenderTab()};")
assert 'fjOpenTracker()' not in js.replace('function fjOpenTracker()', ''), 'every re-render goes through fjRenderTab'
# keep the tab, the bottom-bar button and the Today card in step
jswap("const on=mlRemote.fajr?.enabled!==false;card.hidden=!on||d.hide;const more=$('moreFajr');if(more)more.hidden=!on;if(card.hidden)return;",
      "const on=mlRemote.fajr?.enabled!==false,tab=$('fajrTab'),navb=document.querySelector('.nav-button[data-tab=\"fajr\"]');card.hidden=!on||d.hide;const more=$('moreFajr');if(more)more.hidden=!on;if(navb)navb.hidden=!on;"
      "if(tab?.classList.contains('active')){if(on)fjRenderTab();else selectTab('today')}if(card.hidden)return;")
jswap("Object.assign(UI.en,", "Object.assign(UI.en,{fjNav:'Fajr'});Object.assign(UI.ta,{fjNav:'ஃபஜ்ர்'});Object.assign(UI.si,{fjNav:'ෆජ්ර්'});Object.assign(UI.en,")
js = js.replace('// ---- v31: Rijal Al-Fajr (private tracker; grows v30\'s My Fajr).', '// ---- v31/v32: Rijal Al-Fajr (private tracker, its own tab since v32).')
h = h[:js_start] + js + h[js_end:]
assert h.count('function fjRenderTab(') == 1 and 'openSheet(u(\'fjTitle\')' not in h


# Zone picker: show only the localized title, accessible dropdown and explicit confirm button.
swap("function openZonesNew(){const box=safeElement('div'),p=safeElement('p','settings-intro',u('zoneIntro')),label=safeElement('label','field',u('selectZone')),select=safeElement('select');select.id='zoneSelect';ZONES.forEach((z,i)=>{const opt=safeElement('option','',String(i+1).padStart(2,'0')+' · '+z[0]);opt.value=String(i+1);select.append(opt)});select.value=String(state.zone);label.append(select);const btn=safeElement('button','primary-button',u('useZone'));btn.onclick=()=>{state.zone=Number(select.value);state.zoneConfirmed=true;persist();closeSheet();paint();scheduleForeground();toast(u('again'))};box.append(p,label,btn);openSheet(u('selectZone'),box);}", "function openZonesNew(){const box=safeElement('div'),field=safeElement('div','field'),select=safeElement('select');select.id='zoneSelect';select.setAttribute('aria-label',u('selectZone'));ZONES.forEach((z,i)=>{const opt=safeElement('option','',String(i+1).padStart(2,'0')+' · '+z[0]);opt.value=String(i+1);select.append(opt)});select.value=String(state.zone);field.append(select);const btn=safeElement('button','primary-button',u('useZone'));btn.onclick=()=>{state.zone=Number(select.value);state.zoneConfirmed=true;persist();closeSheet();paint();scheduleForeground();toast(u('again'))};box.append(field,btn);openSheet(u('selectZone'),box);}")
swap("function locationSheet(){openZonesNew();const body=$('sheetBody');const b=safeElement('button','secondary-button',u('chooseLocation'));b.onclick=()=>{startGps(true);startSensor(true)};body.prepend(b);const hint=safeElement('p','settings-intro',u('zoneConfirm'));hint.id='zoneHint';const suggested=suggestedZone();if(suggested!==null)$('zoneSelect').value=String(suggested);body.insertBefore(hint,b.nextSibling);updateCompass()}", "function locationSheet(){openZonesNew()}")
swap(" const zoneHint=$('zoneHint');if(zoneHint)zoneHint.textContent=suggested===null?u('zoneConfirm'):u('citySuggestion')+': '+ZONES[suggested-1][0]+' · '+u('zoneConfirm');\n", "")

# ---------------------------------------------------------------- write (server unchanged)
m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1))
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v32.html').write_text(h)
Path('app/snapshots/live-v32.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v32 written: index.ts', len(base), 'html', len(h))
