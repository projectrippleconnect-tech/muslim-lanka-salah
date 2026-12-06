"""Create v36 from the exact v35 release on main (release/index-v35.ts).

Owner request 2026-12-06 (screenshot of v35 Nearby): instead of the 5 / 10 / 25 / 50 km buttons (they wrapped to a
second line), use a slider for the radius. The slider runs 1-50 km in 1 km steps, shows "Within 10 km" beside it,
updates the list as it moves and is remembered on the phone (same key, ml.mosqueRadius; a saved 5/10/25/50 carries
over). Nothing else changes. No server or database change. Rollback: release/index-v35.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v35.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


swap("const MOSQUE_RADII=[5,10,25,50];function mosqueRadius(){let r=10;try{const v=Number(localStorage.getItem('ml.mosqueRadius'));if(MOSQUE_RADII.includes(v))r=v}catch{}return r}",
     "const MOSQUE_RMIN=1,MOSQUE_RMAX=50;function mosqueRadius(){let r=10;try{const s=localStorage.getItem('ml.mosqueRadius'),v=Number(s);if(s!==null&&Number.isInteger(v)&&v>=MOSQUE_RMIN&&v<=MOSQUE_RMAX)r=v}catch{}return r}")

swap("const rad=$('mosqueRadius'),r=mosqueRadius();if(rad){rad.hidden=!valid||!!q;const sig=state.lang+r;if(rad.dataset.sig!==sig){rad.dataset.sig=sig;rad.replaceChildren(safeElement('span','',u('mosqueWithin')));for(const km of MOSQUE_RADII){const b=safeElement('button','mosque-km',km+' km');b.type='button';b.dataset.km=String(km);b.setAttribute('aria-pressed',String(km===r));b.onclick=()=>{try{localStorage.setItem('ml.mosqueRadius',String(km))}catch{}renderNearby()};rad.append(b)}}}",
     "const rad=$('mosqueRadius'),r=mosqueRadius();if(rad){rad.hidden=!valid||!!q;mosqueSlider(rad,r)}")

swap("function mFmt(s,n,r){",
     "/** Radius slider (1-50 km). Built once per language so dragging never loses the thumb; moves update the list live. */\n"
     "function mosqueSlider(box,r){if(box.dataset.lang!==state.lang){box.dataset.lang=state.lang;const lab=safeElement('label','mosque-rlabel'),txt=safeElement('span','',''),inp=document.createElement('input');"
     "txt.id='mosqueRadiusText';inp.type='range';inp.id='mosqueRadiusRange';inp.min=String(MOSQUE_RMIN);inp.max=String(MOSQUE_RMAX);inp.step='1';inp.className='mosque-range';"
     "inp.oninput=()=>{const v=Math.round(Number(inp.value));if(!(v>=MOSQUE_RMIN&&v<=MOSQUE_RMAX))return;try{localStorage.setItem('ml.mosqueRadius',String(v))}catch{}renderNearby()};"
     "lab.append(txt,inp);box.replaceChildren(lab)}const inp=$('mosqueRadiusRange'),txt=$('mosqueRadiusText');if(inp&&document.activeElement!==inp)inp.value=String(r);"
     "if(inp){inp.setAttribute('aria-valuetext',r+' km');inp.setAttribute('aria-label',u('mosqueRadiusL'))}if(txt)txt.textContent=mFmt(u('mosqueWithinR'),0,r)}\n"
     "function mFmt(s,n,r){")

STR = {'en': {'mosqueWithinR': 'Within {r} km', 'mosqueRadiusL': 'Distance to search, in kilometres'},
       'ta': {'mosqueWithinR': '{r} கி.மீ.க்குள்', 'mosqueRadiusL': 'தேடும் தூரம், கிலோமீட்டரில்'},
       'si': {'mosqueWithinR': 'කි.මී. {r} තුළ', 'mosqueRadiusL': 'සොයන දුර, කිලෝමීටර්වලින්'}}
swap("Object.assign(UI.en,{fjNav:'Fajr'});",
     "Object.assign(UI.en,{fjNav:'Fajr'});" + ''.join(f"Object.assign(UI.{k},{json.dumps(v, ensure_ascii=False)});" for k, v in STR.items()))

swap('</style>', ".mosque-rlabel{display:flex;align-items:center;gap:12px;width:100%;font-size:13px;font-weight:750;color:#1d5443}.mosque-rlabel span{flex:none;min-width:92px}"
     ".mosque-range{flex:1;min-width:0;height:36px;accent-color:#194c3e;margin:0}"
     "</style>")

m2 = re.search(r'const salahHtml=(".*");\n', base)
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v36.html').write_text(h)
Path('app/snapshots/live-v36.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v36 written: index.ts', len(base), 'html', len(h))
