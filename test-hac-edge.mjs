// The Supabase-hosted HAC sync function (generated), run in a fake Deno with fake HAC and Supabase.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const file = 'supabase/functions/muslim-lanka-hac-sync/index.ts';
const before = fs.readFileSync(file, 'utf8');
execFileSync('node', ['scripts/hac-sync/build-edge.mjs']);
const src = fs.readFileSync(file, 'utf8');
const BK = fs.readFileSync('scripts/hac-sync/fixtures/burger-king.html', 'utf8');
const AB = fs.readFileSync('scripts/hac-sync/fixtures/aasife-biriyani.html', 'utf8');

function boot({ lastRun = null, historyStatus = 200 } = {}) {
  const calls = []; const waits = [];
  const fetchImpl = async (url, init = {}) => {
    const u = String(url); calls.push({ u, init });
    if (u.includes('/rest/v1/hac_sync_runs')) return new Response(JSON.stringify(lastRun ? [{ received_at: lastRun }] : []), { status: historyStatus });
    if (u.endsWith('/rest/v1/rpc/hac_ingest')) { const b = JSON.parse(init.body); return new Response(JSON.stringify({ ok: true, brands: b.p_snapshot.brands.length, changes: 1 }), { status: 200 }); }
    if (u.endsWith('/en/brand/burger-king')) return new Response(BK, { status: 200 });
    if (u.endsWith('/en/brand/aasife-biriyani')) return new Response(AB, { status: 200 });
    if (u.endsWith('/en/brand/caravan-fresh') || u.endsWith('/en/brand/carnival')) return new Response(AB.replace(/Aasife Biriyani/g, 'X'), { status: 200 });
    return new Response('?', { status: 404 });
  };
  let handler; const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc' };
  const ctx = { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, EdgeRuntime: { waitUntil: p => waits.push(p) }, fetch: fetchImpl, Response, Request, URL, AbortSignal, JSON, Date, Math, Number, String, Array, Object, Set, Map, Promise, Error, RegExp, console: { log() {}, error() {} }, setTimeout: (f) => { f(); return 0; } };
  ctx.globalThis = ctx;
  vm.runInNewContext(src, ctx);
  return { call: (m = 'POST') => handler(new Request('https://f/', { method: m })), calls, waits };
}

await test('generated function is up to date with the shared sync code', async () => { assert.equal(src, before, 'run node scripts/hac-sync/build-edge.mjs and commit'); });
await test('first call starts a sync in the background and returns 202', async () => {
  const a = boot(); const r = await a.call(); assert.equal(r.status, 202); assert.equal((await r.json()).status, 'started');
  await Promise.all(a.waits);
  const ing = a.calls.filter(c => c.u.endsWith('/rpc/hac_ingest')); assert.equal(ing.length, 1);
  const snap = JSON.parse(ing[0].init.body).p_snapshot; assert.equal(snap.brands.length, 4); assert.equal(snap.discovery, 'seed');
  assert.equal(ing[0].init.headers.authorization, 'Bearer svc');
  assert.ok(a.calls.every(c => !c.u.includes('/api/')), 'never the HAC /api/ listing by default');
});
await test('a sync in the last 20 hours means no HAC requests at all', async () => {
  const a = boot({ lastRun: new Date(Date.now() - 3600000).toISOString() }); const r = await a.call();
  assert.equal((await r.json()).status, 'skipped'); assert.equal(a.calls.filter(c => c.u.includes('hac.lk')).length, 0);
});
await test('an older last sync runs again', async () => {
  const a = boot({ lastRun: new Date(Date.now() - 25 * 3600000).toISOString() }); assert.equal((await a.call()).status, 202);
});
await test('repeated calls on one instance: one attempt per hour', async () => {
  const a = boot(); await a.call(); await Promise.all(a.waits); const r2 = await a.call();
  assert.equal((await r2.json()).status, 'skipped'); assert.equal(a.calls.filter(c => c.u.endsWith('/rpc/hac_ingest')).length, 1);
});
await test('cannot read history: refuses (fails closed), no HAC requests', async () => {
  const a = boot({ historyStatus: 500 }); const r = await a.call(); assert.equal(r.status, 503); assert.equal(a.calls.filter(c => c.u.includes('hac.lk')).length, 0);
});
await test('other methods refused; key never in the response', async () => {
  const a = boot(); const r = await a.call('DELETE'); assert.equal(r.status, 405);
  const ok = await boot().call(); assert.ok(!(await ok.text()).includes('svc'));
});
console.log(n + ' passed');
