// v44: Muslim Lanka LIVE (phase 1). The release's ?api=live, ?api=live&id=, ?api=live-report, the share preview for
// ?live=<id>, the "live" app setting, the page's strings in three languages and the phone build's API rewrites.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import crypto from 'node:crypto';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const ts = fs.readFileSync(fs.existsSync('release/index-v44.ts') ? 'release/index-v44.ts' : 'release/index.ts', 'utf8'), html = fs.readFileSync('app/snapshots/live-v44.html', 'utf8');
const js = fs.readFileSync('app/src/js/12-live.js', 'utf8');

const FEED = { format: 1, as_of: '2026-12-11T00:00:00Z', items: [
  { id: 12, c: 'official', l: 'en', t: { en: 'ACJU calls for Du\'a', ta: 'வெள்ளம்: துஆ "அழைப்பு" <b>' }, s: { en: 'Summary & more' }, src: 'ACJU', u: 'https://www.acju.lk/p/', at: '2026-12-08T09:50:54Z', d: ['kandy', 'atlantis'], p: 1 },
  { id: 13, c: 'gossip', t: { en: 'Bad category' } },
  { id: 14, c: 'jobs', t: { en: 'Unsafe link' }, u: 'javascript:alert(1)', at: 'not a date' },
  { id: 15, c: 'jobs', t: {} },
  { id: -1, c: 'jobs', t: { en: 'Bad id' } },
] };
function boot({ feedFails = false, reportCode = null, live = true } = {}) {
  const calls = [];
  const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
  const fetchImpl = async (url, init = {}) => { const u = String(url); calls.push({ u, init });
    if (u.includes('/rest/v1/app_settings')) return json([{ key: 'live', value: { enabled: live }, updated_at: '2026-12-11T00:00:00Z' }, { key: 'fajr', value: { enabled: true }, updated_at: '2026-12-10T00:00:00Z' }]);
    if (u.endsWith('/rpc/live_feed_public')) return feedFails ? json({ message: 'down' }, 500) : json(FEED);
    if (u.endsWith('/rpc/live_item_public')) { const id = JSON.parse(init.body).p_id; return json(FEED.items.find(x => x.id === id) || null); }
    if (u.endsWith('/rpc/live_report')) return reportCode ? json({ code: reportCode }, 400) : json({ saved: true });
    return json([]); };
  let handler; const env = { SUPABASE_URL: 'https://tkcgbjttebqqgwdmzzhm.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc' };
  vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto: globalThis.crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, encodeURIComponent, decodeURIComponent, setTimeout, clearTimeout, console, fetch: fetchImpl, Uint8Array, Boolean, isFinite, parseInt, parseFloat, Symbol, BigInt, structuredClone, atob, btoa });
  const get = (p, init) => handler(new Request('https://f' + p, init));
  return { get, calls };
}

