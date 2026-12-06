"""Create v25 from the exact v24 release (release/index-v24.ts).

Nearby mosques, owner request 2026-12-06:
  1. The arrow button launches turn-by-turn navigation directly (Google Maps, dir_action=navigate),
     walking for mosques within 1.5 km, driving beyond. Only the destination is sent.
  2. A small map thumbnail beside each mosque and an in-app mosque map (drag, +/-, tap a pin to
     navigate), drawn by a tiny built-in tile renderer (no external script). Tiles come from MapTiler.
     The key lives only in the Supabase secret MAPTILER_KEY and reaches the app via ?api=settings;
     without it, the app shows the previous mosque icon and no map (safe fallback).
  3. Status text updated for automatic ACJU times ("ACJU times · choose your zone").
CSP: img-src gains https://api.maptiler.com (Edge Function here; Vercel bridge separately).
Outputs release/index.ts (v25), live-v25.html, live-v25.mjs. Rollback: release/index-v24.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v24.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))
TILE_HOST = 'https://api.maptiler.com'


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


def swap_ts(old, new):
    global base
    assert base.count(old) == 1, (old[:100], base.count(old))
    base = base.replace(old, new, 1)


# ---- remote settings: maps block (validated tile template) ----
swap("discover:{enabled:true}});\nfunction cleanText(", "discover:{enabled:true},maps:{enabled:false,tiles:''}});\nfunction cleanText(")
swap("o={announcement:{...d.announcement,text:{...d.announcement.text}},hijri:{...d.hijri},discover:{...d.discover}};",
     "o={announcement:{...d.announcement,text:{...d.announcement.text}},hijri:{...d.hijri},discover:{...d.discover},maps:{...d.maps}};")
swap("if(r.discover&&typeof r.discover==='object')o.discover.enabled=r.discover.enabled!==false;return o}",
     "if(r.discover&&typeof r.discover==='object')o.discover.enabled=r.discover.enabled!==false;const mp=r.maps;if(mp&&typeof mp==='object'&&mp.enabled===true&&validTileTemplate(mp.tiles))o.maps={enabled:true,tiles:mp.tiles};return o}\nfunction validTileTemplate(t){return typeof t==='string'&&t.length<=300&&t.startsWith('" + TILE_HOST + "/')&&t.includes('{z}')&&t.includes('{x}')&&t.includes('{y}')&&!/[\\s\"'<>]/.test(t)}")

# ---- map helpers (pure math is unit-tested) ----
MAP_JS = r'''const MAP_TILE=256;
function lonToX(lon,z){return (lon+180)/360*2**z*MAP_TILE}
function latToY(lat,z){const r=Math.min(85.0511,Math.max(-85.0511,lat))*Math.PI/180;return (1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z*MAP_TILE}
function xToLon(x,z){return x/(2**z*MAP_TILE)*360-180}
function yToLat(y,z){const n=Math.PI-2*Math.PI*y/(2**z*MAP_TILE);return 180/Math.PI*Math.atan(0.5*(Math.exp(n)-Math.exp(-n)))}
function tileUrl(z,x,y){const n=2**z;if(y<0||y>=n)return '';x=((x%n)+n)%n;return mlRemote.maps.tiles.replace('{z}',z).replace('{x}',x).replace('{y}',y)}
function navigateUrl(lat,lon,km){return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(Number(lat).toFixed(6)+','+Number(lon).toFixed(6))+'&travelmode='+(Number.isFinite(km)&&km<=1.5?'walking':'driving')+'&dir_action=navigate'}
function tileImg(src,left,top,size){const i=document.createElement('img');i.src=src;i.alt='';i.loading='lazy';i.decoding='async';i.referrerPolicy='origin';i.draggable=false;i.width=size;i.height=size;i.style.cssText='position:absolute;left:'+left+'px;top:'+top+'px;width:'+size+'px;height:'+size+'px';return i}
function mosqueThumb(m){const box=safeElement('span','mosque-marker');if(!mlRemote.maps.enabled){box.textContent='⌖';return box}box.classList.add('has-map');const z=16,px=lonToX(m.lon,z),py=latToY(m.lat,z),tx=Math.floor(px/MAP_TILE),ty=Math.floor(py/MAP_TILE),cx=28,cy=28;for(const dx of [-1,0,1])for(const dy of [-1,0,1]){const left=Math.round(cx-(px-(tx+dx)*MAP_TILE)),top=Math.round(cy-(py-(ty+dy)*MAP_TILE));if(left>56||top>56||left+MAP_TILE<0||top+MAP_TILE<0)continue;const src=tileUrl(z,tx+dx,ty+dy);if(src)box.append(tileImg(src,left,top,MAP_TILE))}box.append(safeElement('span','map-pin'));return box}
let mosqueMapState=null;
function renderMosqueMap(items,pos){const wrap=$('mosqueMap');if(!wrap)return;const on=mlRemote.maps.enabled;$('mosqueMapToggle').hidden=!on;if(!on||!mosqueMapState?.open){wrap.hidden=true;return}wrap.hidden=false;const st=mosqueMapState;if(!st.center){const c=pos||items[0]||{lat:7.87,lon:80.77};st.center={lat:c.lat,lon:c.lon};st.z=pos||items[0]?15:8}st.items=items;st.pos=pos;drawMosqueMap()}
function drawMosqueMap(){const st=mosqueMapState,wrap=$('mosqueMap'),view=wrap.querySelector('.map-view');const w=view.clientWidth||320,hgt=view.clientHeight||300,z=st.z,cx=lonToX(st.center.lon,z),cy=latToY(st.center.lat,z),ox=cx-w/2,oy=cy-hgt/2;const layer=safeElement('div','map-layer');for(let tx=Math.floor(ox/MAP_TILE);tx<=Math.floor((ox+w)/MAP_TILE);tx++)for(let ty=Math.floor(oy/MAP_TILE);ty<=Math.floor((oy+hgt)/MAP_TILE);ty++){const src=tileUrl(z,tx,ty);if(src)layer.append(tileImg(src,Math.round(tx*MAP_TILE-ox),Math.round(ty*MAP_TILE-oy),MAP_TILE))}
for(const m of (st.items||[]).slice(0,30)){const x=lonToX(m.lon,z)-ox,y=latToY(m.lat,z)-oy;if(x<-20||y<-20||x>w+20||y>hgt+20)continue;const b=safeElement('button','map-marker');b.type='button';b.style.left=Math.round(x)+'px';b.style.top=Math.round(y)+'px';const nm=m.unnamed?(mosqueWords[state.lang]||mosqueWords.en).named:m.name;b.setAttribute('aria-label',nm);b.onclick=e=>{e.stopPropagation();showMapCard(m,nm)};layer.append(b)}
if(st.pos){const x=lonToX(st.pos.lon,z)-ox,y=latToY(st.pos.lat,z)-oy;const me=safeElement('span','map-me');me.style.left=Math.round(x)+'px';me.style.top=Math.round(y)+'px';layer.append(me)}view.replaceChildren(layer)}
function showMapCard(m,nm){const card=$('mosqueMap').querySelector('.map-card');card.replaceChildren();card.append(safeElement('strong','',nm));if(m.d!==null&&m.d!==undefined)card.append(safeElement('small','',m.d.toFixed(1)+' '+u('mosqueDistance')));const a=safeElement('a','map-go',u('navigate'));a.href=navigateUrl(m.lat,m.lon,m.d);a.target='_blank';a.rel='noopener noreferrer';card.append(a);card.hidden=false}
function initMosqueMap(){const wrap=$('mosqueMap'),view=wrap.querySelector('.map-view');mosqueMapState={open:false};$('mosqueMapToggle').onclick=()=>{mosqueMapState.open=!mosqueMapState.open;$('mosqueMapToggle').textContent=mosqueMapState.open?u('hideMap'):u('showMap');renderNearby()};
wrap.querySelector('.map-zoom-in').onclick=()=>{const s=mosqueMapState;s.z=Math.min(18,s.z+1);drawMosqueMap()};wrap.querySelector('.map-zoom-out').onclick=()=>{const s=mosqueMapState;s.z=Math.max(7,s.z-1);drawMosqueMap()};
let drag=null;view.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,c:{...mosqueMapState.center},moving:false,id:e.pointerId}});view.addEventListener('pointermove',e=>{if(!drag)return;const s=mosqueMapState,z=s.z,dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moving){if(Math.hypot(dx,dy)<6)return;drag.moving=true;try{view.setPointerCapture(drag.id)}catch{}}s.center={lon:xToLon(lonToX(drag.c.lon,z)-dx,z),lat:yToLat(latToY(drag.c.lat,z)-dy,z)};view.querySelector('.map-layer').style.transform='translate('+dx+'px,'+dy+'px)'});
const end=()=>{if(drag){const moved=drag.moving;drag=null;if(moved)drawMosqueMap()}};view.addEventListener('pointerup',end);view.addEventListener('pointercancel',end);wrap.querySelector('.map-card').onclick=e=>e.stopPropagation()}
'''
swap("function safeMapLink(name,lat,lon){const a=safeElement('a','mosque-directions','↗');a.href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(lat+','+lon);",
     MAP_JS + "function safeMapLink(name,lat,lon,km){const a=safeElement('a','mosque-directions','➤');a.href=navigateUrl(lat,lon,km);")
swap("row.append(safeElement('span','mosque-marker','⌖'),body,safeMapLink(name,m.lat,m.lon));list.append(row);",
     "row.append(mosqueThumb(m),body,safeMapLink(name,m.lat,m.lon,m.d));list.append(row);")
# map panel markup, before the results list, and redraw hook
swap('<div id="mosqueResults"></div>',
     '<button id="mosqueMapToggle" class="map-toggle" type="button" hidden>Show map</button><div id="mosqueMap" class="mosque-map" hidden><div class="map-view" role="application" aria-label="Mosque map"></div><div class="map-controls"><button type="button" class="map-zoom-in" aria-label="Zoom in">+</button><button type="button" class="map-zoom-out" aria-label="Zoom out">−</button></div><div class="map-card" hidden></div><div class="map-attrib">© MapTiler © OpenStreetMap contributors</div></div><div id="mosqueResults"></div>')
swap("list.dataset.key=key;list.replaceChildren();", "list.dataset.key=key;list.replaceChildren();renderMosqueMap(items,valid?p:null);")
swap("const key=JSON.stringify(items.map(m=>[m.osm_id,m.osm_type,m.name,m.lat,m.lon,m.d===null?null:m.d.toFixed(1)]))+state.lang;",
     "const key=JSON.stringify(items.map(m=>[m.osm_id,m.osm_type,m.name,m.lat,m.lon,m.d===null?null:m.d.toFixed(1)]))+state.lang+mlRemote.maps.enabled+(mosqueMapState?.open?1:0);")
swap("$('mosqueRefresh').onclick=()=>loadMosques(true);", "$('mosqueRefresh').onclick=()=>loadMosques(true);initMosqueMap();")
# redraw the list when remote settings (maps) change
swap("function paintRemote(){", "function paintRemote(){try{if($('mosqueResults'))renderNearby()}catch{}")
swap('.hijri{font-size:11px;', '.mosque-marker.has-map{position:relative;overflow:hidden;width:56px;height:56px;border-radius:12px;background:#e7efe6;padding:0}.map-pin{position:absolute;left:22px;top:16px;width:12px;height:12px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#145a4c;border:2px solid #fff;box-shadow:0 1px 3px #0005}.map-toggle{margin:4px 0 10px;border:1px solid #d8e6da;background:#145a4c;color:#fff;border-radius:12px;padding:10px 14px;font:inherit;font-size:13px;font-weight:700}.mosque-map{position:relative;height:300px;border-radius:16px;overflow:hidden;border:1px solid #d8e6da;margin-bottom:12px;background:#e7efe6}.map-view{position:absolute;inset:0;touch-action:none;cursor:grab}.map-layer{position:absolute;inset:0}.map-marker{position:absolute;width:22px;height:22px;margin:-22px 0 0 -11px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#145a4c;border:2px solid #fff;box-shadow:0 1px 4px #0006;padding:0}.map-me{position:absolute;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;background:#2a7de1;border:3px solid #fff;box-shadow:0 0 0 6px #2a7de133}.map-controls{position:absolute;right:8px;top:8px;display:grid;gap:6px}.map-controls button{width:40px;height:40px;border-radius:10px;border:1px solid #d8e6da;background:#fff;color:#145a4c;font-size:22px;font-weight:700}.map-card{position:absolute;left:8px;right:56px;bottom:26px;background:#fff;border-radius:12px;padding:10px 12px;box-shadow:0 4px 14px #0003;display:grid;gap:4px;font-size:13px}.map-go{justify-self:start;background:#145a4c;color:#fff;border-radius:9px;padding:8px 12px;text-decoration:none;font-weight:700}.map-attrib{position:absolute;right:4px;bottom:2px;font-size:9px;color:#33443a;background:#ffffffcc;padding:1px 4px;border-radius:4px}.hijri{font-size:11px;')

# ---- words (en/ta/si); also fix the outdated "confirm zone and times" status ----
WORDS = {'en': dict(navigate="Start navigation", showMap="Show map", hideMap="Hide map"),
         'ta': dict(navigate="வழிகாட்டலைத் தொடங்கு", showMap="வரைபடத்தைக் காட்டு", hideMap="வரைபடத்தை மறை"),
         'si': dict(navigate="මඟ පෙන්වීම අරඹන්න", showMap="සිතියම පෙන්වන්න", hideMap="සිතියම සඟවන්න")}
PREVIEW = {'en': "ACJU times · choose your zone", 'ta': "ACJU நேரங்கள் · பகுதியைத் தேர்வு செய்க", 'si': "ACJU වේලාවන් · ඔබේ කලාපය තෝරන්න"}
ui_start = h.index('const UI={')
for lang in ['en', 'ta', 'si']:
    i = h.index(lang + ':{', ui_start); j = h.index('hijriNote:', i); k = h.index('"', h.index('"', j) + 1) + 1
    h = h[:k] + ''.join(',%s:%s' % (n, json.dumps(v, ensure_ascii=False)) for n, v in WORDS[lang].items()) + h[k:]
OLD_PREVIEW = {'en': "Reference · confirm zone and times", 'ta': "குறிப்பு · பகுதியை உறுதிசெய்க", 'si': "කාලසටහන · කලාපය තහවුරු කරන්න"}
for lang in ['en', 'ta', 'si']:
    swap('sourcePreview:' + json.dumps(OLD_PREVIEW[lang], ensure_ascii=False), 'sourcePreview:' + json.dumps(PREVIEW[lang], ensure_ascii=False))
# toggle label follows language
swap("function paintNew(){paintRemote();", "function paintNew(){paintRemote();if($('mosqueMapToggle'))$('mosqueMapToggle').textContent=mosqueMapState?.open?u('hideMap'):u('showMap');")

# ---- backend: maps block from the MAPTILER_KEY secret; CSP allows tile images ----
swap_ts('return {settings:sanitizeSettings(Object.fromEntries(rows.filter(x=>x&&typeof x.key==="string").map(x=>[x.key,x.value]))),source:"database",as_of:asOf};}catch{return {settings:sanitizeSettings(null),source:"defaults",as_of:null};}}',
        'return {settings:{...sanitizeSettings(Object.fromEntries(rows.filter(x=>x&&typeof x.key==="string").map(x=>[x.key,x.value]))),maps:mapsSetting()},source:"database",as_of:asOf};}catch{return {settings:{...sanitizeSettings(null),maps:mapsSetting()},source:"defaults",as_of:null};}}\nfunction mapsSetting(){const k=Deno.env.get("MAPTILER_KEY")||"";return /^[A-Za-z0-9_-]{10,80}$/.test(k)?{enabled:true,tiles:"' + TILE_HOST + '/maps/streets-v2/256/{z}/{x}/{y}.png?key="+k}:{enabled:false,tiles:""};}')
swap_ts("img-src 'self' data:; media-src 'self' blob:\"};", "img-src 'self' data: " + TILE_HOST + "; media-src 'self' blob:\"};")

m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1))
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v25.html').write_text(h)
Path('app/snapshots/live-v25.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v25 written: index.ts', len(base), 'html', len(h))
