"""Create v35 from the exact v34 release on main (release/index-v34.ts).

Owner request 2026-12-06 (screenshots of the Nearby tab):
  * The Nearby mosques / Qibla bearing / Halal places cards must be small, so they and the mosque list show at
    one glance.
  * Remove "Update map directory" (the saved directory still updates quietly in the background as before).
  * Replace the long status ("Saved island-wide map directory · 535 · 2026-12-04. Mapped locations, not a
    complete or official register. Showing mapped mosques within 25 km") with one short line, and let the user
    choose the radius: 5, 10, 25 or 50 km (default 10, remembered on the phone).
The "not an official register" note moves to the small source line at the bottom. No server or database change.
Rollback: release/index-v34.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v34.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


# ---- markup: no refresh button; a radius row under the search box
swap('<button id="mosqueRefresh" type="button">Update map directory</button></div>',
     '</div><div class="mosque-radius" id="mosqueRadius" role="group" aria-label="Distance"></div>')

swap('<p class="osm-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors · ODbL</a></p></div><div class="info-card" id="nearbyMessage">',
     '<p class="osm-credit"><a id="mosqueCredit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors · ODbL</a></p></div><div class="info-card" id="nearbyMessage">')
# ---- radius: chosen on the phone (5/10/25/50 km, default 10)
swap("function closestMosques(items,pos){if(!pos)return[];return items.map(m=>({...m,d:geoKm(pos.lat,pos.lon,m.lat,m.lon)})).filter(m=>m.d<=25).sort((a,b)=>a.d-b.d).slice(0,15)}",
     "const MOSQUE_RADII=[5,10,25,50];function mosqueRadius(){let r=10;try{const v=Number(localStorage.getItem('ml.mosqueRadius'));if(MOSQUE_RADII.includes(v))r=v}catch{}return r}\n"
     "function closestMosques(items,pos){if(!pos)return[];const r=mosqueRadius();return items.map(m=>({...m,d:geoKm(pos.lat,pos.lon,m.lat,m.lon)})).filter(m=>m.d<=r).sort((a,b)=>a.d-b.d).slice(0,25)}")

# ---- one short status line
swap(" if(refresh){refresh.textContent=words.refresh;refresh.disabled=!!live.mosquePending}\n"
     " let msg=words.directory+' · '+data.items.length+' · '+data.as_of+'. '+words.coverage;\n"
     " msg+=' '+(!items.length?words.empty:q?'':valid?words.near:words.browse);\n"
     " if(live.mosquePending)msg+=' '+words.updating;else if(live.mosqueError)msg+=' '+words.failed;\n"
     " status.textContent=msg;\n",
     " const rad=$('mosqueRadius'),r=mosqueRadius();if(rad){rad.hidden=!valid||!!q;const sig=state.lang+r;if(rad.dataset.sig!==sig){rad.dataset.sig=sig;rad.replaceChildren(safeElement('span','',u('mosqueWithin')));for(const km of MOSQUE_RADII){const b=safeElement('button','mosque-km',km+' km');b.type='button';b.dataset.km=String(km);b.setAttribute('aria-pressed',String(km===r));b.onclick=()=>{try{localStorage.setItem('ml.mosqueRadius',String(km))}catch{}renderNearby()};rad.append(b)}}}\n"
     " status.textContent=q?(items.length?'':u('mosqueNoMatch')):valid?(items.length?mFmt(u(items.length<25?'mosqueFound':'mosqueFoundMany'),items.length,r):mFmt(u('mosqueNoneR'),0,r)):u('mosqueNoLoc');status.hidden=!status.textContent;\n")
swap("function renderNearby(){", "function mFmt(s,n,r){return s.split('{n}').join(String(n)).split('{r}').join(String(r))}\nfunction renderNearby(){")
swap("$('mosqueRefresh').onclick=()=>loadMosques(true);", "")
swap(" if(search){search.placeholder=words.search;search.setAttribute('aria-label',words.search)}", " if(search){search.placeholder=u('mosqueSearch');search.setAttribute('aria-label',u('mosqueSearch'))}")
# the source line carries the coverage note (short)
swap("const source=$('mosqueSourceNote');if(source)source.textContent=words.source;",
     "const source=$('mosqueSourceNote');if(source)source.textContent=words.source;const cred=$('mosqueCredit');if(cred)cred.textContent='© OpenStreetMap contributors · ODbL · '+u('mosqueNotOfficial');")

STR = {
    'en': {'mosqueWithin': 'Within', 'mosqueFound': '{n} mosques within {r} km', 'mosqueFoundMany': 'Nearest {n} mosques within {r} km', 'mosqueSearch': 'Search mosques by name', 'mosqueNoneR': 'No mapped mosques within {r} km. Try a wider distance.',
           'mosqueNoLoc': 'Turn on location to see mosques near you, or search by name.', 'mosqueNoMatch': 'No mosque found with that name.',
           'mosqueNotOfficial': 'mapped places, not the official register'},
    'ta': {'mosqueWithin': 'தூரம்', 'mosqueFound': '{r} கி.மீ.க்குள் {n} பள்ளிவாசல்கள்', 'mosqueFoundMany': '{r} கி.மீ.க்குள் அருகிலுள்ள {n} பள்ளிவாசல்கள்', 'mosqueSearch': 'பெயரால் பள்ளிவாசலைத் தேடுங்கள்', 'mosqueNoneR': '{r} கி.மீ.க்குள் பள்ளிவாசல் இல்லை. அதிக தூரத்தைத் தேர்வுசெய்யவும்.',
           'mosqueNoLoc': 'அருகிலுள்ள பள்ளிவாசல்களைக் காண இருப்பிடத்தை இயக்கவும், அல்லது பெயரால் தேடவும்.', 'mosqueNoMatch': 'அந்தப் பெயரில் பள்ளிவாசல் இல்லை.',
           'mosqueNotOfficial': 'வரைபட இடங்கள், அதிகாரப்பூர்வ பதிவேடு அல்ல'},
    'si': {'mosqueWithin': 'දුර', 'mosqueFound': 'කි.මී. {r} තුළ පල්ලි {n}', 'mosqueFoundMany': 'කි.මී. {r} තුළ ආසන්නතම පල්ලි {n}', 'mosqueSearch': 'නමෙන් පල්ලි සොයන්න', 'mosqueNoneR': 'කි.මී. {r} තුළ පල්ලි නැත. වැඩි දුරක් තෝරන්න.',
           'mosqueNoLoc': 'අසල පල්ලි බැලීමට ස්ථානය සක්‍රිය කරන්න, නැතහොත් නමෙන් සොයන්න.', 'mosqueNoMatch': 'එම නමින් පල්ලියක් නැත.',
           'mosqueNotOfficial': 'සිතියම්ගත ස්ථාන, නිල ලේඛනය නොවේ'},
}
swap("Object.assign(UI.en,{fjNav:'Fajr'});",
     "Object.assign(UI.en,{fjNav:'Fajr'});" + ''.join(f"Object.assign(UI.{k},{json.dumps(v, ensure_ascii=False)});" for k, v in STR.items()))

# ---- compact Nearby: small header, three small tiles in one row
CSS = ("#nearbyTab .section-header{padding:12px 2px 10px}#nearbyTab .section-header h1{font-size:22px}#nearbyTab .subtitle{margin-top:4px}"
       "#nearbyTab .feature-grid{grid-template-columns:repeat(3,1fr);gap:8px}"
       "#nearbyTab .feature{min-height:0;padding:11px 10px;gap:4px;border-radius:16px;align-items:flex-start}"
       "#nearbyTab .feature:first-child{grid-column:auto;min-height:0}"
       "#nearbyTab .feature-emoji{font-size:18px;line-height:1}#nearbyTab .feature strong{font-size:13px;line-height:1.2}"
       "#nearbyTab .feature small,#nearbyTab .feature-go{display:none}"
       "#nearbyTab .mosque-panel{margin-top:10px;padding:14px}#nearbyTab .mosque-panel h2{font-size:17px}"
       "#mosqueStatus{margin:2px 0 0}#mosqueStatus[hidden]{display:none}#nearbyTab .mosque-search{margin:10px 0 8px}"
       ".mosque-radius{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 10px;font-size:12px;color:#62756a}.mosque-radius[hidden]{display:none}"
       ".mosque-km{min-height:34px;padding:0 12px;border-radius:999px;border:1px solid #d8e6da;background:#fff;color:#1d5443;font-size:12.5px;font-weight:750}"
       ".mosque-km[aria-pressed=true]{background:#194c3e;border-color:#194c3e;color:#fff}")
swap('</style>', CSS + '</style>')

m2 = re.search(r'const salahHtml=(".*");\n', base)
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v35.html').write_text(h)
Path('app/snapshots/live-v35.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v35 written: index.ts', len(base), 'html', len(h))
