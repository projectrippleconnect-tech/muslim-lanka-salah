"""Create v27 from the exact v26 release (release/index-v26.ts): mosque photos without a paid key.

Owner decision 2026-12-06: no card / no Google billing, so photos come from free sources, in this order:
  1. Owner photos   - public Supabase Storage bucket "mosque-photos", file "<osm_type>-<osm_id>.jpg"
                      (list of file names: docs/mosque-photo-names.csv). Always wins.
  2. Google Places  - only if the optional GOOGLE_PLACES_KEY secret is ever set (v26 code, unchanged).
  3. Wikimedia      - the mosque's OpenStreetMap tags (wikimedia_commons / image / wikidata P18) -> Commons
                      thumbnail with author + licence credit. No key, no account.
  4. Mapillary      - nearest street-level photo within ~90 m, if the free MAPILLARY_TOKEN secret is set.
  Otherwise the map thumbnail stays, as in v25/v26.
Results are cached in memory for an hour per function instance. Each upstream URL is allow-listed and
the client re-checks the photo host and credit link per source. Admin switch: app_settings key "photos"
value {"enabled": false} hides photos. CSP img-src gains the three new image hosts.
Rollback: release/index-v26.ts.
"""
from pathlib import Path
import json, re

PROJECT_HOST = 'tkcgbjttebqqgwdmzzhm.supabase.co'
base = Path('release/index-v26.ts').read_text()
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


# ---- client: accept the new photo hosts, credit per source ----
swap(r"function validPhoto(p){return Boolean(p&&typeof p.uri==='string'&&/^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//.test(p.uri)&&p.uri.length<2000)}",
     r"""const PHOTO_SOURCES={owner:{img:/^https:\/\/[a-z0-9]{20}\.supabase\.co\/storage\/v1\/object\/public\/mosque-photos\/(node|way|relation)-[0-9]{1,15}\.jpg(\?v=[0-9]{1,15})?$/,link:null,label:''},google:{img:/^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//,link:/^https:\/\/(www\.|maps\.)?google\.com\//,label:'Google Maps'},wikimedia:{img:/^https:\/\/upload\.wikimedia\.org\//,link:/^https:\/\/commons\.wikimedia\.org\/wiki\//,label:'Wikimedia Commons'},mapillary:{img:/^https:\/\/[a-z0-9.-]+\.fbcdn\.net\//,link:/^https:\/\/www\.mapillary\.com\/app\//,label:'Mapillary'}};
function photoSource(p){return p&&Object.prototype.hasOwnProperty.call(PHOTO_SOURCES,p.source)?PHOTO_SOURCES[p.source]:PHOTO_SOURCES.google}
function validPhoto(p){return Boolean(p&&typeof p.uri==='string'&&p.uri.length<2000&&photoSource(p).img.test(p.uri))}""")
swap(r"if(typeof a.uri==='string'&&/^https:\/\/(www\.|maps\.)?google\.com\//.test(a.uri)){",
     r"const src=photoSource(p);if(typeof a.uri==='string'&&src.link&&src.link.test(a.uri)){")
swap("c.append(' · Google Maps');nameBox.append(c)",
     "const lbl=photoSource(p).label;if(lbl)c.append(' · '+lbl);if(c.childNodes.length>1||lbl)nameBox.append(c)")

