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
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||req.mode!=='navigate'||url.origin!==self.location.origin||url.pathname!=='/'||url.search)return;
 event.respondWith((async()=>{
  let result;
  try{
   result=await fetch(req,{signal:AbortSignal.timeout(6000)});
   if(await cacheSalah(result))return result;
   if(result.status>=400&&result.status<500)return result;
  }catch{}
  const cache=await caches.open(CACHE),cached=await cache.match(PAGE);
  if(cached&&await isSalah(cached))return cached;
  return new Response('Muslim Lanka is offline. Reconnect and open Salah once to download the prayer page.',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}});
 })());
});
