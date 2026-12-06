"""Create v26 from the exact v25 release (release/index-v25.ts): real mosque photos (Google Places).

Owner choice 2026-12-06. Server side only (the GOOGLE_PLACES_KEY secret never reaches the app):
  ?api=mosque-photo&osm=way/123 -> for a mosque in the bundled OSM directory only: find its Google place
  once (Text Search, type mosque, within 250 m of the OSM point), remember only the place ID (or "no match"
  for 30 days) in private.mosque_place_matches, then fetch the first photo fresh (Place Details photos +
  Place Photo media with skipHttpRedirect) and return {photo:{uri,credit}}. No Google content is stored.
Client: photos load only for rows on screen (IntersectionObserver), replace the map thumbnail when they load,
and show the photographer credit plus "Google Maps" as Google requires. Fallback: map thumbnail / icon.
CSP img-src adds https://*.googleusercontent.com. Rollback: release/index-v25.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v25.ts').read_text()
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


# ---- client: photos flag ----
swap("maps:{enabled:false,tiles:''}});", "maps:{enabled:false,tiles:''},photos:{enabled:false}});")
swap("discover:{...d.discover},maps:{...d.maps}};", "discover:{...d.discover},maps:{...d.maps},photos:{...d.photos}};")
swap("o.maps={enabled:true,tiles:mp.tiles};return o}", "o.maps={enabled:true,tiles:mp.tiles};if(r.photos&&typeof r.photos==='object')o.photos={enabled:r.photos.enabled===true};return o}")

PHOTO_JS = r'''const photoCache=new Map();let photoObserver=null;
function validPhoto(p){return Boolean(p&&typeof p.uri==='string'&&/^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//.test(p.uri)&&p.uri.length<2000)}
function observePhoto(box,m){box.dataset.osm=m.osm_type+'/'+m.osm_id;if(typeof IntersectionObserver==='undefined'){loadPhoto(box);return}photoObserver=photoObserver||new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){photoObserver.unobserve(e.target);loadPhoto(e.target)}},{root:document.getElementById('nearbyTab'),rootMargin:'300px'});photoObserver.observe(box)}
async function loadPhoto(box){const k=box.dataset.osm;if(!k)return;try{let p=photoCache.get(k);if(p===undefined){const base=typeof ML_NATIVE!=='undefined'&&ML_NATIVE?ML_API:'';const r=await fetch(base+'?api=mosque-photo&osm='+encodeURIComponent(k),{credentials:'omit',signal:AbortSignal.timeout(12000)});p=r.ok?((await r.json())?.photo||null):null;photoCache.set(k,p)}if(!validPhoto(p))return;const img=document.createElement('img');img.alt='';img.referrerPolicy='no-referrer';img.decoding='async';img.className='mosque-photo';img.onload=()=>{box.classList.add('has-photo');box.replaceChildren(img)};img.src=p.uri;const nameBox=box.closest('.mosque-row')?.querySelector('.mosque-name');if(nameBox&&!nameBox.querySelector('.photo-credit')){const c=safeElement('small','photo-credit','📷 ');(Array.isArray(p.credit)?p.credit:[]).slice(0,2).forEach((a,i)=>{if(!a||typeof a.name!=='string')return;if(i)c.append(', ');if(typeof a.uri==='string'&&/^https:\/\/(www\.|maps\.)?google\.com\//.test(a.uri)){const l=safeElement('a','',a.name.slice(0,80));l.href=a.uri;l.target='_blank';l.rel='noopener noreferrer';c.append(l)}else c.append(a.name.slice(0,80))});c.append(' · Google Maps');nameBox.append(c)}}catch{}}
'''
swap("function mosqueThumb(m){", PHOTO_JS + "function mosqueThumb(m){")
swap("if(!mlRemote.maps.enabled){box.textContent='⌖';return box}", "if(!mlRemote.maps.enabled){box.textContent='⌖';if(mlRemote.photos.enabled)observePhoto(box,m);return box}")
swap("box.append(safeElement('span','map-pin'));return box}", "box.append(safeElement('span','map-pin'));if(mlRemote.photos.enabled)observePhoto(box,m);return box}")
swap("+state.lang+mlRemote.maps.enabled+", "+state.lang+mlRemote.maps.enabled+mlRemote.photos.enabled+")
swap('.mosque-marker.has-map{', '.mosque-marker.has-photo{position:relative;overflow:hidden;width:56px;height:56px;border-radius:12px;padding:0;background:#e7efe6}.mosque-photo{width:100%;height:100%;object-fit:cover;display:block}.photo-credit{font-size:10px;color:#6a7b70}.photo-credit a{color:#3d6b57}.mosque-marker.has-map{')

# ---- server: settings flag + photo endpoint + CSP ----
PLACES_TS = r'''function placesKey(){const k=Deno.env.get("GOOGLE_PLACES_KEY")||"";return /^[A-Za-z0-9_-]{20,80}$/.test(k)?k:"";}
const MOSQUE_INDEX=new Map(MOSQUE_SNAPSHOT_DATA.items.map(x=>[x.osm_type+"/"+x.osm_id,x]));
async function serviceRpc(fn,body){const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!key)throw Error("service unavailable");const r=await fetch(new URL("/rest/v1/rpc/"+fn,url),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error("rpc "+r.status);const t=await r.text();return t?JSON.parse(t):null;}
function metersApart(a,b,c,d){const r=x=>x*Math.PI/180,s=Math.sin(r(c-a)/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(r(d-b)/2)**2;return 6371000*2*Math.asin(Math.sqrt(s));}
async function googlePlaceFor(key,m,gk){let cached=null;try{cached=await serviceRpc("mosque_place_get",{p_osm_key:key});}catch{}
 if(cached&&typeof cached==="object"){if(cached.place_id)return cached.place_id;const age=Date.now()-Date.parse(cached.checked_at||"");if(age<30*86400000)return null;}
 const r=await fetch("https://places.googleapis.com/v1/places:searchText",{method:"POST",headers:{"content-type":"application/json","X-Goog-Api-Key":gk,"X-Goog-FieldMask":"places.id,places.location"},body:JSON.stringify({textQuery:m.unnamed?"mosque":m.name+" mosque",includedType:"mosque",maxResultCount:1,locationBias:{circle:{center:{latitude:m.lat,longitude:m.lon},radius:200}}}),signal:AbortSignal.timeout(6000)});
 if(!r.ok)throw Error("search "+r.status);
 const p=(await r.json())?.places?.[0];const ok=p&&typeof p.id==="string"&&/^[A-Za-z0-9_-]{10,255}$/.test(p.id)&&p.location&&Number.isFinite(p.location.latitude)&&Number.isFinite(p.location.longitude)&&metersApart(m.lat,m.lon,p.location.latitude,p.location.longitude)<=250;
 const id=ok?p.id:null;try{await serviceRpc("mosque_place_put",{p_osm_key:key,p_place_id:id});}catch{}return id;}
async function mosquePhoto(key){const gk=placesKey(),m=MOSQUE_INDEX.get(key);if(!gk||!m)return {photo:null};const id=await googlePlaceFor(key,m,gk);if(!id)return {photo:null};
 const d=await fetch("https://places.googleapis.com/v1/places/"+encodeURIComponent(id),{headers:{"X-Goog-Api-Key":gk,"X-Goog-FieldMask":"photos"},signal:AbortSignal.timeout(6000)});if(!d.ok)throw Error("details "+d.status);
 const ph=(await d.json())?.photos?.[0];if(!ph||typeof ph.name!=="string"||!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(ph.name))return {photo:null};
 const media=await fetch("https://places.googleapis.com/v1/"+ph.name+"/media?maxWidthPx=240&maxHeightPx=240&skipHttpRedirect=true",{headers:{"X-Goog-Api-Key":gk},signal:AbortSignal.timeout(6000)});if(!media.ok)throw Error("media "+media.status);
 const uri=(await media.json())?.photoUri;if(typeof uri!=="string"||!/^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//.test(uri))return {photo:null};
 const credit=(Array.isArray(ph.authorAttributions)?ph.authorAttributions:[]).slice(0,2).map(a=>{const n=typeof a?.displayName==="string"?a.displayName.replace(/[\u0000-\u001f]/g,"").slice(0,80):"";let u=typeof a?.uri==="string"?a.uri:"";if(u.startsWith("//"))u="https:"+u;return {name:n,uri:/^https:\/\/(www\.|maps\.)?google\.com\//.test(u)?u:""};}).filter(a=>a.name);
 return {photo:{uri,credit}};}
'''
swap_ts("Deno.serve(async req=>{", PLACES_TS + "Deno.serve(async req=>{")
swap_ts(' if(u.searchParams.get("api")==="settings"){', ''' if(u.searchParams.get("api")==="mosque-photo"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only photos"},405);
  const key=u.searchParams.get("osm")||"";
  if(!/^(node|way|relation)\\/[0-9]{1,15}$/.test(key)||!MOSQUE_INDEX.has(key))return send({error:"Unknown mosque"},404);
  if(!placesKey())return send({photo:null,enabled:false});
  try{const res=await mosquePhoto(key);return new Response(req.method==="HEAD"?null:JSON.stringify(res),{headers:{...payloadHeaders,"cache-control":"public,max-age=3600"}});}
  catch{return send({photo:null,error:"Photo service unavailable"},503);}
 }
 if(u.searchParams.get("api")==="settings"){''')
for _ in range(2):
    pass
assert base.count("maps:mapsSetting()") == 2
base = base.replace("maps:mapsSetting()", "maps:mapsSetting(),photos:{enabled:Boolean(placesKey())}")
swap_ts("img-src 'self' data: https://api.maptiler.com;", "img-src 'self' data: https://api.maptiler.com https://*.googleusercontent.com;")

m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1))
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v26.html').write_text(h)
Path('app/snapshots/live-v26.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v26 written: index.ts', len(base), 'html', len(h))
