"""v36: small Masjid facility icons and mapped-name classification over the v35 Nearby release."""
from pathlib import Path
import json, re

base=Path('release/index-v35.ts').read_text()
match=re.search(r'const salahHtml=(".*");\n',base)
assert match
h=json.loads(match.group(1))

def swap(old,new):
    global h
    assert h.count(old)==1,(old[:120],h.count(old))
    h=h.replace(old,new,1)

metadata=json.loads(Path('v36/masjid-facilities.json').read_text())
assert metadata['schema']==1 and isinstance(metadata['records'],dict)
for url in metadata['records']:
    assert re.fullmatch(r'https://www.openstreetmap.org/(node|way|relation)/[1-9][0-9]*',url),url
# JSON values are treated as data and cannot close the HTML script element.
records=json.dumps(metadata['records'],ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
logic=Path('v36/masjid-facilities.js').read_text().replace('__MASJID_METADATA__',records)
strings=json.loads(Path('v36/masjid-strings.json').read_text())
translations=''.join(f"Object.assign(UI.{lang},{json.dumps(d,ensure_ascii=False)});\n" for lang,d in strings.items())
swap('function mFmt(s,n,r){',logic+'\n'+translations+'function mFmt(s,n,r){')
swap("  body.append(safeElement('strong','',name));\n  if(m.d!==null)", "  body.append(safeElement('strong','',name));\n  const category=masjidCategoryBadge(m);if(category)body.append(category);\n  if(m.d!==null)")
swap("body.append(link);\n  row.append(mosqueThumb(m)", "body.append(link);\n  const facilities=masjidFacilityRow(m);if(facilities)body.append(facilities);\n  row.append(mosqueThumb(m)")
swap("m.d===null?null:m.d.toFixed(1)]))+state.lang+mlRemote.maps.enabled", "m.d===null?null:m.d.toFixed(1),masjidCategory(m)?.value,masjidAvailable(m).map(x=>x.id)]))+state.lang+mlRemote.maps.enabled")
swap('</a></p></div><div class="info-card" id="nearbyMessage">','</a></p><button type="button" class="masjid-legend-link" id="masjidLegend" data-ui="masjidLegend">Facility icons</button></div><div class="info-card" id="nearbyMessage">')
swap("function initLive(){", "function initLive(){$('masjidLegend').onclick=masjidFacilityLegend;")
swap('</style>',Path('v36/masjid-facilities.css').read_text()+'</style>')
# All server code, data snapshots and service-worker logic remain unchanged.
out=base[:match.start(1)]+json.dumps(h,ensure_ascii=False)+base[match.end(1):]
Path('release/index.ts').write_text(out)
Path('live-v36.html').write_text(h)
Path('live-v36.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>',h,re.S)[-1])
print('v36 written:',len(out),'characters')
