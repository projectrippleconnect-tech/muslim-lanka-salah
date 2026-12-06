// The Supabase-hosted HAC sync function (generated): full list in batches, run in a fake Deno with a fake
// HAC listing and a fake Supabase REST API (progress table, lock, sync history, ingest).
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const file = 'supabase/functions/muslim-lanka-hac-sync/index.ts';
const before = fs.readFileSync(file, 'utf8');
execFileSync('node', ['scripts/hac-sync/build-edge.mjs']);
const src = fs.readFileSync(file, 'utf8');

const item = i => ({ name: 'Brand ' + i, permalink: 'brand-' + i, status: i > 900 ? 3 : 1, company: { company_name: 'Co' }, brand_categories: [{ category: 'Tea', permalink: 'tea', category_types: [{ type_name: 'Consumer' }] }], locations: [] });
function world({ all = 200, cancelled = 8, history = [], locked = false, stage = [], secret = 'a'.repeat(64) } = {}) {
  const db = { stage: [...stage], locked, history: [...history], ingested: [] }; const calls = [];
  const json = (b, s = 200) => new Response(s === 204 ? null : b === null ? '' : JSON.stringify(b), { status: s });
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(String(url)); calls.push({ u: String(url), init });
    if (u.host === 'x.supabase.co') {
      if (init.headers?.authorization !== 'Bearer svc') return json({ message: 'no' }, 401);
      const p = u.pathname, q = u.searchParams;
      if (p === '/rest/v1/rpc/hac_sync_try_lock') { if (db.locked) return json(false); db.locked = true; return json(true); }
      if (p === '/rest/v1/rpc/hac_sync_unlock') { db.locked = false; return json(null); }
      if (p === '/rest/v1/rpc/hac_ingest') { const s = JSON.parse(init.body).p_snapshot; db.ingested.push(s); db.history.push({ received_at: new Date().toISOString(), accepted: true, discovery: s.discovery, complete: s.complete }); return json({ ok: true, brands: s.brands.length }); }
      if (p === '/rest/v1/hac_sync_runs') { const rows = db.history.filter(h => h.accepted && (!q.get('discovery') || h.discovery === q.get('discovery').slice(3)) && (!q.get('complete') || String(h.complete) === q.get('complete').slice(3))).sort((a, b) => b.received_at.localeCompare(a.received_at)); return json(rows.slice(0, 1)); }
      if (p === '/rest/v1/hac_listing_stage') {
        if ((init.method || 'GET') === 'GET') { if (q.get('select') === 'run_key') return json([...db.stage].sort((a, b) => b.run_key.localeCompare(a.run_key)).slice(0, 1).map(r => ({ run_key: r.run_key }))); return json(db.stage.filter(r => r.run_key === q.get('run_key').slice(3))); }
        if (init.method === 'POST') { const row = JSON.parse(init.body); db.stage = db.stage.filter(r => !(r.run_key === row.run_key && r.kind === row.kind && r.page === row.page)); db.stage.push(row); return json(null, 201); }
        if (init.method === 'DELETE') { db.stage = []; return json(null, 204); }
      }
      return json({ message: 'unknown ' + p }, 404);
    }
    if (u.pathname === '/en/certified-brands/consumer') return new Response('<meta name="csrf-token" content="tok1234567890">', { status: 200, headers: { 'set-cookie': 'XSRF-TOKEN=abc; path=/' } });
    if (u.pathname === '/api/get-brand-search-data') {
      const b = JSON.parse(init.body), isC = b.status === 2;
      let pool = Array.from({ length: isC ? cancelled : all }, (_, k) => isC ? 901 + k : k + 1);
      if (!isC && b.type === 1) pool = pool.filter(i => i % 2); else if (!isC && b.type === 2) pool = pool.filter(i => !(i % 2));
      const total = pool.length, last = Math.ceil(total / 4), ids = pool.slice((b.page - 1) * 4, b.page * 4);
      return json({ results: { data: ids.map(item), last_page: last, total, per_page: 4 } });
    }
    return json('?', 404);
  };
  let handler; const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc', HAC_SYNC_SECRET: secret };
  const ctx = { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, fetch: fetchImpl, Response, Request, URL, URLSearchParams, AbortSignal, JSON, Date, Math, Number, String, Array, Object, Set, Map, Promise, Error, RegExp, encodeURIComponent, decodeURIComponent, console: { log() {}, error() {} }, setTimeout: f => { f(); return 0; } };
  ctx.globalThis = ctx; vm.runInNewContext(src, ctx);
  const call = async (m = 'POST', token = 'a'.repeat(64)) => { const headers = token === null ? {} : { 'x-ml-hac-sync-secret': token }; const r = await handler(new Request('https://f/?wait=1', { method: m, headers })); return { status: r.status, body: await r.json() }; };
  return { call, db, calls, hacCalls: () => calls.filter(c => c.u.includes('hac.lk')).length };
}

