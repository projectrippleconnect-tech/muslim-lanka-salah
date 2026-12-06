"""Create v33 from the exact v32 release on main (release/index-v32.ts, which includes PR #30's compact zone picker).

Owner requests 2026-12-06:
  * Rijal Al-Fajr milestone line: with no Fajr recorded it read "Next: 1 days (1 to go)"; it now says
    "Next: First Fajr" (English, Tamil, Sinhala).
  * Discover > Restaurants near me: "the directions are not accurate". Some of HAC's own map pins are wrong, so
    Directions now search Google Maps by the outlet's name and address instead of HAC's pin, and the list says
    the distances are approximate straight-line distances. Mosque directions (OpenStreetMap) are unchanged.
No server or storage change. Rollback: release/index-v32.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v32.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


swap("next?fjFmt('fjNext',{n:next,r:next-st.total}):u('fjAllDone')",
     "next===1?u('fjNextFirst'):next?fjFmt('fjNext',{n:next,r:next-st.total}):u('fjAllDone')")
STRINGS = {'en': 'Next: First Fajr', 'ta': 'அடுத்தது: முதல் ஃபஜ்ர்', 'si': 'ඊළඟ: පළමු ෆජ්ර්'}
swap("Object.assign(UI.en,{fjNav:'Fajr'});",
     "Object.assign(UI.en,{fjNav:'Fajr'});" + ''.join(f"Object.assign(UI.{k},{{fjNextFirst:{json.dumps(v, ensure_ascii=False)}}});" for k, v in STRINGS.items()))

# ---- Discover restaurants: Directions find the restaurant by name and address; distances labelled straight-line.
# Owner report 2026-12-06: directions were "not accurate". HAC's own map pins are wrong for some outlets
# (e.g. "Caravan Fresh - Thihariya" is pinned near Kadugannawa, ~50 km from Thihariya; outlet pairs in Horana,
# Negombo, Chilaw, Kochchikade and Piliyandala sit 20-40 km apart). Directions now send Google Maps the outlet's
# name and address instead of HAC's pin, so Google finds the real restaurant. Distances (still from HAC's pins,
# worked out on the phone) get a one-line note that they are approximate straight-line distances.
swap("if(o.lat!=null)side.append(hacLink(u('dscDirections'),navigateUrl(o.lat,o.lng,km),'dsc-dir'));",
     "if(o.name||o.address)side.append(hacLink(u('dscDirections'),hacDirUrl(o,km),'dsc-dir'));")
swap("function hacDist(o,pos){", "function hacDirUrl(o,km){const q=[o.name,o.address].filter(Boolean).join(', ')+', Sri Lanka';return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(q)+'&travelmode='+(Number.isFinite(km)&&km<=1.5?'walking':'driving')+'&dir_action=navigate'}\nfunction hacDist(o,pos){")
swap("box.append(safeElement('h3','',u('dscRestTitle')));const limit=pos?25:200;",
     "box.append(safeElement('h3','',u('dscRestTitle')));if(pos)box.append(safeElement('p','dsc-note',u('dscStraight')));const limit=pos?25:200;")
DSC = {'en': 'Approximate straight-line distances. Directions search for the restaurant by its name and address.',
       'ta': 'தோராயமான நேர்கோட்டுத் தூரங்கள். வழிகாட்டல் உணவகத்தை அதன் பெயர் மற்றும் முகவரியைக் கொண்டு தேடும்.',
       'si': 'ආසන්න සරල රේඛීය දුර. මාර්ගය අවන්හල එහි නම සහ ලිපිනය අනුව සොයයි.'}
swap("Object.assign(UI.en,{fjNav:'Fajr'});",
     "Object.assign(UI.en,{fjNav:'Fajr'});" + ''.join(f"Object.assign(UI.{k},{{dscStraight:{json.dumps(v, ensure_ascii=False)}}});" for k, v in DSC.items()))
swap('.osm-credit{', '.dsc-note{font-size:11.5px;color:#6a7b70;margin:-2px 0 8px;line-height:1.4}.osm-credit{')

m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1))
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v33.html').write_text(h)
Path('app/snapshots/live-v33.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v33 written: index.ts', len(base), 'html', len(h))