# ---- server ----
PHOTO_TS = r'''const PHOTO_UA="MuslimLankaSalah/27 (+https://muslim-lanka-live.vercel.app)";
const photoMemo=new Map();
function cleanText(x,n){return typeof x==="string"?x.replace(/<[^>]*>/g," ").replace(/&amp;/gi,"&").replace(/&[a-z#0-9]+;/gi," ").replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,n):"";}
async function getJson(url,headers={}){const r=await fetch(url,{headers:{"user-agent":PHOTO_UA,accept:"application/json",...headers},signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error("upstream "+r.status);return r.json();}
async function ownerPhoto(key){const url=Deno.env.get("SUPABASE_URL")||"";if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/.test(url))return null;
 const uri=url.replace(/\/$/,"")+"/storage/v1/object/public/mosque-photos/"+key.replace("/","-")+".jpg";
 const r=await fetch(uri,{method:"HEAD",signal:AbortSignal.timeout(5000)});if(r.status===400||r.status===404)return null;if(!r.ok)throw Error("storage "+r.status);
 if(!/^image\//.test(r.headers.get("content-type")||""))return null;const v=Date.parse(r.headers.get("last-modified")||"");
 return {uri:uri+(Number.isFinite(v)?"?v="+Math.floor(v/1000):""),credit:[],source:"owner"};}
function commonsFile(tags){const f=x=>{x=typeof x==="string"?x.trim():"";if(/^File:[^|#<>[\]{}]{1,240}$/i.test(x))return "File:"+x.slice(5);let mm=x.match(/^https?:\/\/commons\.(?:m\.)?wikimedia\.org\/wiki\/(File:[^?#]{1,240})$/i);if(mm)return decodeURIComponent(mm[1]).replace(/_/g," ");mm=x.match(/^https?:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]{1,240})/i);return mm?"File:"+decodeURIComponent(mm[1]).replace(/_/g," "):"";};
 return f(tags.wikimedia_commons)||f(tags.image)||"";}
async function wikimediaPhoto(key){const [type,id]=key.split("/");const el=(await getJson("https://api.openstreetmap.org/api/0.6/"+type+"/"+id+".json"))?.elements?.[0];const tags=el&&typeof el.tags==="object"&&el.tags?el.tags:{};
 let file=commonsFile(tags);
 if(!file&&typeof tags.wikidata==="string"&&/^Q[0-9]{1,12}$/.test(tags.wikidata)){const c=await getJson("https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&property=P18&entity="+tags.wikidata);const v=c?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;if(typeof v==="string"&&v.length<=240&&!/[|#<>[\]{}]/.test(v))file="File:"+v;}
 if(!file)return null;
 const q=await getJson("https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=240&titles="+encodeURIComponent(file));
 const page=Object.values(q?.query?.pages||{})[0],ii=page?.imageinfo?.[0];if(!ii||!/^image\/(jpeg|png|webp)$/.test(ii.mime||""))return null;
 const uri=ii.thumburl;if(typeof uri!=="string"||!/^https:\/\/upload\.wikimedia\.org\//.test(uri))return null;
 const author=cleanText(ii.extmetadata?.Artist?.value,80)||"Wikimedia Commons contributor",lic=cleanText(ii.extmetadata?.LicenseShortName?.value,40);
 const link=typeof ii.descriptionurl==="string"&&/^https:\/\/commons\.wikimedia\.org\/wiki\//.test(ii.descriptionurl)?ii.descriptionurl:"";
 return {uri,credit:[{name:author+(lic?" ("+lic+")":""),uri:link}],source:"wikimedia"};}
function mapillaryToken(){const t=Deno.env.get("MAPILLARY_TOKEN")||"";return /^MLY\|[0-9]{5,25}\|[A-Za-z0-9]{20,64}$/.test(t)?t:"";}
async function mapillaryPhoto(m){const t=mapillaryToken();if(!t)return null;const d=0.0008;
 const j=await getJson("https://graph.mapillary.com/images?fields=id,thumb_256_url,creator,geometry&limit=25&bbox="+[m.lon-d,m.lat-d,m.lon+d,m.lat+d].map(x=>x.toFixed(6)).join(","),{authorization:"OAuth "+t});
 let best=null;for(const x of Array.isArray(j?.data)?j.data:[]){const c=x?.geometry?.coordinates;if(!Array.isArray(c)||!Number.isFinite(c[0])||!Number.isFinite(c[1])||typeof x.thumb_256_url!=="string"||!/^https:\/\/[a-z0-9.-]+\.fbcdn\.net\//.test(x.thumb_256_url)||!/^[0-9]{1,25}$/.test(String(x.id)))continue;const dist=metersApart(m.lat,m.lon,c[1],c[0]);if(dist<=90&&(!best||dist<best.dist))best={x,dist};}
 if(!best)return null;const who=cleanText(best.x.creator?.username,60)||"Mapillary contributor";
 return {uri:best.x.thumb_256_url,credit:[{name:who+" (CC BY-SA)",uri:"https://www.mapillary.com/app/?pKey="+best.x.id}],source:"mapillary"};}
async function freePhoto(key){const m=MOSQUE_INDEX.get(key);const hit=photoMemo.get(key);if(hit&&Date.now()-hit.t<3600000)return hit.res;
 let failed=false,photo=null;
 const steps=[()=>ownerPhoto(key),async()=>placesKey()?((await mosquePhoto(key)).photo||null):null,()=>wikimediaPhoto(key),()=>mapillaryPhoto(m)];
 for(const step of steps){try{const p=await step();if(p){photo=p.source?p:{...p,source:"google"};break;}}catch{failed=true}}
 const res={photo};if(photo||!failed){if(photoMemo.size>2000)photoMemo.clear();photoMemo.set(key,{t:Date.now(),res});}
 if(!photo&&failed)throw Error("all sources failed");return res;}
'''
swap_ts("Deno.serve(async req=>{", PHOTO_TS + "Deno.serve(async req=>{")
swap_ts('''  if(!placesKey())return send({photo:null,enabled:false});
  try{const res=await mosquePhoto(key);''', '''  try{const res=await freePhoto(key);''')
