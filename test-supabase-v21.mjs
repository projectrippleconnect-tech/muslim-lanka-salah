// Checks the exported Supabase sources: migration checksums match production (2026-12-06),
// and each Edge Function loads under a stub Deno runtime, serves nonce-bound HTML and its inline script parses.
import fs from 'node:fs'; import vm from 'node:vm'; import crypto from 'node:crypto'; import path from 'node:path';
const root=path.join(path.dirname(new URL(import.meta.url).pathname),'supabase');
let passed=0; const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}console.log('PASS',m);passed++};
const lines=fs.readFileSync(path.join(root,'CHECKSUMS.md5'),'utf8').trim().split('\n');
ok(lines.length===11,'11 migrations listed (10 applied + v27 photos switch pending)');
for(const l of lines){const [sum,file]=l.trim().split(/\s+/);const got=crypto.createHash('md5').update(fs.readFileSync(path.join(root,file))).digest('hex');ok(got===sum,'checksum '+path.basename(file))}
for(const fn of ['muslim-lanka-staff','muslim-lanka-sources']){
  const src=fs.readFileSync(path.join(root,'functions',fn,'index.ts'),'utf8'); let handler;
  const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_ANON_KEY:'anon'};
  vm.runInNewContext(src,{Deno:{serve:h=>{handler=h},env:{get:k=>env[k]}},Response,URL,crypto:globalThis.crypto,JSON,AbortSignal,fetch:async()=>{throw Error('offline')},console},{filename:fn});
  const res=await handler(new Request('https://x/')); const html=await res.text();
  const m=html.match(/<script nonce=['"]([^'"]+)['"]>([\s\S]*)<\/script>/);
  ok(res.status===200&&m&&(res.headers.get('content-security-policy')||'').includes("'nonce-"+m[1]+"'"),fn+' serves nonce-bound HTML');
  new vm.Script(m[2],{filename:fn+'#inline'}); ok(true,fn+' inline script parses');
  const post=await handler(new Request('https://x/',{method:'POST',body:'{}'})); ok(post.status===405,fn+' rejects POST');
}
console.log('TOTAL PASSED',passed);
