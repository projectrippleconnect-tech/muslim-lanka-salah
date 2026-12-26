// v40: masjid facility icons + community suggestions. Server routes in a fake Deno, page logic in a small DOM stub.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import crypto from 'node:crypto';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const ts = fs.readFileSync(fs.existsSync('release/index-v40.ts') ? 'release/index-v40.ts' : 'release/index.ts', 'utf8'), html = fs.readFileSync('app/snapshots/live-v40.html', 'utf8'), mjs = fs.readFileSync('app/snapshots/live-v40.mjs', 'utf8');
const snap = JSON.parse(fs.readFileSync('data/mosques/mosque-snapshot-v20.json', 'utf8'));
const M0 = snap.items[0], K0 = M0.osm_type + '/' + M0.osm_id, M1 = snap.items[1], K1 = M1.osm_type + '/' + M1.osm_id;
const SB = 'https://x.supabase.co', DEVICE = 'Abcdefghijklmnopqrstuvwxyz012345';

function server({ rows = null, rpc = null } = {}) {
  const calls = [];
  const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(String(url)); calls.push({ u, init, body: init.body ? JSON.parse(init.body) : null });
    if (u.pathname === '/rest/v1/masjid_facilities') return rows === null ? json({ code: '42P01', message: 'relation does not exist' }, 404) : json(rows);
    if (u.pathname === '/rest/v1/rpc/masjid_facility_suggest') return rpc ? rpc(JSON.parse(init.body)) : json({ saved: JSON.parse(init.body).p_items.length });
    return json({ message: 'unknown' }, 404);
  };
  let handler; const env = { SUPABASE_URL: SB, SUPABASE_ANON_KEY: 'anon-key', SUPABASE_SERVICE_ROLE_KEY: 'svc' };
  vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto: globalThis.crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, Uint8Array, encodeURIComponent, decodeURIComponent, fetch: fetchImpl, console });
  const req = (p, init) => handler(new Request('https://f/' + p, init));
  const post = (body, type = 'application/json') => req('?api=facility-suggest', { method: 'POST', headers: { 'content-type': type }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { req, post, calls };
}

await test('page embedded in release/index.ts equals live-v40.html', () => assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]), html));
await test('GET ?api=facilities: approved rows only, anon key, unknown mosques and bad rows dropped', async () => {
  const s = server({ rows: [
    { osm_key: K0, facility: 'ladies_prayer', checked_on: '2026-12-07', source: 'community' },
    { osm_key: K0, facility: 'vehicle_parking', checked_on: '2026-12-07', source: 'owner' },
    { osm_key: 'way/999999999999', facility: 'ladies_prayer', checked_on: '2026-12-07', source: 'owner' },
    { osm_key: K1, facility: 'swimming_pool', checked_on: '2026-12-07', source: 'owner' },
    { osm_key: K1, facility: 'ladies_washroom', checked_on: 'yesterday', source: 'owner' }] });
  const r = await s.req('?api=facilities'); assert.equal(r.status, 200);
  const d = await r.json(); assert.deepEqual(d, { format: 1, items: [{ k: K0, f: 'ladies_prayer', d: '2026-12-07', s: 'community' }, { k: K0, f: 'vehicle_parking', d: '2026-12-07', s: 'owner' }] });
  const c = s.calls[0]; assert.equal(c.u.searchParams.get('available'), 'eq.true'); assert.equal(c.init.headers.authorization, 'Bearer anon-key');
  assert.match(r.headers.get('cache-control'), /max-age=120/);
});
await test('GET ?api=facilities before the migration: 503, app keeps showing nothing', async () => {
  const r = await server().req('?api=facilities'); assert.equal(r.status, 503); assert.deepEqual((await r.json()).items, []);
});
await test('suggest: valid answers go to the review RPC with the service key and a hashed token only', async () => {
  const s = server(); const r = await s.post({ osm: K0, device: DEVICE, items: [{ facility: 'ladies_prayer', available: true }, { facility: 'wheelchair_access', available: false }] });
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { saved: 2 });
  const c = s.calls.find(x => x.u.pathname.endsWith('/masjid_facility_suggest')); assert.equal(c.init.headers.authorization, 'Bearer svc');
  assert.equal(c.body.p_osm_key, K0); assert.equal(c.body.p_name, M0.name.trim() || 'Unnamed mosque');
  assert.equal(c.body.p_device_hash, crypto.createHash('sha256').update('ml-facility-v1:' + DEVICE).digest('hex'));
  assert.ok(!JSON.stringify(c.body).includes(DEVICE), 'raw token never stored');
  assert.deepEqual(Object.keys(c.body).sort(), ['p_device_hash', 'p_items', 'p_name', 'p_osm_key']);
});
await test('suggest: bad input refused before the database', async () => {
  const s = server(); const ok = { osm: K0, device: DEVICE, items: [{ facility: 'ladies_prayer', available: true }] };
  for (const bad of [{ ...ok, osm: 'way/999999999999' }, { ...ok, osm: 'street/1' }, { ...ok, device: 'short' }, { ...ok, items: [] },
    { ...ok, items: [{ facility: 'pool', available: true }] }, { ...ok, items: [{ facility: 'ladies_prayer', available: 'yes' }] },
    { ...ok, items: [{ facility: 'ladies_prayer', available: true }, { facility: 'ladies_prayer', available: false }] },
    { ...ok, items: Array(5).fill({ facility: 'ladies_prayer', available: true }) }])
    assert.equal((await s.post(bad)).status, 400, JSON.stringify(bad).slice(0, 90));
  assert.equal((await s.post('not json')).status, 400);
  assert.equal((await s.post(ok, 'text/plain')).status, 415);
  assert.equal((await s.post('x'.repeat(2100))).status, 413);
  assert.equal(s.calls.length, 0);
});
await test('suggest: limit reached → 429; database down → 503; GET → 405', async () => {
  const lim = server({ rpc: () => new Response(JSON.stringify({ code: '54000', message: 'Too many suggestions' }), { status: 400 }) });
  assert.equal((await lim.post({ osm: K0, device: DEVICE, items: [{ facility: 'ladies_prayer', available: true }] })).status, 429);
  const down = server({ rpc: () => new Response('{}', { status: 500 }) });
  assert.equal((await down.post({ osm: K0, device: DEVICE, items: [{ facility: 'ladies_prayer', available: true }] })).status, 503);
  assert.equal((await server().req('?api=facility-suggest')).status, 405);
});
await test('other writes still refused', async () => {
  const s = server(); assert.equal((await s.req('?api=settings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 405);
  assert.equal((await s.req('?api=facilities', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 405);
});
await test('strings in English, Tamil and Sinhala', () => {
  const S = vm.runInNewContext('(' + mjs.match(/const FAC_STRINGS=(\{[\s\S]*?\n\});/)[1] + ')');
  const keys = Object.keys(S.en); assert.ok(keys.length >= 20);
  for (const l of ['ta', 'si']) for (const k of keys) assert.ok(S[l][k] && S[l][k] !== S.en[k] || /Muslim Lanka/.test(S[l][k]), l + ' ' + k);
  for (const l of ['en', 'ta', 'si']) for (const k of ['facShown', 'facOwner']) assert.ok(S[l][k].includes('{d}'));
  assert.ok(!/official|verified|guarantee/i.test(Object.values(S.en).join(' ')), 'no overclaiming');
});
await test('mobile build reads facilities from the production API', () => {
  const b = fs.readFileSync('mobile/scripts/build-www.mjs', 'utf8');
  assert.ok(b.includes("h.replace(/fetch\\('\\/?\\?api=([a-z-]+)/g"), 'one general rule sends every ?api= call to the production address (mobile/scripts/test-www.mjs checks the result)');
  assert.equal(mjs.split("fetch('?api=facilities'").length, 2); assert.equal(mjs.split("fetch('?api=facility-suggest'").length, 2);
});

// --- page logic in a DOM stub
const src = mjs.split("\n$('settingsButton').onclick=")[0];
function el(tag) { const e = { tag, children: [], dataset: {}, attrs: {}, textContent: '', value: '', hidden: false, disabled: false, append(...x) { this.children.push(...x) }, replaceChildren(...x) { this.children = [...x] }, setAttribute(k, v) { this.attrs[k] = String(v) }, getAttribute(k) { return this.attrs[k] } }; return e; }
const els = Object.fromEntries(['mosqueResults', 'mosqueStatus', 'mosqueSourceNote', 'mosqueSearchInput', 'mosqueRadius', 'mosqueCredit', 'mosqueMap', 'mosqueMapToggle', 'sheetTitle', 'sheetBody', 'overlay', 'closeSheet'].map(k => [k, el('div')]));
els.closeSheet.focus = () => {};
const ids = {}, store = new Map(), posts = [];
let facResponse = { format: 1, items: [] };
const doc = { activeElement: null, getElementById: k => els[k] || ids[k], createElement: t => { const e = el(t); return new Proxy(e, { set(o, p, v) { o[p] = v; if (p === 'id') ids[v] = e; return true } }) }, createElementNS: (ns, t) => el(t) };
const fetchStub = async (url, init = {}) => {
  if (url === '?api=facilities') return { ok: true, json: async () => facResponse };
  if (url === '?api=facility-suggest') { posts.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ saved: 1 }) }; }
  return { ok: false };
};
const ctx = vm.createContext({ document: doc, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)) }, Intl, Date, Math, console, AbortSignal, crypto: globalThis.crypto, btoa, fetch: fetchStub });
vm.runInContext(src + '\nthis.a={state,live,MOSQUE_SNAPSHOT,renderNearby,loadFacilities,facRow,facFor,facSuggestSheet,facState};', ctx);
const x = ctx.a; const here = { lat: M0.lat, lon: M0.lon, accuracy: 10, at: Date.now() };
const find = (node, pred, out = []) => { if (!node || typeof node !== 'object') return out; if (pred(node)) out.push(node); for (const c of node.children || []) find(c, pred, out); return out; };
const rowFor = m => x.facRow(m, m.name);

