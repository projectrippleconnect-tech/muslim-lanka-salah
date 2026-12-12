// v60: more mosques. Overture Places rows and community-added masjids (checked by the owner) join the OSM list,
// each with its own label. Server routes in a fake Deno, page logic in a small DOM stub.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import crypto from 'node:crypto';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const v = JSON.parse(fs.readFileSync('app/src/build.json', 'utf8')).version;
const ts = fs.readFileSync(fs.existsSync('release/index-v60.ts') ? 'release/index-v60.ts' : 'release/index.ts', 'utf8');
const html = fs.readFileSync('app/snapshots/live-v60.html', 'utf8'), mjs = fs.readFileSync('app/snapshots/live-v60.mjs', 'utf8');
const SB = 'https://x.supabase.co', DEVICE = 'Abcdefghijklmnopqrstuvwxyz012345';

function server({ rows = null, rpc = null } = {}) {
  const calls = [];
  const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(String(url)); calls.push({ u, init, body: init.body ? JSON.parse(init.body) : null });
    if (u.pathname === '/rest/v1/masjid_community') return rows === null ? json({ code: '42P01' }, 404) : json(rows);
    if (u.pathname === '/rest/v1/rpc/masjid_addition_suggest') return rpc ? rpc(JSON.parse(init.body)) : json({ saved: 1 });
    return json({ message: 'unknown' }, 404);
  };
  let handler; const env = { SUPABASE_URL: SB, SUPABASE_ANON_KEY: 'anon-key', SUPABASE_SERVICE_ROLE_KEY: 'svc' };
  vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto: globalThis.crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, Uint8Array, encodeURIComponent, decodeURIComponent, fetch: fetchImpl, console });
  const req = (p, init) => handler(new Request('https://f/' + p, init));
  const post = (body, type = 'application/json') => req('?api=masjid-add', { method: 'POST', headers: { 'content-type': type }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { req, post, calls };
}

await test('release v60: version, rollback copy of v59, page embedded in release/index.ts', () => {
  assert.ok(v >= 60); assert.ok(fs.existsSync('release/index-v59.ts'));
  assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]), html);
});
await test('Overture data file: licence, attribution and row shape', () => {
  const d = JSON.parse(fs.readFileSync('data/mosques/overture-mosques.json', 'utf8'));
  assert.equal(d.license, 'CDLA-Permissive-2.0'); assert.ok(/Overture Maps Foundation/.test(d.source));
  assert.ok(/approximate/.test(d.coverage) && /not an official register/.test(d.coverage));
  const ids = new Set();
  for (const m of d.items) {
    assert.ok(/^[0-9A-Za-z-]{8,64}$/.test(m.id) && !ids.has(m.id)); ids.add(m.id);
    assert.ok(m.name.trim() && m.name.length <= 200); assert.ok(m.lat >= 5.7 && m.lat <= 10.1 && m.lon >= 79.5 && m.lon <= 82.2);
  }
});
await test('GET ?api=community-mosques: approved rows via the anon key; bad rows dropped', async () => {
  const s = server({ rows: [
    { id: 1, name: ' Al Falah Jumma Masjid ', lat: 7.21, lon: 80.58, checked_on: '2026-12-12' },
    { id: 2, name: 'Far away', lat: 13.1, lon: 80.2, checked_on: '2026-12-12' },
    { id: 3, name: '', lat: 7.2, lon: 80.5, checked_on: '2026-12-12' },
    { id: 4, name: 'No date', lat: 7.2, lon: 80.5, checked_on: 'yesterday' }] });
  const r = await s.req('?api=community-mosques'); assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { format: 1, items: [{ id: 1, name: 'Al Falah Jumma Masjid', lat: 7.21, lon: 80.58, checked_on: '2026-12-12' }] });
  assert.equal(s.calls[0].init.headers.authorization, 'Bearer anon-key');
  assert.equal((await server().req('?api=community-mosques')).status, 503, 'table missing -> 503, app keeps going');
  assert.equal((await s.req('?api=community-mosques', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 405);
});
await test('POST ?api=masjid-add: service role, hashed device, rounded position, tidy name', async () => {
  const s = server();
  const r = await s.post({ name: '  Al  Falah​ Masjid ', lat: 7.2100004, lon: 80.5800004, accuracy: 12, device: DEVICE });
  assert.equal(r.status, 200);
  const c = s.calls.find(x => x.u.pathname.endsWith('/masjid_addition_suggest'));
  assert.equal(c.init.headers.authorization, 'Bearer svc');
  assert.deepEqual(c.body, { p_name: 'Al Falah Masjid', p_lat: 7.21, p_lon: 80.58, p_accuracy: 12,
    p_device_hash: crypto.createHash('sha256').update('ml-masjid-add-v1:' + DEVICE).digest('hex') });
});
await test('POST ?api=masjid-add: refuses bad input, maps limits and outages', async () => {
  const s = server(), ok = { name: 'Al Falah Masjid', lat: 7.21, lon: 80.58, accuracy: 12, device: DEVICE };
  for (const bad of [{ ...ok, name: 'x' }, { ...ok, name: 'y'.repeat(121) }, { ...ok, lat: 13 }, { ...ok, lon: 'x' }, { ...ok, accuracy: 80 }, { ...ok, accuracy: -1 }, { ...ok, device: 'short' }])
    assert.equal((await s.post(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await s.post('{bad')).status, 400);
  assert.equal((await s.post(ok, 'text/plain')).status, 415);
  assert.equal((await s.post({ ...ok, name: 'z'.repeat(1200) })).status, 413);
  assert.equal(s.calls.length, 0, 'nothing bad reaches the database');
  const lim = server({ rpc: () => new Response(JSON.stringify({ code: '54000' }), { status: 400 }) });
  assert.equal((await lim.post(ok)).status, 429);
  const down = server({ rpc: () => new Response('{}', { status: 500 }) });
  assert.equal((await down.post(ok)).status, 503);
  assert.equal((await s.req('?api=masjid-add')).status, 405);
});

// --- page logic in a DOM stub
const OVT = { as_of: '2026-12-01', release: '2026-12-01.0', license: 'CDLA-Permissive-2.0', items: [
  ['ovt-aaaaaaaa', 'Rahmaniyah Jumma Masjid', 7.2125, 80.5815, 0.95],
  ['ovt-bbbbbbbb', 'Daulagala Town Masjid', 7.2160, 80.5850, 0.9]] };
const marker = mjs.match(/const OVERTURE_MOSQUES=(\{.*?\});\n/);
assert.ok(marker, 'Overture data embedded in the script');
const src = mjs.replace(marker[0], 'const OVERTURE_MOSQUES=' + JSON.stringify(OVT) + ';\n').split("\n$('settingsButton').onclick=")[0];
function el(tag) { const e = { tag, children: [], dataset: {}, attrs: {}, textContent: '', value: '', hidden: false, disabled: false, isConnected: true, append(...x) { this.children.push(...x) }, replaceChildren(...x) { this.children = [...x] }, setAttribute(k, v) { this.attrs[k] = String(v) }, getAttribute(k) { return this.attrs[k] }, focus() {} }; return e; }
const els = Object.fromEntries(['mosqueResults', 'mosqueStatus', 'mosqueSourceNote', 'mosqueSearchInput', 'mosqueRadius', 'mosqueCredit', 'mosqueMap', 'mosqueMapToggle', 'sheetTitle', 'sheetBody', 'overlay', 'closeSheet'].map(k => [k, el('div')]));
els.closeSheet.focus = () => {};
const ids = {}, store = new Map(), posts = []; let community = { format: 1, items: [] }, addStatus = 200;
const doc = { activeElement: null, getElementById: k => els[k] || ids[k], createElement: t => { const e = el(t); return new Proxy(e, { set(o, p, val) { o[p] = val; if (p === 'id') ids[val] = e; return true } }) }, createElementNS: (ns, t) => el(t) };
const fetchStub = async (url, init = {}) => {
  if (url === '?api=community-mosques') return { ok: true, json: async () => community };
  if (url === '?api=masjid-add') { posts.push(JSON.parse(init.body)); return { ok: addStatus === 200, status: addStatus, json: async () => ({}) }; }
  return { ok: false };
};
const timers = [];
const ctx = vm.createContext({ document: doc, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, val) => store.set(k, String(val)) }, Intl, Date, Math, console, AbortSignal, crypto: globalThis.crypto, btoa, fetch: fetchStub, setInterval: (f) => { timers.push(f); return timers.length }, clearInterval: () => {} });
vm.runInContext(src + '\nthis.a={state,live,MOSQUE_SNAPSHOT,renderNearby,allMosques,loadCommunityMosques,masjidAddSheet,srcWords,mosqueMatches};', ctx);
const A = ctx.a;
const walk = (e, f, out = []) => { if (!e || typeof e !== 'object') return out; if (f(e)) out.push(e); for (const c of e.children || []) walk(c, f, out); return out; };
const here = { lat: 7.2124, lon: 80.5814, accuracy: 8, at: Date.now() };
A.live.pause = false; A.live.pos = { ...here };

