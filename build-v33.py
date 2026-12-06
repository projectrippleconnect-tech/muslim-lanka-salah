"""Build security hardening candidate v33 from the immutable v32 rollback."""
from pathlib import Path
import json, re
base = Path('release/index-v32.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
assert m
h = json.loads(m.group(1))
def unique(s, a, b):
    assert s.count(a) == 1, (a[:100], s.count(a))
    return s.replace(a, b, 1)
def hs(a,b):
    global h
    h=unique(h,a,b)
def bs(a,b):
    global base
    base=unique(base,a,b)
# Online imagery is opt-in per device. Mosque names, distance, prayer times and Qibla stay local.
hs('<button id="mosqueMapToggle"', '<button type="button" class="map-toggle" id="onlineImageryToggle" aria-pressed="false"></button><p class="osm-credit" id="onlineImageryNote"></p><button id="mosqueMapToggle"')
toggle = """const imageryWords={en:{on:'Enable online maps and photos',off:'Disable online maps and photos',note:'Optional: online map and photo requests reveal the area shown and network details to their providers. Mosque names and distances work without imagery.',policy:'Privacy policy'},ta:{on:'இணைய வரைபடங்கள் மற்றும் படங்களை இயக்குக',off:'இணைய வரைபடங்கள் மற்றும் படங்களை நிறுத்துக',note:'விருப்பம்: இணைய வரைபடங்கள் மற்றும் படக் கோரிக்கைகள் காட்டப்படும் பகுதியையும் பிணையத் தகவலையும் வழங்குநர்களுக்குத் தெரிவிக்கலாம். பள்ளிவாசல் பெயர்களும் தூரங்களும் படங்கள் இல்லாமலும் செயல்படும்.',policy:'தனியுரிமைக் கொள்கை'},si:{on:'මාර්ගගත සිතියම් සහ ඡායාරූප සක්‍රීය කරන්න',off:'මාර්ගගත සිතියම් සහ ඡායාරූප අක්‍රීය කරන්න',note:'විකල්පය: මාර්ගගත සිතියම් සහ ඡායාරූප ඉල්ලීම්වලින් පෙන්වන ප්‍රදේශය හා ජාල තොරතුරු සැපයුම්කරුවන්ට හෙළි විය හැක. පල්ලි නම් හා දුර ඡායාරූප නොමැතිව ක්‍රියා කරයි.',policy:'පෞද්ගලිකත්ව ප්‍රතිපත්තිය'}};
let imageryConsent=false;
try{imageryConsent=localStorage.getItem('ml.onlineImageryConsent.v1')==='true'}catch{}
function onlineMapsAllowed(){return imageryConsent&&mlRemote.maps.enabled===true}
function onlinePhotosAllowed(){return imageryConsent&&mlRemote.photos.enabled===true}
function paintImageryConsent(){
 const t=$('onlineImageryToggle'),note=$('onlineImageryNote'),w=imageryWords[state.lang]||imageryWords.en;
 t.textContent=imageryConsent?w.off:w.on;t.setAttribute('aria-pressed',String(imageryConsent));note.textContent=w.note;
}
function changeImageryConsent(){
 imageryConsent=!imageryConsent;
 try{if(imageryConsent)localStorage.setItem('ml.onlineImageryConsent.v1','true');else localStorage.removeItem('ml.onlineImageryConsent.v1')}catch{imageryConsent=false}
 if(!imageryConsent){photoObserver?.disconnect();if(mosqueMapState){mosqueMapState.open=false;mosqueMapState.center=null;mosqueMapState.pos=null;const view=$('mosqueMap')?.querySelector('.map-view');view?.replaceChildren();}}
 paintImageryConsent();renderNearby()
}
"""
hs('const photoCache=new Map();let photoObserver=null;', toggle+'const photoCache=new Map();let photoObserver=null;')
hs("function observePhoto(box,m){box.dataset.osm", "function observePhoto(box,m){if(!onlinePhotosAllowed())return;box.dataset.osm")
hs("async function loadPhoto(box){const k=box.dataset.osm;if(!k)return;", "async function loadPhoto(box){const k=box.dataset.osm;if(!k||!onlinePhotosAllowed())return;")
hs("p=r.ok?((await r.json())?.photo||null):null;photoCache.set(k,p)}if(!validPhoto(p))return;", "if(!r.ok)return;p=((await r.json())?.photo||null);photoCache.set(k,p)}if(!onlinePhotosAllowed()||!box.isConnected||!validPhoto(p))return;")
# Render flags only (do not change remote settings sanitization).
hs("if(!mlRemote.maps.enabled){box.textContent='⌖';if(mlRemote.photos.enabled)observePhoto(box,m);", "if(!onlineMapsAllowed()){box.textContent='⌖';if(onlinePhotosAllowed())observePhoto(box,m);")
hs("box.append(safeElement('span','map-pin'));if(mlRemote.photos.enabled)observePhoto(box,m);", "box.append(safeElement('span','map-pin'));if(onlinePhotosAllowed())observePhoto(box,m);")
hs("const on=mlRemote.maps.enabled;$('mosqueMapToggle')", "const on=onlineMapsAllowed();$('mosqueMapToggle')")
hs("+state.lang+mlRemote.maps.enabled+mlRemote.photos.enabled+", "+state.lang+onlineMapsAllowed()+onlinePhotosAllowed()+")
hs("function renderNearby(){\n const list=$('mosqueResults');if(!list)return;", "function renderNearby(){\n const list=$('mosqueResults');if(!list)return;paintImageryConsent();")
hs("function initMosqueMap(){const wrap=", "function initMosqueMap(){$('onlineImageryToggle').onclick=changeImageryConsent;paintImageryConsent();const wrap=")
hs("function drawMosqueMap(){const st=", "function drawMosqueMap(){if(!onlineMapsAllowed()||!mosqueMapState?.open||!mosqueMapState.center)return;const st=")
hs("function paint(){paintNew();hacPaint();fjPaint();}", "function paint(){paintNew();hacPaint();fjPaint();paintImageryConsent();}")
# Use no referrer when requesting optional images.
hs("const i=document.createElement('img');i.src=src;i.alt='';", "const i=document.createElement('img');i.referrerPolicy='no-referrer';i.src=src;i.alt='';")
hs("i.referrerPolicy='origin';i.draggable=false", "i.referrerPolicy='no-referrer';i.draggable=false")
# The privacy statement must be visible even if the tracker is hidden or a map is disabled.
hs('<button id="moreFajr">','<button id="privacyPolicy"><span class="more-icon">⌑</span><span><strong id="privacyPolicyLabel">Privacy policy</strong></span><span>↗</span></button><button id="moreFajr">')
hs("function paintImageryConsent(){\n const t=", "function paintImageryConsent(){\n const policy=$('privacyPolicyLabel');if(policy)policy.textContent=(imageryWords[state.lang]||imageryWords.en).policy;\n const t=")
hs("$('moreFajr').onclick=fjOpenTracker;", "$('moreFajr').onclick=fjOpenTracker;$('privacyPolicy').onclick=()=>window.open('https://muslim-lanka-live.vercel.app/?asset=privacy','_blank','noopener,noreferrer');")
# Correct the deletion message: failure must never be reported as success.
hs("try{localStorage.removeItem('ml.fajr.v1')}catch{}fjCal=null;", "try{localStorage.removeItem('ml.fajr.v1')}catch{toast(u('fjSaveFail'));return}fjCal=null;")
# Embed authored, static (non-script) policy.
privacy=Path('docs/privacy-policy.html').read_text()
assert '<script' not in privacy.lower()
bs(' if(u.searchParams.get("asset")==="manifest"){', ' if(u.searchParams.get("asset")==="privacy"){return new Response(req.method==="HEAD"?null:'+json.dumps(privacy,ensure_ascii=False)+',{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","content-security-policy":"default-src \'none\'; base-uri \'none\'; frame-ancestors \'none\'"}});}\n if(u.searchParams.get("asset")==="manifest"){')
# Limit expensive upstream calls globally, independently of Vercel, fail closed on missing quota DB.
budget="""async function budgetResponse(bucket){
 try{const allowed=await serviceRpc("salah_take_budget",{p_bucket:bucket});
  if(allowed===true)return null;
  if(allowed===false)return new Response(JSON.stringify({error:"Request limit reached. Try again later."}),{status:429,headers:{...payloadHeaders,"retry-after":"60"}});
 }catch{}
 return send({error:"Service temporarily unavailable"},503);
}
async function readBoundedJson(req,maxBytes=2048){
 const declared=req.headers.get("content-length");
 if(declared!==null&&(!/^\\d+$/.test(declared)||Number(declared)>maxBytes))return {status:413};
 if(!req.body)return {status:400};
 const reader=req.body.getReader();let size=0;const parts=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel();return {status:413}}parts.push(value)}
  const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength}
  return {body:JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes))};
 }catch{return {status:400}}finally{reader.releaseLock()}
}
"""
bs('function metersApart(a,b,c,d)', budget+'function metersApart(a,b,c,d)')
bs('  try{const res=await freePhoto(key);', '  if(req.method==="HEAD")return new Response(null,{headers:payloadHeaders});\n  const cached=photoMemo.get(key);if(!(cached&&Date.now()-cached.t<3600000)){const limited=await budgetResponse("photo");if(limited)return limited;}\n  try{const res=await freePhoto(key);')
bs('let reqBody;try{const rawBody=await req.text();if(rawBody.length>2048)return send({error:"Request too large"},413);reqBody=JSON.parse(rawBody)}catch{return send({error:"Malformed JSON"},400)}const kind=reqBody?.kind;', 'const parsed=await readBoundedJson(req);if(parsed.status)return send({error:parsed.status===413?"Request too large":"Malformed JSON"},parsed.status);const reqBody=parsed.body,kind=reqBody?.kind;')
bs('  try{\n   const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");\n   if(!base||!key)throw Error("Anonymous gateway unavailable");', '  const limited=await budgetResponse("lookup");if(limited)return limited;\n  try{\n   const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");\n   if(!base||!key)throw Error("Anonymous gateway unavailable");')
# Preserve v31 source and all previous release fixtures. Build v32 deterministically.
base = re.sub(r'const salahHtml=".*";\n', lambda _: 'const salahHtml='+json.dumps(h,ensure_ascii=False)+';\n', base, count=1)
Path('release/index.ts').write_text(base)
Path('live-v33.html').write_text(h)
Path('live-v33.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>',h,re.S)[-1])
print('v33 built',len(base),len(h))