assert base.count("photos:{enabled:Boolean(placesKey())}") == 2
base = base.replace("photos:{enabled:Boolean(placesKey())}", "photos:{enabled:true}", 1)  # defaults path set below
# database path: owner can switch photos off with app_settings key "photos" = {"enabled": false}
swap_ts('return {settings:{...sanitizeSettings(Object.fromEntries(rows.filter(x=>x&&typeof x.key==="string").map(x=>[x.key,x.value]))),maps:mapsSetting(),photos:{enabled:true}},source:"database",as_of:asOf};',
        'const raw=Object.fromEntries(rows.filter(x=>x&&typeof x.key==="string").map(x=>[x.key,x.value]));return {settings:{...sanitizeSettings(raw),maps:mapsSetting(),photos:{enabled:!(raw.photos&&typeof raw.photos==="object"&&raw.photos.enabled===false)}},source:"database",as_of:asOf};')
swap_ts("maps:mapsSetting(),photos:{enabled:Boolean(placesKey())}},source:\"defaults\"", "maps:mapsSetting(),photos:{enabled:true}},source:\"defaults\"")
swap_ts("img-src 'self' data: https://api.maptiler.com https://*.googleusercontent.com;",
        f"img-src 'self' data: https://api.maptiler.com https://*.googleusercontent.com https://{PROJECT_HOST} https://upload.wikimedia.org https://*.fbcdn.net;")

m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1))
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v27.html').write_text(h)
Path('app/snapshots/live-v27.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])

# owner photo file names
snap = json.loads(Path('data/mosques/mosque-snapshot-v20.json').read_text())
rows = ['name,file_name,latitude,longitude,openstreetmap']
for x in sorted(snap['items'], key=lambda x: (x['unnamed'], x['name'].lower())):
    nm = x['name'].replace('"', "'")
    rows.append(f'"{nm}",{x["osm_type"]}-{x["osm_id"]}.jpg,{x["lat"]:.6f},{x["lon"]:.6f},{x["source_url"]}')
Path('docs/mosque-photo-names.csv').write_text('\n'.join(rows) + '\n')
print('v27 written: index.ts', len(base), 'html', len(h), 'csv rows', len(rows) - 1)
