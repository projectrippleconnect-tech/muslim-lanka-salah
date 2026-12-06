// v29: the read-only ?api=hac endpoint of release/index.ts, with a fake Supabase (no network).
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const ts = fs.readFileSync('release/index.ts', 'utf8');
const SB = 'https://tkcgbjttebqqgwdmzzhm.supabase.co';
const DIR = { format: 1, source: 'https://www.hac.lk', synced_at: '2026-12-06T21:30:00Z', brands: [{ s: 'burger-king', n: 'Burger King', c: '', st: 'certified', cat: ['restaurants'], x: ['Soft Drinks'], o: [['BK Kandy', 'No. 5, Dalada Veediya, Kandy.', 7.293123, 80.635452]] }], categories: { restaurants: 'Restaurants' }, changes: [] };
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });

function boot({ dir = DIR, status = 200 } = {}) {
  const calls = []; const state = { dir, status };
  const fetchImpl = async (url, init = {}) => {
    const u = String(url); calls.push({ u, init });
    if (u.endsWith('/rest/v1/rpc/hac_directory_public')) return state.status === 200 ? json(state.dir) : new Response('{"message":"function not found"}', { status: state.status });
    if (u.includes('/rest/v1/app_settings')) return json([]);
    return json([]);
  };
  let handler; const env = { SUPABASE_URL: SB, SUPABASE_ANON_KEY: 'anon-key', SUPABASE_SERVICE_ROLE_KEY: 'svc' };
  vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, encodeURIComponent, decodeURIComponent, fetch: fetchImpl, console });
  return { get: (p, init) => handler(new Request('https://f' + p, init)), calls, state, rpcCalls: () => calls.filter(c => c.u.endsWith('/rpc/hac_directory_public')) };
}

await test('?api=hac returns the directory from hac_directory_public with the anon key, cacheable', async () => {
  const a = boot(); const r = await a.get('/?api=hac');
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), DIR);
  assert.match(r.headers.get('cache-control'), /public,max-age=900/); assert.equal(r.headers.get('access-control-allow-origin'), '*');
  const c = a.rpcCalls()[0]; assert.equal(c.init.method, 'POST'); assert.equal(c.init.headers.apikey, 'anon-key'); assert.equal(c.init.body, '{}');
  assert.ok(!JSON.stringify(c.init.headers).includes('svc'), 'never the service key');
});
await test('memory cache: a second request does not hit the database', async () => {
  const a = boot(); await a.get('/?api=hac'); await a.get('/?api=hac'); assert.equal(a.rpcCalls().length, 1);
});
await test('before the migration is applied: 503 available:false', async () => {
  const a = boot({ status: 404 }); const r = await a.get('/?api=hac');
  assert.equal(r.status, 503); assert.equal((await r.json()).available, false);
});
await test('malformed directory from the database is refused', async () => {
  const a = boot({ dir: { format: 2, brands: [] } }); assert.equal((await a.get('/?api=hac')).status, 503);
  const b = boot({ dir: { format: 1, brands: 'x' } }); assert.equal((await b.get('/?api=hac')).status, 503);
});
await test('HEAD works and other methods are refused', async () => {
  const a = boot(); const h = await a.get('/?api=hac', { method: 'HEAD' }); assert.equal(h.status, 200); assert.equal(await h.text(), '');
  assert.equal((await a.get('/?api=hac', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } })).status, 405);
});
await test('the app page embeds the merged Discover tab and no More tab', async () => {
  const a = boot(); const html = await (await a.get('/?ml_bridge=1')).text();
  assert.ok(html.includes('id="hacBlock"') && html.includes('id="dscRest"') && html.includes('id="moreReminders"'));
  assert.ok(!html.includes('id="moreTab"') && !html.includes('data-tab="more"') && !html.includes('id="discoverFrame"'));
  assert.ok(!html.includes('vn1.hac.lk'));
  assert.ok(html.includes("fetch('?api=hac'"));
});
await test('service worker check still recognises the page', async () => {
  const a = boot(); const html = await (await a.get('/?ml_bridge=1')).text();
  for (const s of ['id="stickyBar"', 'id="stickyPrayer"', 'id="todayTab"', 'id="mosqueSearchInput"', 'const RAMADAN_REFERENCE=', 'function fixFromEvent(']) assert.ok(html.includes(s), s);
});
await test('rollback copy is the exact v28 release and v29 only adds to the server', async () => {
  const v28 = fs.readFileSync('release/index-v28.ts', 'utf8');
  const strip = s => s.replace(/const salahHtml=".*";\n/, '');
  const v29 = fs.existsSync('release/index-v29.ts') ? fs.readFileSync('release/index-v29.ts', 'utf8') : ts;  // after v29 ships, compare its own rollback copy
  const a = strip(v28), b = strip(v29);
  assert.ok(b.includes('async function hacDirectory()') && !a.includes('hacDirectory'));
  assert.equal(b.replace(/let hacMemo=null;[\s\S]*?hacMemo=\{t:Date\.now\(\),d\};return d;\}\n/, '').replace(/ if\(u\.searchParams\.get\("api"\)==="hac"\)\{[\s\S]*?\n \}\n/, ''), a);
});
console.log(n + ' passed');
