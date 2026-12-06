import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const ts=fs.readFileSync('release/index.ts','utf8');
const html=fs.readFileSync('live-v33.html','utf8');
const mjs=fs.readFileSync('live-v33.mjs','utf8');
let n=0;const test=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json'}});
function boot(budget){
 const calls=[];let handler;
 const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:'public',SUPABASE_SERVICE_ROLE_KEY:'server-only'};
 const fetch=async(url,init={})=>{
  const u=String(url);calls.push({u,init});
  if(u.endsWith('/rest/v1/rpc/salah_take_budget'))return budget===undefined?json({},503):json(budget);
  if(u.endsWith('/rest/v1/rpc/catalog_search'))return json([]);
  throw Error('unmocked network');
 };
 const ctx={Deno:{serve:h=>{handler=h},env:{get:k=>env[k]}},Response,Request,URL,URLSearchParams,Headers,crypto,JSON,Intl,Date,Math,AbortSignal,TextEncoder,TextDecoder,Uint8Array,Number,Array,Object,String,Set,Map,Promise,Error,RegExp,encodeURIComponent,decodeURIComponent,fetch,console};
 vm.runInNewContext(ts+";this.testKey=Array.from(MOSQUE_INDEX.keys())[0]",ctx);
 return {calls,key:ctx.testKey,req:(p,init)=>handler(new Request('https://test.invalid'+p,init))};
}
const post=(body,headers={})=>({method:'POST',body,headers:{'content-type':'application/json',...headers}});
const lookup=JSON.stringify({kind:'product',q:'tea'});
await test('distributed quota denial stops valid lookup before any catalog access',async()=>{
 const a=boot(false);const r=await a.req('/?api=lookup',post(lookup));
 assert.equal(r.status,429);assert.equal(r.headers.get('retry-after'),'60');assert.equal(a.calls.length,1);
 assert.equal(JSON.parse(a.calls[0].init.body).p_bucket,'lookup');assert.ok(!(await r.text()).includes('server-only'));
});
await test('missing quota database fails closed',async()=>{
 const a=boot(undefined);assert.equal((await a.req('/?api=lookup',post(lookup))).status,503);assert.equal(a.calls.length,1);
});
await test('allowed lookup passes to catalog with anonymous credential',async()=>{
 const a=boot(true);assert.equal((await a.req('/?api=lookup',post(lookup))).status,200);
 assert.equal(a.calls.length,2);assert.equal(a.calls[0].init.headers.apikey,'server-only');assert.equal(a.calls[1].init.headers.apikey,'public');
});
await test('bad and oversized requests are rejected before spending quota',async()=>{
 const a=boot(true);
 for(const [b,s] of [['{',400],[JSON.stringify({kind:'product',q:'x'.repeat(3000)}),413],[JSON.stringify({kind:'product',q:'x'.repeat(101)}),400]])assert.equal((await a.req('/?api=lookup',post(b))).status,s);
 assert.equal((await a.req('/?api=lookup',post(lookup,{'content-length':'4000'}))).status,413);
 assert.equal(a.calls.length,0);
});
await test('valid photo HEAD or unknown photo does not spend quota; valid GET fails closed',async()=>{
 const a=boot(false);
 const key=a.key;
 const p='/?api=mosque-photo&osm='+encodeURIComponent(key);
 assert.equal((await a.req('/?api=mosque-photo&osm=way%2F1')).status,404);
 assert.equal((await a.req(p,{method:'HEAD'})).status,200);assert.equal(a.calls.length,0);
 assert.equal((await a.req(p)).status,429);assert.equal(a.calls.length,1);
 assert.equal(JSON.parse(a.calls[0].init.body).p_bucket,'photo');
});
await test('privacy policy is script-free and available in three languages',async()=>{
 const a=boot(true),r=await a.req('/?asset=privacy'),body=await r.text();
 assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/default-src 'none'/);assert.ok(!/<script/i.test(body));
 for(const l of ['en','ta','si'])assert.ok(body.includes('lang="'+l+'"'));assert.equal(a.calls.length,0);
});
await test('imagery defaults off, both providers use local consent, no prayer history requests',()=>{
 assert.ok(mjs.includes('let imageryConsent=false')&&mjs.includes('return imageryConsent&&mlRemote.maps.enabled===true')&&mjs.includes('return imageryConsent&&mlRemote.photos.enabled===true'));
 assert.ok(mjs.includes("localStorage.removeItem('ml.onlineImageryConsent.v1')")&&mjs.includes("referrerPolicy='no-referrer'"));
 assert.ok(html.includes('id="privacyPolicy"'));
 const fj=mjs.slice(mjs.indexOf('// ---- v31/v32: Rijal Al-Fajr'),mjs.indexOf("document.querySelectorAll('.nav-button').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));"));
 assert.ok(!/fetch\(|sendBeacon|XMLHttpRequest|WebSocket/.test(fj));
 assert.ok(mjs.includes("localStorage.removeItem('ml.fajr.v1')}catch{toast(u('fjSaveFail'));return}"));
});
console.log('TOTAL PASSED '+n);
