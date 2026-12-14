import assert from 'node:assert/strict';
import {route,secureHtml,safeUpstreamPolicy} from './api/bridge.js'
import handler from './api/bridge.js';
let n=0;function check(name,run){run();n++;console.log('PASS',name)}
check('fixed-origin only, consumer and staff route',()=>{assert.equal(route('/?api=status').target.hostname,'tkcgbjttebqqgwdmzzhm.supabase.co');assert.equal(route('/?api=status',true).target.pathname,'/functions/v1/muslim-lanka-combined-stage');assert.equal(route('/functions/v1/muslim-lanka-staff').target.pathname,'/functions/v1/muslim-lanka-staff');assert.equal(route('/unexpected'),null);assert.equal(route('/?url=https://evil.test').target.hostname,'tkcgbjttebqqgwdmzzhm.supabase.co')});
check('nonce-bound consumer CSP only grants same-origin worker',()=>{const h=secureHtml('<!doctype html><script nonce="0123456789abcdef"></script>',false);assert.ok(h.includes("worker-src 'self'"));assert.ok(h.includes("script-src 'nonce-0123456789abcdef'"));assert.ok(!h.includes("'unsafe-eval'"));assert.ok(!h.replace("img-src 'self' data: blob: https://api.maptiler.com https://*.googleusercontent.com https://tkcgbjttebqqgwdmzzhm.supabase.co https://upload.wikimedia.org https://*.fbcdn.net;","").replace("media-src 'self' blob: https://cdn.islamic.network https://cdn.aladhan.com;","").includes("https://"))});
check('staff CSP unchanged and no worker access',()=>{const h=secureHtml('<!doctype html><script nonce="0123456789abcdef"></script>',true);assert.ok(h.includes("frame-ancestors 'none'"));assert.ok(h.includes("connect-src 'self' https://tkcgbjttebqqgwdmzzhm.supabase.co"));assert.ok(!h.includes('worker-src'))});
check('unexpected/multiple nonces fail closed',()=>{assert.equal(secureHtml('<script></script>',false),null);assert.equal(secureHtml('<script nonce="0123456789abcdef"></script><script nonce="1111111111111111"></script>',false),null)});

check('v54: the app server policy is used only when it is strict',()=>{
 const N='0123456789abcdef',html='<!doctype html><script nonce="'+N+'"></script>';
 const good="default-src 'none'; base-uri 'none'; frame-ancestors 'self'; worker-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'nonce-"+N+"'; img-src 'self' data:; media-src 'self' blob: https://cdn.islamic.network https://cdn.aladhan.com https://everyayah.com; font-src 'self'";
 assert.equal(secureHtml(html,false,good),good);assert.ok(safeUpstreamPolicy(good,N));
 for(const bad of [good.replace("default-src 'none'","default-src *"),good.replace("'nonce-"+N+"'","'nonce-"+N+"' 'unsafe-inline'"),good.replace("'nonce-"+N+"'","'nonce-ffffffffffffffff'"),
  good.replace("connect-src 'self'","connect-src 'self' https://evil.example"),good+"; img-src *",good.replace("media-src","media-src http://plain.example"),good.replace("base-uri 'none'; ",""),
  good+"; script-src-elem 'unsafe-eval'",good.replace("font-src 'self'","font-src 'unsafe-inline'"),good+"\nx",""]){
  assert.equal(safeUpstreamPolicy(bad,N),false,bad);const fallback=secureHtml(html,false,bad);assert.ok(fallback.includes("script-src 'nonce-"+N+"'")&&!fallback.includes('evil'))}
 assert.equal(secureHtml(html,true,good).includes("frame-ancestors 'none'"),true,'staff never takes the upstream policy');
});
check('v54: fallback policy allows Quran recitation and adhan audio, fonts only from the app',()=>{const h=secureHtml('<!doctype html><script nonce="0123456789abcdef"></script>',false);assert.ok(h.includes("media-src 'self' blob: https://cdn.islamic.network https://cdn.aladhan.com"));assert.ok(h.includes("font-src 'self'"))});
check('v59: fallback policy shows planner photo attachments (blob: images) and still no remote scripts',()=>{const h=secureHtml('<!doctype html><script nonce="0123456789abcdef"></script>',false);assert.ok(/img-src 'self' data: blob: /.test(h)&&!/script-src[^;]*blob:/.test(h))});

const old=globalThis.fetch;let requested='';
globalThis.fetch=async url=>{requested=String(url);return new Response(JSON.stringify({items:[{name:'fixture'}]}),{status:200,headers:{'content-type':'application/json','cache-control':'public,max-age=3600'}})};
const headers={};let status,body;const res={setHeader(k,v){headers[k]=v},status(s){status=s;return this},end(b){body=b;return this}};
await handler({method:'GET',url:'/?api=mosques',headers:{}},res);
assert.equal(status,200);assert.ok(requested.includes('supabase.co/functions/v1/muslim-lanka-web?api=mosques'));assert.equal(headers['x-muslim-lanka-html-bridge'],'14');assert.equal(JSON.parse(body).items[0].name,'fixture');assert.equal(headers['cache-control'],'public,max-age=3600');globalThis.fetch=old;
n++;console.log('PASS mosque endpoint uses fixed origin with cache headers, not external provider');
// v62 (bridge 14): the Vercel OIDC token goes only to the app server's identify route; previews use the stage app.
{const seen=[];globalThis.fetch=async(url,init)=>{seen.push({url:String(url),headers:init.headers});return new Response('{}',{status:200,headers:{'content-type':'application/json'}})};
 const tok='eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJlLXBhcnQ';const mk=()=>({setHeader(){},status(){return this},end(){return this}});
 await handler({method:'POST',url:'/?api=identify',headers:{'content-type':'application/json','x-vercel-oidc-token':tok},body:'{"code":"4796027481798"}'},mk());
 await handler({method:'POST',url:'/?api=lookup',headers:{'content-type':'application/json','x-vercel-oidc-token':tok},body:'{"kind":"product","q":"x"}'},mk());
 await handler({method:'GET',url:'/?api=identify',headers:{'x-vercel-oidc-token':tok}},mk());
 await handler({method:'POST',url:'/?api=identify',headers:{'content-type':'application/json','x-vercel-oidc-token':'bad token with spaces'},body:'{}'},mk());
 assert.equal(seen[0].headers['x-ml-ai-token'],tok);assert.ok(seen[0].url.startsWith('https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-web?api=identify'));
 assert.equal(seen[1].headers['x-ml-ai-token'],undefined,'not for other routes');assert.equal(seen[2].headers['x-ml-ai-token'],undefined,'not for GET');assert.equal(seen[3].headers['x-ml-ai-token'],undefined,'malformed token dropped');
 process.env.VERCEL_ENV='preview';seen.length=0;await handler({method:'GET',url:'/?api=status',headers:{}},mk());delete process.env.VERCEL_ENV;
 assert.ok(seen[0].url.includes('/functions/v1/muslim-lanka-combined-stage?'),'preview deployments use stage');
 n++;console.log('PASS bridge 14: OIDC token only to the identify route; previews use stage')}
globalThis.fetch=old;console.log(n,'tests passed');
