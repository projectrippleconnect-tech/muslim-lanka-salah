// Ask a Scholar: the read-only ?api=qa endpoint of release/index.ts, with a fake Supabase (no network),
// and the page script's Ask a Scholar parts (entry, strings in EN/TA/SI, links only to islamqa.info).
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const ts = fs.readFileSync('release/index.ts', 'utf8');
const SB = 'https://tkcgbjttebqqgwdmzzhm.supabase.co';
const TOPICS = { format: 2, synced_at: '2026-12-07T05:00:00Z', categories: [[3, null, 'Basic Tenets of Faith', 2], [15, 3, 'Tawhid', 1]] };
const BRANCH = { format: 2, category: 3, questions: [[2002, 'Types of Tawhid', [15]], [2001, 'Meaning of Tawhid', [3]]] };
const FOUND = { format: 2, questions: [[2002, 'Types of Tawhid', []]] };
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
function boot({ topics = TOPICS, status = 200 } = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => { const u = String(url); calls.push({ u, init, body: init.body ? JSON.parse(init.body) : null });
    if (status !== 200 && u.includes('/rest/v1/rpc/qa_')) return new Response('{"message":"function not found"}', { status });
    if (u.endsWith('/rpc/qa_topics_public')) return json(topics);
    if (u.endsWith('/rpc/qa_branch_public')) return json(BRANCH);
    if (u.endsWith('/rpc/qa_search_public')) return json(FOUND);
    return json([]); };
  let handler; const env = { SUPABASE_URL: SB, SUPABASE_ANON_KEY: 'anon-key', SUPABASE_SERVICE_ROLE_KEY: 'svc' };
  vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, encodeURIComponent, decodeURIComponent, fetch: fetchImpl, console });
  return { get: (p, init) => handler(new Request('https://f' + p, init)), rpc: name => calls.filter(c => c.u.endsWith('/rpc/' + name)) };
}
await test('?api=qa returns the topics through the anon key, cacheable for an hour', async () => {
  const a = boot(); const r = await a.get('/?api=qa');
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), TOPICS); assert.match(r.headers.get('cache-control'), /public,max-age=3600/);
  const c = a.rpc('qa_topics_public')[0]; assert.equal(c.init.method, 'POST'); assert.equal(c.init.headers.apikey, 'anon-key'); assert.ok(!JSON.stringify(c.init.headers).includes('svc'));
});
await test('?api=qa&cat=3 returns only that topic\'s own questions (sub-topics open separately); bad numbers refused', async () => {
  const a = boot(); const r = await a.get('/?api=qa&cat=3');
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { format: 2, category: 3, questions: [[2001, 'Meaning of Tawhid', [3]]] }); assert.deepEqual(a.rpc('qa_branch_public')[0].body, { p_cat: 3 });
  for (const bad of ['0', '-1', 'abc', '1e3', '1234567890']) assert.equal((await a.get('/?api=qa&cat=' + bad)).status, 400, bad);
});
await test('?api=qa&q= searches (trimmed, max 100 characters, cached 10 minutes); empty refused', async () => {
  const a = boot(); const r = await a.get('/?api=qa&q=' + encodeURIComponent('  tawhid ' + 'x'.repeat(200)));
  assert.equal(r.status, 200); assert.match(r.headers.get('cache-control'), /max-age=600/);
  assert.equal(a.rpc('qa_search_public')[0].body.p_q.length, 100);
  assert.equal((await a.get('/?api=qa&q=%20%20')).status, 400);
});
await test('memory cache: repeated requests do not hit the database', async () => {
  const a = boot(); await a.get('/?api=qa'); await a.get('/?api=qa'); await a.get('/?api=qa&cat=3'); await a.get('/?api=qa&cat=3');
  assert.equal(a.rpc('qa_topics_public').length, 1); assert.equal(a.rpc('qa_branch_public').length, 1);
});
await test('not migrated yet / empty index: 503 with available:false', async () => {
  assert.equal((await boot({ status: 404 }).get('/?api=qa')).status, 503);
  const r = await boot({ topics: { ...TOPICS, categories: [] } }).get('/?api=qa'); assert.equal(r.status, 503); assert.equal((await r.json()).available, false);
});
await test('read-only: POST refused', async () => { assert.equal((await boot().get('/?api=qa', { method: 'POST', body: '{}' })).status, 405); });
await test('page: entry in Discover, three languages, links only to islamqa.info (or its Google-translated pages)', async () => {
  const v = JSON.parse(fs.readFileSync('app/src/build.json', 'utf8')).version;
  const html = fs.readFileSync(`app/snapshots/live-v${v}.html`, 'utf8'), js = fs.readFileSync('app/src/js/11-qa.js', 'utf8');
  assert.ok(html.includes('id="moreQa"') && html.includes('data-ui="qaTitle"'));
  for (const l of ['en', 'ta', 'si']) assert.ok(new RegExp('Object.assign\\(UI\\.' + l + ',\\{"qaTitle"').test(js), l);
  const urls = [...js.matchAll(/https?:\/\/[^'"\s)]+/g)].map(m => m[0]);
  assert.ok(urls.length && urls.every(u => /^https:\/\/islamqa\.info\/(en|ta)(\/|$)/.test(u) || u === 'https://islamqa-info.translate.goog'), urls.join());
  assert.ok(!/innerHTML/.test(js), 'text only, no HTML from the index');
});
console.log(`qa api: ${n} tests passed`);
