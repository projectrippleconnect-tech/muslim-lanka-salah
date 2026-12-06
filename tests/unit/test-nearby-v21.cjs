const fs=require('node:fs'),vm=require('node:vm'),a=require('node:assert/strict');
const src=fs.readFileSync('app/snapshots/live-v21.mjs','utf8').split("\n$('settingsButton').onclick=")[0];
function el(){return {children:[],dataset:{},textContent:'',value:'',append(...x){this.children.push(...x)},replaceChildren(){this.children=[]},setAttribute(){}}}
const els=Object.fromEntries(['mosqueResults','mosqueStatus','mosqueSourceNote','mosqueSearchInput','mosqueRefresh'].map(k=>[k,el()]));let network,requests=[],saved=null;
const ctx=vm.createContext({document:{getElementById:k=>els[k],createElement:el},localStorage:{getItem:k=>k==='ml.mosques.v2'?saved:null,setItem:(k,v)=>{if(k==='ml.mosques.v2')saved=v}},Intl,Date,Math,console,AbortSignal,fetch:(url,opts)=>{requests.push([url,opts]);return network()}});
vm.runInContext(src+'\nthis.a={state,live,MOSQUE_SNAPSHOT,loadMosques,renderNearby,mosqueMatches,mosqueDataValid};',ctx);
const x=ctx.a,s=x.MOSQUE_SNAPSHOT,clone=v=>JSON.parse(JSON.stringify(v));
(async()=>{
a.equal(s.items.length,535);a.ok(x.mosqueDataValid(s));a.equal(s.items.filter(m=>!m.unnamed).length,433);a.equal(new Set(s.items.map(m=>m.source_url)).size,535);console.log('PASS 535 unique source-linked coordinates and 433 names');
await x.loadMosques();a.equal(requests.length,0);a.equal(els.mosqueResults.children.length,20);a.ok(els.mosqueStatus.textContent.includes('535'));a.ok(els.mosqueStatus.textContent.includes('without location'));console.log('PASS useful island-wide browse without GPS or network');
els.mosqueSearchInput.value=s.items[0].name.toUpperCase();x.renderNearby();a.ok(els.mosqueResults.children.length>=1);a.ok(els.mosqueResults.children[0].children[1].children[0].textContent.toLowerCase().includes(s.items[0].name.toLowerCase()));a.equal(requests.length,0);console.log('PASS manual name search is local, case insensitive');
els.mosqueSearchInput.value='';x.live.pos={lat:6.9271,lon:79.8612,accuracy:10};await x.loadMosques();let ms=x.mosqueMatches(s.items,x.live.pos,'');a.ok(ms.length>0&&ms.length<=15);a.ok(ms.every((m,i)=>m.d<=25&&(!i||m.d>=ms[i-1].d)));a.equal(requests.length,0);console.log('PASS GPS proximity ranking (15 closest within 25 km), no coordinate transmission');
let bad=clone(s);bad.items[1]=bad.items[0];a.equal(x.mosqueDataValid(bad),false);bad=clone(s);bad.items[0].source_url='https://evil.test';a.equal(x.mosqueDataValid(bad),false);bad=clone(s);bad.as_of='2026-12-03';a.equal(x.mosqueDataValid(bad),false);bad=clone(s);bad.items=bad.items.slice(0,41);a.equal(x.mosqueDataValid(bad),false);console.log('PASS rejection of untrusted, duplicate, downgraded, and tiny payloads');
network=async()=>({ok:false});await x.loadMosques(true);a.equal(requests.length,1);a.equal(requests[0][0],'?api=mosques');a.equal(x.live.mosques,s);a.ok(els.mosqueStatus.textContent.includes('Update unavailable'));a.ok(els.mosqueResults.children.length);console.log('PASS failed explicit update retains usable snapshot');
let newer=clone(s);newer.as_of='2026-12-05';network=async()=>({ok:true,json:async()=>newer});await x.loadMosques(true);a.equal(x.live.mosques.as_of,'2026-12-05');a.ok(saved);console.log('PASS validated newer directory replaces and persists');
network=async()=>({ok:true,json:async()=>s});await x.loadMosques(true);a.equal(x.live.mosques.as_of,'2026-12-05');console.log('PASS stale API cannot downgrade saved data');
els.mosqueSearchInput.value='impossible search';x.renderNearby();a.equal(els.mosqueResults.children.length,0);a.ok(els.mosqueStatus.textContent.includes('No matching'));console.log('PASS missing results explicit, no fake locations');
console.log('TOTAL PASSED 9');
})().catch(e=>{console.error(e);process.exit(1)})