await test('feed: only safe, known fields reach the phone; bad items dropped; cached 60 s at the edge', async () => {
  const { get } = boot(); const r = await get('/?api=live'); const d = await r.json();
  assert.equal(r.status, 200); assert.match(r.headers.get('cache-control'), /s-maxage=60/);
  assert.deepEqual(d.items.map(x => x.id), [12, 14]);
  assert.deepEqual(d.items[0].d, ['kandy'], 'unknown district dropped');
  assert.equal(d.items[0].t.ta, 'வெள்ளம்: துஆ "அழைப்பு" <b>', 'text stays text (the phone never renders it as HTML)');
  assert.equal(d.items[1].u, undefined, 'javascript: link dropped'); assert.equal(d.items[1].at, undefined, 'bad date dropped');
});
await test('feed: database down gives 503, not an error page', async () => {
  const r = await boot({ feedFails: true }).get('/?api=live'); assert.equal(r.status, 503); assert.equal((await r.json()).items.length, 0);
});
await test('one item for a shared link; unknown is 404; a bad id is 400; writes refused', async () => {
  const { get } = boot();
  const ok = await (await get('/?api=live&id=12')).json(); assert.equal(ok.item.id, 12);
  assert.equal((await get('/?api=live&id=999')).status, 404);
  assert.equal((await get('/?api=live&id=1;drop')).status, 400);
  assert.equal((await get('/?api=live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 405);
});
await test('report: hashed device id only, reasons checked, limits passed through', async () => {
  const { get, calls } = boot(), dev = 'AbCdEfGhIjKlMnOpQrStUvWx12';
  const post = (b, g = get) => g('/?api=live-report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  assert.deepEqual(await (await post({ id: 12, reason: 'outdated', device: dev })).json(), { saved: true });
  const sent = JSON.parse(calls.find(c => c.u.endsWith('/rpc/live_report')).init.body);
  assert.equal(sent.p_device_hash, crypto.createHash('sha256').update('ml-live-v1:' + dev).digest('hex'));
  assert.ok(!JSON.stringify(sent).includes(dev), 'the raw device id never leaves the server');
  for (const bad of [{ id: 12, reason: 'spam', device: dev }, { id: 'x', reason: 'wrong', device: dev }, { id: 12, reason: 'wrong', device: 'short' }]) assert.equal((await post(bad)).status, 400);
  assert.equal((await post({ id: 12, reason: 'wrong', device: dev }, boot({ reportCode: '54000' }).get)).status, 429);
  assert.equal((await post({ id: 12, reason: 'wrong', device: dev }, boot({ reportCode: 'P0002' }).get)).status, 404);
  assert.equal((await get('/?api=live-report')).status, 405);
});
await test('share preview: ?live=12&lang=ta puts the Tamil headline in Open Graph tags, escaped; one script nonce', async () => {
  const page = await (await boot().get('/?live=12&lang=ta')).text();
  assert.match(page, /<meta property="og:title" content="வெள்ளம்: துஆ &quot;அழைப்பு&quot; &lt;b&gt;">/);
  assert.match(page, /<meta property="og:url" content="https:\/\/muslim-lanka-live\.vercel\.app\/\?live=12">/);
  assert.match(page, /<title>வெள்ளம்[^<]*· Muslim Lanka LIVE<\/title>/);
  assert.equal(new Set([...page.matchAll(/nonce="([^"]+)"/g)].map(m => m[1])).size, 1);
  const plain = await (await boot().get('/?live=999')).text();
  assert.ok(!plain.includes('og:title') && plain.includes('<title>Muslim Lanka — Prayer Times and Discover</title>'), 'unknown item: the normal page');
  const en = await (await boot().get('/?live=12')).text(); assert.match(en, /og:title" content="ACJU calls for Du'a"/);
});
await test('settings: "live" follows the owner switch, off by default', async () => {
  assert.equal((await (await boot().get('/?api=settings')).json()).settings.live.enabled, true);
  assert.equal((await (await boot({ live: false }).get('/?api=settings')).json()).settings.live.enabled, false);
});
await test('page: release v44 embeds live-v44.html with the LIVE tab, nav button, preview and module', async () => {
  assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]), html);
  for (const s of ['id="liveTab"', 'id="liveNav"', 'id="livePreview"', 'function liveInit(', "fetch('?api=live'", "fetch('?api=live-report'"]) assert.ok(html.includes(s), s);
  assert.ok(html.indexOf('id="fajrCard"') < html.indexOf('id="livePreview"') && html.indexOf('id="livePreview"') < html.indexOf('id="liveTab"'), 'preview after the Fajr card on Today');
  assert.ok(!/innerHTML/.test(js), 'LIVE never writes HTML');
});
await test('strings: every LIVE word exists in English, Tamil and Sinhala', async () => {
  const keys = l => { const line = js.split('\n').find(x => x.startsWith('Object.assign(UI.' + l + ',')); const start = line.indexOf('{'); let body = line.slice(start); const next = js.split('\n'); const i = next.indexOf(line); body += next[i + 1]; return new Set([...body.matchAll(/(\b[a-zA-Z_]+):'/g)].map(m => m[1])); };
  const en = keys('en'), ta = keys('ta'), si = keys('si');
  assert.ok(en.size > 50);
  for (const k of en) { assert.ok(ta.has(k), 'ta ' + k); assert.ok(si.has(k), 'si ' + k); }
});
await test('phone app reads the feed and sends reports to the production API', async () => {
  const b = fs.readFileSync('mobile/scripts/build-www.mjs', 'utf8');
  assert.ok(b.includes("h.replace(/fetch\\('\\/?\\?api=([a-z-]+)/g"), 'general rule for every ?api= call');
  assert.ok(b.includes("h.replace(/fetch\\('\\/?\\?api=([a-z-]+)/g"), 'general rule for every ?api= call');
});
console.log(`v44: ${n} tests passed, TOTAL PASSED ${n}`);
