// Cache only the public Salah landing page, not personal data, staff or live APIs.
const CACHE='muslim-lanka-salah-public-v5';
const PAGE='/';
async function isSalah(response){
 if(!response.ok||!(response.headers.get('content-type')||'').includes('text/html'))return false;
 const html=await response.clone().text();
 return html.includes('id="stickyBar"')&&html.includes('id="stickyPrayer"')&&html.includes('id="todayTab"')&&html.includes('id="mosqueSearchInput"')&&html.includes('const RAMADAN_REFERENCE=')&&html.includes('function fixFromEvent(');
}
async function cacheSalah(response){
 if(!await isSalah(response))return false;
 const cache=await caches.open(CACHE);await cache.put(PAGE,response.clone());return true;
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const response=await fetch(PAGE,{cache:'reload',credentials:'omit',signal:AbortSignal.timeout(8000)});
  if(!await cacheSalah(response))throw Error('Public Salah page unavailable; update not installed');
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('muslim-lanka-salah-public-')&&name!==CACHE)await caches.delete(name);await self.clients.claim()})());
});
// The new page keeps downloading after the old copy is shown (slow connections), so the next open is up to date.
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||req.mode!=='navigate'||url.origin!==self.location.origin||url.pathname!=='/'||url.search)return;
 const network=(async()=>{const r=await fetch(req,{cache:'no-cache'});return {r,ok:await cacheSalah(r)}})();
 event.waitUntil(network.catch(()=>null));
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),hit=await cache.match(PAGE),cached=hit&&await isSalah(hit)?hit:null;
  const wait=cached?new Promise(res=>setTimeout(()=>res(null),10000)):new Promise(()=>{});
  const got=await Promise.race([network.catch(()=>null),wait]);
  if(got&&(got.ok||(got.r.status>=400&&got.r.status<500)))return got.r;
  if(cached)return cached;
  if(got)return got.r;
  return new Response('Muslim Lanka is offline. Reconnect and open Salah once to download the prayer page.',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}});
 })());
});
// v53 Web Push: show what the app's server sent; a tap opens or focuses the app at the link (only paths inside this app).
self.addEventListener('push',event=>{let d={};try{d=event.data?event.data.json():{}}catch{}
 const url=typeof d.url==='string'&&/^\/(?!\/)[!-~]{0,199}$/.test(d.url)?d.url:'/';
 event.waitUntil(self.registration.showNotification(String(d.title||'Muslim Lanka').slice(0,80),{body:String(d.body||'').slice(0,240),tag:typeof d.tag==='string'?d.tag.slice(0,64):undefined,icon:'/?asset=icon',badge:'/?asset=icon',lang:['en','ta','si'].includes(d.lang)?d.lang:undefined,data:{url}}));
});
self.addEventListener('notificationclick',event=>{event.notification.close();const url=new URL(event.notification.data&&event.notification.data.url||'/',self.location.origin).href;
 event.waitUntil((async()=>{const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const c of list){if(new URL(c.url).origin===self.location.origin&&'focus'in c){try{if('navigate'in c)await c.navigate(url)}catch{}return c.focus()}}
  return self.clients.openWindow(url)})());
});
