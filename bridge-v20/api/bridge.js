// Minimal fixed-origin proxy. No user-supplied upstream URL, cookies or credentials.
const BASE='https://tkcgbjttebqqgwdmzzhm.supabase.co';
const WEB='muslim-lanka-web', STAGE='muslim-lanka-combined-stage', STAFF='muslim-lanka-staff';
const HEADERS=['cache-control','referrer-policy','x-frame-options','x-content-type-options','access-control-allow-origin','access-control-allow-headers','access-control-allow-methods','vary'];
export function route(relative,stage=false){
 const u=new URL(relative||'/', 'https://muslim-lanka-live.vercel.app');
 if(!['/','/api/bridge','/functions/v1/muslim-lanka-web','/functions/v1/muslim-lanka-staff'].includes(u.pathname))return null;
 const staff=u.pathname==='/functions/v1/muslim-lanka-staff';
 const target=new URL('/functions/v1/'+(staff?STAFF:stage?STAGE:WEB), BASE);
 if(!staff){for(const [k,v] of u.searchParams)target.searchParams.append(k,v);target.searchParams.set('ml_bridge','1')}
 return {staff,target,asset:u.searchParams.get('asset'),api:u.searchParams.get('api'),html:!u.searchParams.has('api')&&!u.searchParams.has('asset')&&!u.searchParams.has('format')};
}
export function secureHtml(text,staff,upstreamPolicy=''){
 const matches=[...text.matchAll(/<script\b[^>]*\bnonce\s*=\s*(['"])([A-Za-z0-9_-]{16,120})\1/gi)];
 // Do not serve script-capable HTML unless it contains a valid single nonce.
 if(!matches.length||new Set(matches.map(m=>m[2])).size!==1)return null;
 const nonce=matches[0][2];
 // v54: the app server's own policy wins when it is at least as strict about scripts (default-src 'none', scripts only by this
 // page's nonce). Then new media or font hosts added to the app server need no bridge redeploy.
 if(!staff&&upstreamPolicy&&safeUpstreamPolicy(upstreamPolicy,nonce))return upstreamPolicy;
 const policy=staff
  ? "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; connect-src 'self' "+BASE+"; form-action 'self'; style-src 'unsafe-inline'; script-src 'nonce-"+nonce+"'"
  : "default-src 'none'; base-uri 'none'; frame-ancestors 'self'; frame-src 'self'; manifest-src 'self'; worker-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'nonce-"+nonce+"'; img-src 'self' data: blob: https://api.maptiler.com https://*.googleusercontent.com https://tkcgbjttebqqgwdmzzhm.supabase.co https://upload.wikimedia.org https://*.fbcdn.net; media-src 'self' blob: https://cdn.islamic.network https://cdn.aladhan.com; font-src 'self'";
 return policy;
}
// Accept the app server's policy only if: default-src 'none'; base-uri 'none'; script-src is exactly this page's nonce;
// connect-src only 'self'; no wildcard source and no 'unsafe-eval' anywhere; only https hosts besides 'self', blob: and data:.
export function safeUpstreamPolicy(p,nonce){
 if(typeof p!=='string'||p.length>2000||/[\r\n]/.test(p))return false;
 const d=Object.fromEntries(p.split(';').map(x=>x.trim()).filter(Boolean).map(x=>{const [k,...v]=x.split(/\s+/);return [k.toLowerCase(),v]}));
 if(String(d['default-src'])!=="'none'"||String(d['base-uri'])!=="'none'")return false;
 if(!d['script-src']||d['script-src'].length!==1||d['script-src'][0]!=="'nonce-"+nonce+"'")return false;
 if(!d['connect-src']||d['connect-src'].join(' ')!=="'self'")return false;
 for(const [k,v] of Object.entries(d)){if(!/^[a-z-]+$/.test(k))return false;
  for(const src of v){if(src==='*'||/unsafe-eval|unsafe-hashes|strict-dynamic/.test(src))return false;
   if(k!=='style-src'&&src==="'unsafe-inline'")return false;
   if(!["'self'","'none'","blob:","data:","'unsafe-inline'"].includes(src)&&!/^'nonce-[A-Za-z0-9_-]+'$/.test(src)&&!/^https:\/\/(\*\.)?[a-z0-9.-]+\.[a-z]{2,}(\/[^\s;,]*)?$/.test(src))return false}}
 return true;
}
export default async function handler(req,res){
 const method=(req.method||'GET').toUpperCase();
 res.setHeader('x-content-type-options','nosniff');res.setHeader('x-muslim-lanka-html-bridge','14');
 res.setHeader('content-security-policy',"default-src 'none'");
 // Preview deployments talk to the stage app, so a bridge change can be tried end to end before production.
 const r=route(req.url,process.env.ML_STAGE==='1'||process.env.VERCEL_ENV==='preview');
 if(!r)return res.status(404).end('Not found');
 if(!['GET','HEAD','POST','OPTIONS'].includes(method))return res.status(405).end('Method not allowed');
 if(r.staff&&!['GET','HEAD'].includes(method))return res.status(405).end('Read-only HTML');

 try{
  const headers={accept:req.headers?.accept||'*/*'};
  let body;
  if(method==='POST'){
   if(!String(req.headers?.['content-type']||'').toLowerCase().startsWith('application/json'))return res.status(415).end('JSON required');
   headers['content-type']='application/json';body=typeof req.body==='string'?req.body:JSON.stringify(req.body??{});
   if(Buffer.byteLength(body)>65536)return res.status(413).end('Request too large');
   // v62 label reading: pass this project's short-lived Vercel OIDC token to the app server for this one route only, so it can
   // call the AI Gateway without a stored key. Never for other routes, never to any other host (the target is fixed).
   const oidc=String(req.headers?.['x-vercel-oidc-token']||'');if(r.api==='identify'&&!r.staff&&/^[A-Za-z0-9._-]{20,4000}$/.test(oidc))headers['x-ml-ai-token']=oidc;
  }
  const upstream=await fetch(r.target,{method,headers,body,redirect:'manual',signal:AbortSignal.timeout(16000)});
  for(const name of HEADERS){const value=upstream.headers.get(name);if(value)res.setHeader(name,value)}
  const bytes=Buffer.from(await upstream.arrayBuffer()),status=upstream.status,ctype=upstream.headers.get('content-type')||'application/octet-stream';
  if(status>=300&&status<400){res.setHeader('cache-control','no-store');return res.status(502).end('Unexpected upstream redirect')}
  if(r.html&&status===200&&method!=='HEAD'){
   const html=bytes.toString('utf8'),policy=secureHtml(html,r.staff,upstream.headers.get('content-security-policy')||'');
   if(!/^\s*<!doctype html>/i.test(html)||!policy){res.setHeader('cache-control','no-store');return res.status(502).end('Unexpected document response')}
   res.setHeader('content-type','text/html; charset=utf-8');res.setHeader('content-security-policy',policy);
   res.setHeader('cache-control','no-store');res.setHeader('referrer-policy','no-referrer');res.setHeader('x-frame-options',r.staff?'DENY':'SAMEORIGIN');
  }else{
   res.setHeader('content-type',r.asset==='sw'&&status===200?'application/javascript; charset=utf-8':ctype);
   if(r.asset==='sw'&&status===200){res.setHeader('service-worker-allowed','/');res.setHeader('cache-control','no-cache');res.setHeader('content-security-policy',"default-src 'none'; connect-src 'self'")}
  }
  return res.status(status).end(method==='HEAD'||status===204?undefined:bytes)
 }catch(e){console.warn('Fixed-origin bridge:',String(e).slice(0,140));res.setHeader('cache-control','no-store');return res.status(502).end('Muslim Lanka is temporarily unavailable. Please retry.')}
}
