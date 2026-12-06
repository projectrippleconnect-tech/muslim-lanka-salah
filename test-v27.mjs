// v27: mosque photos from free sources (owner storage -> Google if keyed -> Wikimedia -> Mapillary), all upstreams faked.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const ts = fs.readFileSync('release/index.ts', 'utf8');
const snap = JSON.parse(fs.readFileSync('mosque-snapshot-v20.json', 'utf8')); const M = snap.items.find(x => !x.unnamed);
const KEY = M.osm_type + '/' + M.osm_id, FILE = M.osm_type + '-' + M.osm_id + '.jpg';
const SB = 'https://tkcgbjttebqqgwdmzzhm.supabase.co', MLY = 'MLY|1234567890|abcdefABCDEF0123456789abcd';
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });

function boot({ owner = false, tags = {}, wikidata = null, commons = undefined, mly = null, mlyData = undefined, fail = [], settingsRows = [] } = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = String(url); calls.push({ u, init });
    if (u.endsWith('/rest/v1/rpc/salah_take_budget')) return json(true);
    for (const f of fail) if (u.includes(f)) return new Response('boom', { status: 500 });
    if (u.includes('/storage/v1/object/public/mosque-photos/')) return owner ? new Response(null, { status: 200, headers: { 'content-type': 'image/jpeg', 'last-modified': 'Sun, 06 Dec 2026 05:00:00 GMT' } }) : new Response(null, { status: 400 });
    if (u.includes('/rest/v1/app_settings')) return json(settingsRows);
    if (u.startsWith('https://api.openstreetmap.org/api/0.6/')) return json({ elements: [{ tags }] });
    if (u.startsWith('https://www.wikidata.org/')) return json(wikidata ? { claims: { P18: [{ mainsnak: { datavalue: { value: wikidata } } }] } } : { claims: {} });
    if (u.startsWith('https://commons.wikimedia.org/w/api.php')) return json(commons ?? { query: { pages: { '1': { imageinfo: [{ mime: 'image/jpeg', thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/M.jpg/240px-M.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:M.jpg', extmetadata: { Artist: { value: '<a href="x">Fathima &amp; Co</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] } } } });
    if (u.startsWith('https://graph.mapillary.com/')) return json(mlyData ?? { data: [
      { id: '111', thumb_256_url: 'https://scontent.xx.fbcdn.net/far.jpg', creator: { username: 'far' }, geometry: { coordinates: [M.lon + 0.0007, M.lat] } },
      { id: '222', thumb_256_url: 'https://scontent.xx.fbcdn.net/near.jpg', creator: { username: 'rifky' }, geometry: { coordinates: [M.lon + 0.0002, M.lat] } }] });
    return json([]);
  };
  let handler; const env = { SUPABASE_URL: SB, SUPABASE_ANON_KEY: 'a', SUPABASE_SERVICE_ROLE_KEY: 'svc', ...(mly ? { MAPILLARY_TOKEN: mly } : {}) };
  vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, encodeURIComponent, decodeURIComponent, fetch: fetchImpl, console });
  return { get: (p, init) => handler(new Request('https://f' + p, init)), calls, hosts: () => calls.map(c => new URL(c.u).host) };
}
const photo = async (a, k = KEY) => (await (await a.get('/?api=mosque-photo&osm=' + encodeURIComponent(k))).json()).photo;

