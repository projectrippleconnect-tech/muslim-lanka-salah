// v26: real mosque photos via Google Places, with a fake Google API and a fake database RPC.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const ts = fs.readFileSync('release/index-v26.ts', 'utf8');
const snap = JSON.parse(fs.readFileSync('data/mosques/mosque-snapshot-v20.json', 'utf8')); const M = snap.items.find(x => !x.unnamed);
const KEY = M.osm_type + '/' + M.osm_id, GKEY = 'AIzaFAKEkey_1234567890abcd';

function boot({ gkey = GKEY, google = {} } = {}) {
  const db = new Map(), calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = String(url); calls.push(u);
    const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
    if (u.includes('/rest/v1/rpc/mosque_place_get')) { const k = JSON.parse(init.body).p_osm_key; return json(db.has(k) ? db.get(k) : null); }
    if (u.includes('/rest/v1/rpc/mosque_place_put')) { const b = JSON.parse(init.body); db.set(b.p_osm_key, { place_id: b.p_place_id, checked_at: new Date().toISOString() }); return new Response('', { status: 204 }); }
    if (u.endsWith('places:searchText')) { assert.equal(init.headers['X-Goog-Api-Key'], gkey); return json(google.search ?? { places: [{ id: 'ChIJ_mosque_place_1', location: { latitude: M.lat + 0.0005, longitude: M.lon } }] }); }
    if (u.includes('/media?')) return json(google.media ?? { photoUri: 'https://lh3.googleusercontent.com/places/abc=s240' });
    if (u.includes('/v1/places/ChIJ')) return json(google.details ?? { photos: [{ name: 'places/ChIJ_mosque_place_1/photos/AbC123', authorAttributions: [{ displayName: 'Imam Ali', uri: '//maps.google.com/maps/contrib/123' }, { displayName: 'X', uri: 'javascript:alert(1)' }] }] });
    return json([]);
  };
  let handler; const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'a', SUPABASE_SERVICE_ROLE_KEY: 'svc', ...(gkey ? { GOOGLE_PLACES_KEY: gkey } : {}) };
  vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, encodeURIComponent, fetch: fetchImpl, console });
  return { get: (p, init) => handler(new Request('https://f' + p, init)), db, calls };
}
const photoPath = k => '/?api=mosque-photo&osm=' + encodeURIComponent(k);

await test('no key: photos disabled in settings and the endpoint makes no Google calls', async () => {
  const a = boot({ gkey: null });
  assert.equal((await (await a.get('/?api=settings')).json()).settings.photos.enabled, false);
  const r = await (await a.get(photoPath(KEY))).json(); assert.equal(r.photo, null); assert.ok(!a.calls.some(u => u.includes('googleapis')));
});
await test('key set: settings report photos enabled, but never reveal the key', async () => {
  const s = await (await boot().get('/?api=settings')).text(); assert.ok(JSON.parse(s).settings.photos.enabled); assert.ok(!s.includes(GKEY));
});
await test('only mosques from the bundled directory are accepted (no open proxy)', async () => {
  const a = boot();
  for (const bad of ['way/1', 'node/abc', '../x', 'way/1?x', '']) assert.equal((await a.get(photoPath(bad))).status, 404, bad);
  assert.equal((await a.get(photoPath(KEY), { method: 'POST', body: '{}' })).status, 405);
  assert.ok(!a.calls.some(u => u.includes('googleapis')));
});
await test('first request: finds the place, stores only the place ID, returns photo + credit', async () => {
  const a = boot(); const r = await a.get(photoPath(KEY)); const b = await r.json();
  assert.equal(b.photo.uri, 'https://lh3.googleusercontent.com/places/abc=s240');
  assert.deepEqual(b.photo.credit, [{ name: 'Imam Ali', uri: 'https://maps.google.com/maps/contrib/123' }, { name: 'X', uri: '' }]);
  assert.deepEqual(Object.keys(a.db.get(KEY)), ['place_id', 'checked_at']); assert.equal(a.db.get(KEY).place_id, 'ChIJ_mosque_place_1');
  assert.match(r.headers.get('cache-control'), /max-age=3600/);
  assert.ok(!JSON.stringify(b).includes(GKEY));
});
await test('second request reuses the stored place ID (no repeat search)', async () => {
  const a = boot(); await a.get(photoPath(KEY)); const before = a.calls.filter(u => u.endsWith('places:searchText')).length;
  await a.get(photoPath(KEY)); assert.equal(a.calls.filter(u => u.endsWith('places:searchText')).length, before);
});
await test('a Google result more than 250 m away is rejected and remembered as "no match"', async () => {
  const a = boot({ google: { search: { places: [{ id: 'ChIJ_far_away_place', location: { latitude: M.lat + 0.01, longitude: M.lon } }] } } });
  assert.equal((await (await a.get(photoPath(KEY))).json()).photo, null); assert.equal(a.db.get(KEY).place_id, null);
  const searches = a.calls.filter(u => u.endsWith('places:searchText')).length; await a.get(photoPath(KEY));
  assert.equal(a.calls.filter(u => u.endsWith('places:searchText')).length, searches);   // not searched again within 30 days
});
await test('untrusted photo URLs or names from upstream are refused', async () => {
  assert.equal((await (await boot({ google: { media: { photoUri: 'https://evil.example/x.jpg' } } }).get(photoPath(KEY))).json()).photo, null);
  assert.equal((await (await boot({ google: { details: { photos: [{ name: '../../etc' }] } } }).get(photoPath(KEY))).json()).photo, null);
  assert.equal((await (await boot({ google: { details: {} } }).get(photoPath(KEY))).json()).photo, null);
});
await test('CSP allows Google photo images, nothing else new', async () => {
  const csp = (await boot().get('/?ml_bridge=1')).headers.get('content-security-policy');
  assert.ok(csp.includes("img-src 'self' data: https://api.maptiler.com https://*.googleusercontent.com;") && csp.includes("connect-src 'self';"));
});
// client side
const src = fs.readFileSync('app/snapshots/live-v26.mjs', 'utf8').split("\n$('settingsButton').onclick=")[0];
const ctx = vm.createContext({ localStorage: { getItem: () => null, setItem() {} }, Intl, Date, Math, console, window: {} });
vm.runInContext(src + '\nthis.t={sanitizeRemote,validPhoto};', ctx);
await test('client: photos flag only on literal true; photo URLs must be googleusercontent https', () => {
  const t = ctx.t;
  assert.equal(t.sanitizeRemote(null).photos.enabled, false); assert.equal(t.sanitizeRemote({ photos: { enabled: true } }).photos.enabled, true);
  assert.equal(t.sanitizeRemote({ photos: { enabled: 'yes' } }).photos.enabled, false);
  assert.ok(t.validPhoto({ uri: 'https://lh3.googleusercontent.com/p/abc' }));
  for (const u of ['http://lh3.googleusercontent.com/x', 'https://googleusercontent.com.evil.io/x', 'javascript:alert(1)', 'https://evil.example/x']) assert.ok(!t.validPhoto({ uri: u }), u);
});
console.log('TOTAL PASSED ' + n);
