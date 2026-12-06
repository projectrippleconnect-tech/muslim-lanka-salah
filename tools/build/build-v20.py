import json,re
from pathlib import Path
base=Path('release/v19-rollback.ts').read_text()
m=re.search(r'const salahHtml=(".*");\n',base)
html=json.loads(m.group(1))
snapshot=json.loads(Path('data/mosques/mosque-snapshot-v20.json').read_text())
sj=json.dumps(snapshot,ensure_ascii=False,separators=(',',':'))
safe=sj.replace('<','\\u003c').replace('>','\\u003e').replace('&','\\u0026').replace('\u2028','\\u2028').replace('\u2029','\\u2029')
start=html.index('function mosqueDataValid(');end=html.index('function openNearby()',start)
html=html[:start]+Path('app/nearby/nearby-v20.js').read_text().replace('__SNAPSHOT__',safe)+html[end:]
html=html.replace('startGps(true);loadMosques(true)','startGps(true);loadMosques()')
html=html.replace('if(live.pos)loadMosques();renderNearby()','loadMosques();renderNearby()')
html=html.replace('if(!live.pos)startGps(true);else loadMosques(true);renderNearby();','if(!live.pos)startGps(true);loadMosques();renderNearby();')
html=html.replace('id="mosqueStatus" role="status"></p>','id="mosqueStatus" role="status"></p><div class="mosque-search"><input type="search" id="mosqueSearchInput" aria-label="Search mosque names across Sri Lanka" maxlength="100" placeholder="Search mosque names across Sri Lanka"><button id="mosqueRefresh" type="button">Update map directory</button></div>')
html=html.replace("function initLive(){","function initLive(){$('mosqueSearchInput').addEventListener('input',renderNearby);$('mosqueRefresh').onclick=()=>loadMosques(true);")
html=html.replace('Saved map data · sources and open licences','Download mapped mosque data · sources and open licence')
html=html.replace('muslim-lanka-salah-public-v2','muslim-lanka-salah-public-v3')
html=html.replace('body.includes(\'id="todayTab"\')','body.includes(\'id="todayTab"\')&&body.includes(\'id="mosqueSearchInput"\')')
html=html.replace('</style>','.mosque-search{display:flex;align-items:stretch;gap:8px;flex-wrap:wrap;margin:12px 0}.mosque-search input{flex:1;min-width:180px;width:100%;border:1px solid #d8e6da;border-radius:12px;padding:11px 12px;background:white;font:inherit;color:#173e31}.mosque-search button{border:1px solid #d8e6da;background:#f3f7f2;color:#145a4c;border-radius:12px;padding:10px 12px;font:inherit;font-size:12px}.mosque-attribution{display:block;font-size:10px;color:#536d60;line-height:1.5}</style>',1)
base=base[:m.start(1)]+json.dumps(html,ensure_ascii=False)+base[m.end(1):]
start=base.index('// A single public, country-wide map dataset;');end=base.index('Deno.serve(async req=>',start)
base=base[:start]+'const MOSQUE_SNAPSHOT_DATA='+sj+';\n\n'+base[end:]
start=base.index(' if(u.searchParams.get("api")==="mosque-snapshot")');end=base.index(' if(u.searchParams.get("asset")==="manifest")',start)
# worker branch is on same line immediately following old snapshot
worker_start=base.index('if(u.searchParams.get("asset")==="sw")',start)
base=base[:start]+''' if(["mosques","mosque-snapshot"].includes(u.searchParams.get("api")||"")){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only map directory"},405);
  return new Response(req.method==="HEAD"?null:JSON.stringify(MOSQUE_SNAPSHOT_DATA),{headers:{...payloadHeaders,"cache-control":"public,max-age=3600,stale-while-revalidate=86400"}});
 }
 '''+base[worker_start:]
start=base.index(' if(u.searchParams.get("api")==="mosques"){');end=base.index(' if(u.searchParams.get("api")==="status")',start)
base=base[:start]+base[end:]
sw=Path('app/service-worker/prayer-sw-v19.js').read_text();n=sw.replace('muslim-lanka-salah-public-v2','muslim-lanka-salah-public-v3')
n=n.replace("html.includes('id=\"todayTab\"')","html.includes('id=\"todayTab\"')&&html.includes('id=\"mosqueSearchInput\"')")
assert json.dumps(sw,ensure_ascii=False) in base
base=base.replace(json.dumps(sw,ensure_ascii=False),json.dumps(n,ensure_ascii=False),1)
Path('app/service-worker/prayer-sw-v20.js').write_text(n)
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v20.html').write_text(html)
Path('app/snapshots/live-v20.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>',html,re.S)[-1])
print(len(base),len(html),len(snapshot['items']))