await test('settings: photos on by default, owner can switch them off in app_settings', async () => {
  assert.equal((await (await boot().get('/?api=settings')).json()).settings.photos.enabled, true);
  const off = boot({ settingsRows: [{ key: 'photos', value: { enabled: false }, updated_at: '2026-12-06T00:00:00Z' }] });
  assert.equal((await (await off.get('/?api=settings')).json()).settings.photos.enabled, false);
  const junk = boot({ settingsRows: [{ key: 'photos', value: { enabled: 'no' }, updated_at: '2026-12-06T00:00:00Z' }] });
  assert.equal((await (await junk.get('/?api=settings')).json()).settings.photos.enabled, true);
});
await test('owner photo wins and no other source is asked', async () => {
  const a = boot({ owner: true, tags: { wikidata: 'Q1' }, mly: MLY }); const p = await photo(a);
  assert.equal(p.source, 'owner'); assert.ok(p.uri.startsWith(SB + '/storage/v1/object/public/mosque-photos/' + FILE + '?v=')); assert.deepEqual(p.credit, []);
  assert.ok(!a.hosts().some(h => /openstreetmap|wikidata|mapillary|google/.test(h)));
});
await test('Wikimedia via wikimedia_commons tag, with author + licence credit (HTML stripped)', async () => {
  const a = boot({ tags: { wikimedia_commons: 'File:M.jpg' } }); const p = await photo(a);
  assert.equal(p.source, 'wikimedia'); assert.match(p.uri, /^https:\/\/upload\.wikimedia\.org\//);
  assert.deepEqual(p.credit, [{ name: 'Fathima & Co (CC BY-SA 4.0)', uri: 'https://commons.wikimedia.org/wiki/File:M.jpg' }]);
  const commonsCall = a.calls.find(c => c.u.startsWith('https://commons.wikimedia.org')); assert.ok(commonsCall.u.includes('titles=File%3AM.jpg'));
  assert.ok(a.calls.find(c => c.u.includes('openstreetmap')).init.headers['user-agent'].startsWith('MuslimLankaSalah/27'));
});
await test('Wikimedia via image URL and via wikidata P18', async () => {
  assert.equal((await photo(boot({ tags: { image: 'https://commons.wikimedia.org/wiki/File:Big_Mosque.jpg' } }))).source, 'wikimedia');
  const a = boot({ tags: { wikidata: 'Q42' }, wikidata: 'Mosque front.jpg' }); assert.equal((await photo(a)).source, 'wikimedia');
  assert.ok(a.calls.find(c => c.u.startsWith('https://commons.wikimedia.org')).u.includes(encodeURIComponent('File:Mosque front.jpg')));
});
await test('untrusted upstream data is refused', async () => {
  for (const tags of [{ image: 'https://evil.example/x.jpg' }, { wikimedia_commons: 'Category:Mosques' }, { wikidata: 'Q1; drop' }]) assert.equal(await photo(boot({ tags })), null, JSON.stringify(tags));
  assert.equal(await photo(boot({ tags: { wikimedia_commons: 'File:M.jpg' }, commons: { query: { pages: { 1: { imageinfo: [{ mime: 'image/jpeg', thumburl: 'https://evil.example/t.jpg' }] } } } } })), null);
  assert.equal(await photo(boot({ tags: { wikimedia_commons: 'File:M.svg' }, commons: { query: { pages: { 1: { imageinfo: [{ mime: 'image/svg+xml', thumburl: 'https://upload.wikimedia.org/x.svg' }] } } } } })), null);
  assert.equal(await photo(boot({ mly: MLY, mlyData: { data: [{ id: '9', thumb_256_url: 'https://evil.example/m.jpg', geometry: { coordinates: [M.lon, M.lat] } }] } })), null);
});
await test('Mapillary: only with a token; nearest photo within 90 m; token never leaves the server', async () => {
  const none = boot(); assert.equal(await photo(none), null); assert.ok(!none.hosts().includes('graph.mapillary.com'));
  const a = boot({ mly: MLY }); const p = await photo(a);
  assert.deepEqual(p, { uri: 'https://scontent.xx.fbcdn.net/near.jpg', credit: [{ name: 'rifky (CC BY-SA)', uri: 'https://www.mapillary.com/app/?pKey=222' }], source: 'mapillary' });
  const call = a.calls.find(c => c.u.startsWith('https://graph.mapillary.com')); assert.ok(!call.u.includes(MLY)); assert.equal(call.init.headers.authorization, 'OAuth ' + MLY);
  assert.ok(!(await (await a.get('/?api=settings')).text()).includes('MLY|'));
  assert.equal(await photo(boot({ mly: MLY, mlyData: { data: [{ id: '5', thumb_256_url: 'https://scontent.xx.fbcdn.net/x.jpg', geometry: { coordinates: [M.lon + 0.002, M.lat] } }] } })), null);
  assert.equal(await photo(boot({ mly: 'not-a-token' })), null);
});
await test('a failing source falls through to the next; all failing gives 503', async () => {
  assert.equal((await photo(boot({ fail: ['openstreetmap'], mly: MLY }))).source, 'mapillary');
  const a = boot({ fail: ['storage', 'openstreetmap'] }); assert.equal((await a.get('/?api=mosque-photo&osm=' + encodeURIComponent(KEY))).status, 503);
});
await test('results are cached per instance (second request makes no upstream calls)', async () => {
  const a = boot({ tags: { wikimedia_commons: 'File:M.jpg' } }); await photo(a); const before = a.calls.length; await photo(a); assert.equal(a.calls.length, before);
});
await test('still only bundled mosques, read-only, and CSP lists exactly the photo hosts', async () => {
  const a = boot(); for (const bad of ['way/1', 'node/abc', '../x', '']) assert.equal((await a.get('/?api=mosque-photo&osm=' + encodeURIComponent(bad))).status, 404);
  assert.equal((await a.get('/?api=mosque-photo&osm=' + encodeURIComponent(KEY), { method: 'POST', body: '{}' })).status, 405);
  const csp = (await a.get('/?ml_bridge=1')).headers.get('content-security-policy');
  assert.ok(csp.includes(`img-src 'self' data: https://api.maptiler.com https://*.googleusercontent.com ${SB} https://upload.wikimedia.org https://*.fbcdn.net;`) && csp.includes("connect-src 'self';"));
});
// client
const src = fs.readFileSync('live-v27.mjs', 'utf8').split("\n$('settingsButton').onclick=")[0];
const ctx = vm.createContext({ localStorage: { getItem: () => null, setItem() {} }, Intl, Date, Math, console, window: {} });
vm.runInContext(src + '\nthis.t={validPhoto,photoSource};', ctx);
await test('client: each source may only use its own image host and credit link', () => {
  const { validPhoto, photoSource } = ctx.t;
  assert.ok(validPhoto({ source: 'owner', uri: SB + '/storage/v1/object/public/mosque-photos/' + FILE + '?v=123' }));
  assert.ok(validPhoto({ source: 'wikimedia', uri: 'https://upload.wikimedia.org/a.jpg' }));
  assert.ok(validPhoto({ source: 'mapillary', uri: 'https://scontent.xx.fbcdn.net/a.jpg' }));
  assert.ok(validPhoto({ uri: 'https://lh3.googleusercontent.com/p' }));   // v26 responses (no source) = Google
  for (const p of [{ source: 'wikimedia', uri: 'https://scontent.xx.fbcdn.net/a.jpg' }, { source: 'owner', uri: SB + '/storage/v1/object/public/other/x.jpg' }, { source: 'mapillary', uri: 'https://fbcdn.net.evil.io/a' }, { source: '__proto__', uri: 'javascript:1' }]) assert.ok(!validPhoto(p), JSON.stringify(p));
  assert.equal(photoSource({ source: 'wikimedia' }).label, 'Wikimedia Commons'); assert.equal(photoSource({ source: 'owner' }).link, null);
  assert.ok(!photoSource({ source: 'mapillary' }).link.test('https://evil.example/app/'));
});
console.log('TOTAL PASSED ' + n);