await test('generated function is up to date with the shared sync code', async () => { assert.equal(src, before, 'run node scripts/hac-sync/build-edge.mjs and commit'); });
await test('first call: takes the lock, fetches one batch, saves progress, releases the lock', async () => {
  const w = world(); const r = await w.call();
  assert.equal(r.body.status, 'in progress', JSON.stringify(r.body)); assert.ok(r.body.pending > 0);
  assert.equal(w.db.stage.length, 34, 'one batch: 35 requests = the session page + 34 listing pages'); assert.equal(w.db.locked, false); assert.equal(w.db.ingested.length, 0);
});
await test('repeated calls finish the list and send one complete snapshot, then clear progress', async () => {
  const w = world(); let r; let k = 0;
  do { r = await w.call(); k++; } while (r.body.status === 'in progress' && k < 20);
  assert.equal(r.body.status, 'synced'); assert.equal(r.body.brands, 208); assert.equal(r.body.complete, true);
  assert.equal(w.db.ingested.length, 1); assert.equal(w.db.ingested[0].brands.filter(b => b.status === 'cancelled').length, 8);
  assert.equal(w.db.stage.length, 0); assert.equal(w.calls.filter(c => c.u.includes('/api/get-brand-search-data')).length, 50 + 2);
  const again = await w.call(); assert.equal(again.body.status, 'skipped');
});
await test('a recent full-list sync means no HAC requests; a recent seed sync does not block', async () => {
  const w = world({ history: [{ received_at: new Date(Date.now() - 3600000).toISOString(), accepted: true, discovery: 'list', complete: true }] });
  assert.equal((await w.call()).body.status, 'skipped'); assert.equal(w.hacCalls(), 0);
  const s = world({ history: [{ received_at: new Date(Date.now() - 3600000).toISOString(), accepted: true, discovery: 'seed' }] });
  assert.equal((await s.call()).body.status, 'in progress');
  const inc = world({ history: [{ received_at: new Date(Date.now() - 3600000).toISOString(), accepted: true, discovery: 'list', complete: false }] });
  assert.equal((await inc.call()).body.status, 'in progress', 'an incomplete full run is retried');
});
await test('another batch running (lock held): does nothing', async () => {
  const w = world({ locked: true }); assert.equal((await w.call()).body.status, 'busy'); assert.equal(w.hacCalls(), 0);
});
await test('leftover progress older than 12 hours is discarded and a fresh run starts', async () => {
  const old = new Date(Date.now() - 13 * 3600000).toISOString();
  const w = world({ stage: [{ run_key: old, kind: 'all', page: 1, last_page: 50, total: 200, brands: [] }] });
  await w.call(); assert.ok(w.db.stage.every(r => r.run_key !== old));
});
await test('other methods refused; the key never appears in a response', async () => {
  const w = world(); assert.equal((await w.call('DELETE')).status, 405);
  assert.ok(!JSON.stringify((await world().call()).body).includes('svc'));
});
await test('GET, missing, malformed, incorrect, or unconfigured credentials do not touch DB or HAC', async () => {
  const w = world();
  assert.equal((await w.call('GET')).status, 405);
  for (const token of [null, '', 'wrong', 'b'.repeat(64)]) assert.equal((await w.call('POST', token)).status, 401);
  assert.equal(w.calls.length, 0);
  const disabled = world({ secret: '' });
  assert.equal((await disabled.call()).status, 401);
  assert.equal(disabled.calls.length, 0);
});
console.log(n + ' passed');