await test('no approved facilities: no icons, just "Suggest facilities"', () => {
  const r = rowFor(M0); assert.equal(find(r, e => e.className === 'fac-icon').length, 0);
  const s = find(r, e => e.className === 'fac-suggest'); assert.equal(s.length, 1); assert.equal(s[0].textContent, 'Suggest facilities');
});
await test('approved facilities show as icons in a fixed order; tap opens the label and date', async () => {
  facResponse = { format: 1, items: [{ k: K0, f: 'wheelchair_access', d: '2026-12-07', s: 'community' }, { k: K0, f: 'ladies_prayer', d: '2026-12-06', s: 'owner' }] };
  await x.loadFacilities();
  const r = rowFor(M0), icons = find(r, e => e.className === 'fac-icon');
  assert.deepEqual(icons.map(i => i.dataset.facility), ['ladies_prayer', 'wheelchair_access']);
  assert.deepEqual(icons.map(i => i.attrs['aria-label']), ['Ladies’ prayer area', 'Wheelchair access']);
  icons[1].onclick(); assert.equal(els.sheetTitle.textContent, 'Wheelchair access');
  assert.match(JSON.stringify(els.sheetBody.children.map(c => find(c, e => e.tag === 'p').map(p => p.textContent))), /approved on 2026-12-07\. Please confirm locally/);
  icons[0].onclick(); assert.match(JSON.stringify(find(els.sheetBody, e => e.tag === 'p').map(p => p.textContent)), /Added by Muslim Lanka on 2026-12-06/);
  assert.equal(find(rowFor(M1), e => e.className === 'fac-icon').length, 0, 'other mosques unaffected');
  assert.ok(store.get('ml.facilities.v1'), 'cached for offline');
});
await test('invalid facilities data is ignored', async () => {
  const before = x.facState.ver; facResponse = { format: 1, items: [{ k: K0, f: 'pool', d: '2026-12-07', s: 'owner' }] };
  await x.loadFacilities(); assert.equal(x.facState.ver, before); assert.equal(x.facFor(M0).length, 2);
});
await test('suggest sheet: Yes/No/Not sure per facility; sends only the answered ones, with no location', async () => {
  x.facSuggestSheet(M0, M0.name);
  assert.equal(els.sheetTitle.textContent, M0.name);
  const qs = find(els.sheetBody, e => e.className === 'fac-q'); assert.equal(qs.length, 4);
  const btn = (fid, ans) => find(qs.find(q => q.dataset.facility === fid), e => e.dataset.answer === ans)[0];
  const send = ids.facSend;
  await send.onclick(); assert.equal(posts.length, 0, 'nothing chosen → nothing sent');
  assert.match(find(els.sheetBody, e => e.className === 'fac-msg')[0].textContent, /at least one/);
  btn('vehicle_parking', 'true').onclick(); btn('ladies_washroom', 'false').onclick(); btn('ladies_washroom', 'null').onclick(); btn('ladies_washroom', 'true').onclick();
  assert.equal(btn('vehicle_parking', 'true').attrs['aria-checked'], 'true'); assert.equal(btn('vehicle_parking', 'null').attrs['aria-checked'], 'false');
  x.live.pos = here; await send.onclick();
  assert.equal(posts.length, 1); const p = posts[0];
  assert.deepEqual(Object.keys(p).sort(), ['device', 'items', 'osm']); assert.equal(p.osm, K0);
  assert.deepEqual(p.items, [{ facility: 'vehicle_parking', available: true }, { facility: 'ladies_washroom', available: true }]);
  assert.match(p.device, /^[A-Za-z0-9_-]{22,64}$/); assert.equal(store.get('ml.device.v1'), p.device);
  assert.ok(!JSON.stringify(p).includes(String(here.lat)), 'no location sent');
  assert.match(find(els.sheetBody, e => e.className === 'fac-thanks')[0].textContent, /after it is checked/);
});
await test('the same random token is reused, so the server can apply per-phone limits', async () => {
  x.facSuggestSheet(M1, M1.name); find(els.sheetBody, e => e.dataset.answer === 'true')[0].onclick(); await ids.facSend.onclick();
  assert.equal(posts[1].device, posts[0].device);
});
await test('mosque list rows carry the facility row; it re-renders when data arrives', async () => {
  x.live.pos = here; els.mosqueResults.dataset = {}; x.renderNearby();
  const rows = els.mosqueResults.children; assert.ok(rows.length > 0);
  const first = rows.find(r => JSON.stringify(find(r, e => e.className === 'fac-suggest').map(e => e.dataset.facSuggest)).includes(K0));
  assert.ok(first, 'row for the nearest mosque has a facility row');
  const key = els.mosqueResults.dataset.key; facResponse = { format: 1, items: [{ k: K0, f: 'ladies_washroom', d: '2026-12-08', s: 'community' }] };
  await x.loadFacilities(); assert.notEqual(els.mosqueResults.dataset.key, key);
});
await test('Tamil and Sinhala labels on icons', async () => {
  for (const [l, want] of [['ta', 'பெண்கள் கழிப்பறை'], ['si', 'කාන්තා වැසිකිළිය']]) { x.state.lang = l; assert.equal(find(rowFor(M0), e => e.className === 'fac-icon')[0].attrs['aria-label'], want); }
  x.state.lang = 'en';
});
console.log('TOTAL PASSED ' + n);