await test('all sources in one list: OSM, Overture, community', async () => {
  const all = A.allMosques();
  assert.equal(all.length, A.MOSQUE_SNAPSHOT.items.length + 2);
  community = { format: 1, items: [{ id: 7, name: 'Al Falah Jumma Masjid', lat: 7.2126, lon: 80.5816, checked_on: '2026-12-12' }] };
  await A.loadCommunityMosques();
  const all2 = A.allMosques(), keys = all2.filter(m => m.src).map(m => m.key);
  assert.deepEqual([...keys].sort(), ['ml/7', 'ovt/ovt-bbbbbbbb'], 'Overture row within 80 m of a checked masjid is hidden');
  assert.ok(JSON.parse(store.get('ml.community.v1')).items.length === 1, 'kept on the phone for offline use');
});
await test('community data is checked before use', async () => {
  const before = A.live.community;
  community = { format: 1, items: [{ id: 8, name: 'Bad', lat: 13.2, lon: 80.2, checked_on: '2026-12-12' }] };
  await A.loadCommunityMosques(); assert.equal(A.live.community, before);
  community = { format: 1, items: [{ id: 7, name: 'Al Falah Jumma Masjid', lat: 7.2126, lon: 80.5816, checked_on: '2026-12-12' }] };
});
await test('nearby list: each source labelled; no facility button or photo lookup for non-OSM rows; add button', () => {
  A.state.lang = 'en'; A.renderNearby();
  const rows = walk(els.mosqueResults, e => e.className === 'mosque-row');
  const bySrc = s => rows.filter(r => r.dataset.src === s);
  assert.ok(bySrc('ml').length === 1 && bySrc('ovt').length === 1 && bySrc('osm').length >= 1);
  const ml = bySrc('ml')[0], ovt = bySrc('ovt')[0];
  assert.ok(walk(ml, e => /mosque-src-ml/.test(e.className || '')).length === 1);
  assert.ok(walk(ovt, e => /approximate/.test(e.textContent || '')).length === 1);
  for (const r of [ml, ovt]) { assert.equal(walk(r, e => e.className === 'fac-row').length, 0); assert.equal(walk(r, e => e.dataset?.osm).length, 0); }
  assert.ok(walk(bySrc('osm')[0], e => e.className === 'fac-row').length === 1, 'OSM rows keep facilities');
  assert.ok(ids.masjidAddOpen, 'add button at the end of the list');
  assert.ok(/Overture/.test(els.mosqueSourceNote.textContent) && /not a complete or official register/i.test(els.mosqueSourceNote.textContent));
});
await test('add sheet: needs a precise fix; warns about a listed masjid nearby; sends name, position and device only', async () => {
  A.live.pos = { ...here, accuracy: 120, at: Date.now() };
  A.masjidAddSheet();
  const send = ids.masjidAddSend, name = ids.masjidAddName, where = walk(els.sheetBody, e => e.className === 'mosque-add-where')[0];
  assert.ok(send.disabled && /not precise/.test(where.textContent));
  A.live.pos = { ...here, at: Date.now() }; timers.at(-1)();
  assert.ok(!send.disabled && /Already listed/.test(where.textContent), where.textContent);
  name.value = ''; await send.onclick(); assert.equal(posts.length, 0);
  name.value = '  Masjidul  Arafa '; await send.onclick();
  assert.equal(posts.length, 1);
  assert.deepEqual(Object.keys(posts[0]).sort(), ['accuracy', 'device', 'lat', 'lon', 'name']);
  assert.equal(posts[0].name, 'Masjidul Arafa'); assert.equal(posts[0].lat, 7.2124); assert.equal(posts[0].accuracy, 8);
  assert.ok(/^[A-Za-z0-9_-]{22,64}$/.test(posts[0].device));
  assert.ok(walk(els.sheetBody, e => e.className === 'fac-thanks').length === 1);
  addStatus = 429; A.masjidAddSheet(); ids.masjidAddName.value = 'Another Masjid'; await ids.masjidAddSend.onclick();
  assert.ok(walk(els.sheetBody, e => /tomorrow/.test(e.textContent || '')).length === 1); addStatus = 200;
});
await test('strings in English, Tamil and Sinhala; nothing claims to be official or complete', () => {
  const S = A.srcWords, keys = Object.keys(S.en);
  for (const l of ['ta', 'si']) for (const k of keys) assert.ok(S[l][k] && (S[l][k] !== S.en[k]), l + ' ' + k);
  for (const l of ['en', 'ta', 'si']) { assert.ok(S[l].addHere.includes('{n}') && S[l].addAcc.includes('{n}') && S[l].addNear.includes('{n}') && S[l].addNear.includes('{t}')); }
  const en = Object.values(S.en).join(' ').replace(/not a complete or official register/i, '');
  assert.ok(!/official|verified|guarantee|complete/i.test(en), 'no overclaiming');
});
await test('mobile build: new calls go to the production API in the app', () => {
  assert.ok(mjs.includes("ML_NATIVE?ML_API:'';const r=await fetch(base+'?api=community-mosques'"));
  assert.ok(mjs.includes("ML_NATIVE?ML_API:'';const r=await fetch(base+'?api=masjid-add'"));
});
console.log('TOTAL PASSED', n);
