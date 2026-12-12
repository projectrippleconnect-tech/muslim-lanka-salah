// v25: mosque map maths, navigation links, maps settings validation, and the server-side maps block + CSP.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const src = fs.readFileSync('app/snapshots/live-v25.mjs', 'utf8').split("\n$('settingsButton').onclick=")[0];
const ctx = vm.createContext({ localStorage: { getItem: () => null, setItem() {} }, Intl, Date, Math, console, window: {} });
vm.runInContext(src + '\nthis.t={state,lonToX,latToY,xToLon,yToLat,tileUrl,navigateUrl,sanitizeRemote,validTileTemplate,setRemote:r=>{mlRemote=r}};', ctx);
const t = ctx.t; const T = 'https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=abc123XYZ';

await test('Web Mercator maths: known points and exact round trips', () => {
  assert.equal(t.lonToX(0, 1), 256); assert.equal(Math.round(t.latToY(0, 1)), 256);
  for (const [lat, lon] of [[6.9271, 79.8612], [9.66, 80.02], [5.95, 80.55]]) for (const z of [8, 15, 18]) {
    assert.ok(Math.abs(t.xToLon(t.lonToX(lon, z), z) - lon) < 1e-9); assert.ok(Math.abs(t.yToLat(t.latToY(lat, z), z) - lat) < 1e-9);
  }
  assert.equal(Math.floor(t.lonToX(79.8612, 16) / 256), 47306);   // Colombo, tile column at zoom 16
});
await test('navigation link: turn-by-turn, walking when near, driving when far, destination only', () => {
  const near = t.navigateUrl(6.92712345, 79.8612, 0.4), far = t.navigateUrl(7.29, 80.63, 12), unknown = t.navigateUrl(7, 80, null);
  assert.match(near, /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=6\.927123%2C79\.861200&travelmode=walking&dir_action=navigate$/);
  assert.match(far, /travelmode=driving/); assert.match(unknown, /travelmode=driving/); assert.ok(!near.includes('origin'));
});
await test('maps setting: only an https MapTiler template with {z}/{x}/{y} enables the map', () => {
  assert.equal(t.sanitizeRemote(null).maps.enabled, false);
  assert.deepEqual({ ...t.sanitizeRemote({ maps: { enabled: true, tiles: T } }).maps }, { enabled: true, tiles: T });
  for (const bad of ['http://api.maptiler.com/{z}/{x}/{y}', 'https://evil.example/{z}/{x}/{y}', T.replace('{y}', ''), T + '"><img>', T + ' x', 'x'.repeat(400)])
    assert.equal(t.sanitizeRemote({ maps: { enabled: true, tiles: bad } }).maps.enabled, false, bad.slice(0, 40));
  assert.equal(t.sanitizeRemote({ maps: { enabled: 'yes', tiles: T } }).maps.enabled, false);
});
await test('tile URLs wrap around the date line and refuse rows outside the world', () => {
  t.setRemote(t.sanitizeRemote({ maps: { enabled: true, tiles: T } }));
  assert.equal(t.tileUrl(2, -1, 1), T.replace('{z}', 2).replace('{x}', 3).replace('{y}', 1));
  assert.equal(t.tileUrl(2, 0, 4), ''); assert.equal(t.tileUrl(2, 0, -1), '');
});
await test('status text updated for automatic ACJU times in all three languages', () => {
  const h = fs.readFileSync('app/snapshots/live-v25.html', 'utf8');
  assert.ok(!h.includes('confirm zone and times')); assert.ok(h.includes('ACJU times · choose your zone') && h.includes('ACJU நேரங்கள்') && h.includes('ACJU වේලාවන්'));
});

// backend: maps block from the secret, CSP
const ts = fs.readFileSync('release/index.ts', 'utf8');
const boot = key => { let handler; const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'a', ...(key ? { MAPTILER_KEY: key } : {}) };
  vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, encodeURIComponent, fetch: async () => new Response('[]', { headers: { 'content-type': 'application/json' } }), console });
  return p => handler(new Request('https://f' + p)); };
await test('settings API: maps enabled only when a valid MAPTILER_KEY secret is set', async () => {
  const off = await (await boot(null)('/?api=settings')).json(); assert.deepEqual(off.settings.maps, { enabled: false, tiles: '' });
  const bad = await (await boot('short')('/?api=settings')).json(); assert.equal(bad.settings.maps.enabled, false);
  const on = await (await boot('AbCdEf123456ghIJ')('/?api=settings')).json();
  assert.equal(on.settings.maps.enabled, true); assert.equal(on.settings.maps.tiles, 'https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=AbCdEf123456ghIJ');
});
await test('app HTML CSP allows MapTiler images and nothing else new', async () => {
  const r = await boot(null)('/?ml_bridge=1'); const csp = r.headers.get('content-security-policy');
  const img = (csp.match(/img-src ([^;]*);/) || [])[1] || ''; assert.ok(img.split(' ').includes('https://api.maptiler.com'), img);
  assert.ok(img.split(' ').every(x => ["'self'", 'data:', 'blob:', 'https://api.maptiler.com', 'https://*.googleusercontent.com', 'https://tkcgbjttebqqgwdmzzhm.supabase.co', 'https://upload.wikimedia.org', 'https://*.fbcdn.net'].includes(x)), img);  // v26/v27 photo hosts; v59 blob: for planner photos kept on the phone
  assert.ok(csp.includes("connect-src 'self';") && csp.includes("default-src 'none'"));
});
console.log('TOTAL PASSED ' + n);
