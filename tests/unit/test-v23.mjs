// v23 tests: admin/remote settings, user display settings, and a hardening battery against the
// real Edge Function (release/index.ts) running under a stub Deno runtime with a controllable fetch.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };

// ---------- frontend pure logic (live-v23.mjs) ----------
const src = fs.readFileSync('app/snapshots/live-v23.mjs', 'utf8').split("\n$('settingsButton').onclick=")[0];
const store = {};
const fctx = vm.createContext({ localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v } }, Intl, Date, Math, console, window: {} });
vm.runInContext(src + '\nthis.t={state,clockText,sanitizeRemote,sanitizeDisplay,activeAnnouncement,hijriLabel,hijriOffset,displayClock,UI,REMOTE_DEFAULTS,setRemote:r=>{mlRemote=r},getRemote:()=>mlRemote};', fctx);
const t = fctx.t;

await test('remote settings: defaults for missing, null, array and garbage input', () => {
  for (const x of [null, undefined, 7, 'x', [], {}]) {
    const o = t.sanitizeRemote(x);
    assert.equal(o.announcement.enabled, false); assert.equal(o.hijri.enabled, true);
    assert.equal(o.hijri.offset_days, 0); assert.equal(o.discover.enabled, true);
  }
});
await test('remote settings: hostile values are clamped, trimmed and stripped of control characters', () => {
  const o = t.sanitizeRemote({ announcement: { enabled: 'yes', level: '<script>', text: { en: ' Eid\u0000 tomorrow\n ' + 'x'.repeat(400), ta: 5 }, expires_at: 'never' }, hijri: { enabled: 0, offset_days: 9 }, discover: { enabled: 'false' } });
  assert.equal(o.announcement.enabled, false);           // only literal true enables
  assert.equal(o.announcement.level, 'info');
  assert.ok(!/[\u0000-\u001f]/.test(o.announcement.text.en) && o.announcement.text.en.length <= 280);
  assert.equal(o.announcement.text.ta, ''); assert.equal(o.announcement.expires_at, null);
  assert.equal(o.hijri.enabled, true);                    // only literal false disables
  assert.equal(o.hijri.offset_days, 0); assert.equal(o.discover.enabled, true);
  assert.equal(t.sanitizeRemote({ hijri: { offset_days: -2 } }).hijri.offset_days, -2);
  assert.equal(t.sanitizeRemote({ hijri: { offset_days: 1.5 } }).hijri.offset_days, 0);
  assert.equal(t.sanitizeRemote({ discover: { enabled: false } }).discover.enabled, false);
});
await test('announcement: language fallback, expiry and disabled states', () => {
  const now = Date.parse('2027-03-01T00:00:00Z');
  const r = t.sanitizeRemote({ announcement: { enabled: true, level: 'important', text: { en: 'Eid', ta: '', si: 'ඊද්' }, expires_at: '2027-03-02T00:00:00Z' } });
  assert.deepEqual({ ...t.activeAnnouncement(r, 'si', now) }, { text: 'ඊද්', level: 'important' });
  assert.equal(t.activeAnnouncement(r, 'ta', now).text, 'Eid');           // falls back to English
  assert.equal(t.activeAnnouncement(r, 'en', Date.parse('2027-03-03T00:00:00Z')), null); // expired
  assert.equal(t.activeAnnouncement(t.sanitizeRemote(null), 'en', now), null);
  assert.equal(t.activeAnnouncement(t.sanitizeRemote({ announcement: { enabled: true, text: { en: '' } } }), 'en', now), null);
});
await test('user display settings: sanitizer keeps only valid values', () => {
  assert.deepEqual({ ...t.sanitizeDisplay(null) }, { hijri: true, hijriOffset: null, clock24: false });
  assert.deepEqual({ ...t.sanitizeDisplay({ hijri: false, hijriOffset: 2, clock24: true }) }, { hijri: false, hijriOffset: 2, clock24: true });
  assert.equal(t.sanitizeDisplay({ hijriOffset: 3 }).hijriOffset, null);
  assert.equal(t.sanitizeDisplay({ hijriOffset: '' }).hijriOffset, null);
  assert.equal(t.sanitizeDisplay({ clock24: 'yes' }).clock24, false);
});
await test('Hijri date: user override beats admin default; admin or user can hide it', () => {
  const day = new Date('2027-02-15T06:00:00Z');
  t.state.lang = 'en'; t.state.display = t.sanitizeDisplay(null);
  t.setRemote(t.sanitizeRemote({ hijri: { enabled: true, offset_days: 0 } }));
  const base = t.hijriLabel(day);
  t.setRemote(t.sanitizeRemote({ hijri: { enabled: true, offset_days: 1 } }));
  assert.equal(t.hijriOffset(), 1);
  const plusOne = t.hijriLabel(day);
  t.setRemote(t.sanitizeRemote({ hijri: { enabled: true, offset_days: 0 } }));
  assert.equal(plusOne, t.hijriLabel(new Date(day.getTime() + 86400000)));   // +1 offset == next day's date
  t.setRemote(t.sanitizeRemote({ hijri: { enabled: true, offset_days: 1 } }));
  t.state.display = t.sanitizeDisplay({ hijriOffset: 0 });
  assert.equal(t.hijriOffset(), 0); assert.equal(t.hijriLabel(day), base);
  if (base) assert.notEqual(plusOne, base);
  t.state.display = t.sanitizeDisplay({ hijri: false }); assert.equal(t.hijriLabel(day), '');
  t.state.display = t.sanitizeDisplay(null); t.setRemote(t.sanitizeRemote({ hijri: { enabled: false } })); assert.equal(t.hijriLabel(day), '');
});
await test('clock: 12-hour by default, 24-hour when the user chooses it', () => {
  const at = new Date('2027-01-01T13:05:00Z'); // 18:35 in Colombo
  t.state.display = t.sanitizeDisplay(null); assert.match(t.displayClock(at), /6:35\s?PM/i);
  t.state.display = t.sanitizeDisplay({ clock24: true }); assert.match(t.displayClock(at), /18:35/);
  assert.equal(t.clockText('18:35'), '18:35'); assert.equal(t.clockText('bad'), '—');
  t.state.display = t.sanitizeDisplay(null); assert.match(t.clockText('18:35'), /6:35 PM/);
});
await test('every new UI string exists in English, Tamil and Sinhala', () => {
  const keys = ['displayTitle', 'displaySub', 'showHijri', 'hijriAdjust', 'hijriAuto', 'days', 'clock24', 'saveSettings', 'settingsSaved', 'hijriHelp'];
  for (const l of ['en', 'ta', 'si']) for (const k of keys) assert.ok(typeof t.UI[l][k] === 'string' && t.UI[l][k].length > 0, l + ':' + k);
});
await test('generated HTML keeps one nonce-able module script and new controls use safe DOM only', () => {
  const html = fs.readFileSync('app/snapshots/live-v23.html', 'utf8');
  assert.equal((html.match(/<script\b/gi) || []).length, 1);
  const added = html.slice(html.indexOf('function paintRemote('), html.indexOf('function paintNew('));
  assert.ok(added.includes('textContent') && !added.includes('innerHTML'));
  const display = html.slice(html.indexOf('function openDisplay('), html.indexOf('function openLanguage('));
  assert.ok(!display.includes('innerHTML') && !display.includes('fragment('));
});

// ---------- backend hardening battery (release/index.ts) ----------
const ts = fs.readFileSync('release/index.ts', 'utf8');
let handler, fetchImpl = async () => { throw Error('offline') };
const env = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'anon' };
vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, encodeURIComponent, fetch: (...a) => fetchImpl(...a), console }, { filename: 'release/index.ts' });
const call = (path, init) => handler(new Request('https://fn.example' + path, init));
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

await test('settings API: safe defaults when the database or table is unavailable', async () => {
  fetchImpl = async () => new Response('{"message":"relation does not exist"}', { status: 404 });
  const r = await call('/?api=settings'); const b = await r.json();
  assert.equal(r.status, 200); assert.equal(b.source, 'defaults');
  const { maps, photos, fajr, live, ...core } = b.settings; assert.ok(!fajr || fajr.enabled === true);  // v30 adds the fajr switch, on by default
  assert.ok(!live || live.enabled === false);  // v44 adds the LIVE switch, off by default
  assert.ok(!maps || maps.enabled === false); assert.ok(!photos || typeof photos.enabled === 'boolean');  // later versions add maps/photos blocks (v27: photos on by default, free sources)
  assert.deepEqual(core, { announcement: { enabled: false, level: 'info', text: { en: '', ta: '', si: '' }, expires_at: null }, hijri: { enabled: true, offset_days: 0 }, discover: { enabled: true } });
  assert.match(r.headers.get('cache-control'), /max-age=60/); assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
});
await test('settings API: database values are sanitized server-side', async () => {
  fetchImpl = async () => json([{ key: 'announcement', value: { enabled: true, level: 'evil', text: { en: 'Eid\u0007 ' + 'y'.repeat(500) }, expires_at: '2027-03-12T00:00:00+05:30' }, updated_at: '2026-12-06T00:00:00Z' }, { key: 'hijri', value: { enabled: true, offset_days: 7 } }, { key: 'discover', value: { enabled: false } }, { key: 'evil', value: { x: 1 } }]);
  const b = await (await call('/?api=settings')).json();
  assert.equal(b.source, 'database'); assert.equal(b.settings.announcement.level, 'info');
  assert.ok(b.settings.announcement.text.en.length <= 280 && !/\u0007/.test(b.settings.announcement.text.en));
  assert.equal(b.settings.announcement.expires_at, '2027-03-11T18:30:00.000Z');
  assert.equal(b.settings.hijri.offset_days, 0); assert.equal(b.settings.discover.enabled, false); assert.ok(!('evil' in b.settings));
});
await test('settings API is read-only (POST/PUT/DELETE rejected)', async () => {
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) assert.equal((await call('/?api=settings', { method, body: '{}' })).status, 405, method);
});
await test('unsupported methods and formats are rejected', async () => {
  assert.equal((await call('/', { method: 'PUT', body: 'x' })).status, 405);
  assert.equal((await call('/?format=xml')).status, 400);
  assert.equal((await call('/', { method: 'OPTIONS' })).status, 204);
});
await test('search API input validation: method, content type, size, checksum, control characters', async () => {
  fetchImpl = async () => json([]);
  assert.equal((await call('/?api=lookup&kind=product')).status, 405);
  assert.equal((await call('/?api=lookup&kind=product', { method: 'POST', body: '{"q":"x"}', headers: { 'content-type': 'text/plain' } })).status, 415);
  const post = body => call('/?api=lookup&kind=product', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
  assert.equal((await post({ q: '4006381333932' })).status, 400);          // bad EAN-13 checksum
  assert.equal((await post({ q: 'a'.repeat(101) })).status, 400);
  assert.equal((await post({ q: 'abc\u0001' })).status, 400);
  assert.equal((await post([1, 2])).status, 400);
  const bad = await call('/?api=lookup&kind=product', { method: 'POST', body: '{not json', headers: { 'content-type': 'application/json' } });
  assert.ok(bad.status >= 400 && bad.status < 500);
});
await test('status endpoint fails closed (503, operational:false) when the database is unreachable', async () => {
  fetchImpl = async () => { throw Error('down') };
  const r = await call('/?api=status'); assert.equal(r.status, 503); assert.equal((await r.json()).operational, false);
});
await test('bare root redirects to the HTML-safe host without caching', async () => {
  const r = await call('/'); assert.equal(r.status, 302); assert.match(r.headers.get('location'), /^https:\/\/muslim-lanka-live/); assert.equal(r.headers.get('cache-control'), 'no-store');
});
await test('app HTML: per-request nonce bound to CSP, no-store, framing and referrer protections', async () => {
  const a = await call('/?ml_bridge=1'), b = await call('/?ml_bridge=1');
  const ha = await a.text(), hb = await b.text();
  const na = ha.match(/<script nonce="([^"]+)"/)[1], nb = hb.match(/<script nonce="([^"]+)"/)[1];
  assert.notEqual(na, nb); assert.ok(/^[A-Za-z0-9]{16,}$/.test(na));
  const csp = a.headers.get('content-security-policy');
  assert.ok(csp.includes("'nonce-" + na + "'") && csp.includes("default-src 'none'") && csp.includes("base-uri 'none'"));
  assert.equal(a.headers.get('cache-control'), 'no-store'); assert.equal(a.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.equal(a.headers.get('referrer-policy'), 'no-referrer'); assert.ok(ha.includes('id="announcement"') && ha.includes('id="moreDisplay"'));
});
await test('mosque directory and service worker assets are served with correct types and caching', async () => {
  const m = await call('/?api=mosques'); const d = await m.json();
  assert.equal(m.status, 200); assert.equal(d.items.length, 535); assert.match(m.headers.get('cache-control'), /public/);
  const sw = await call('/?asset=sw'); assert.match(sw.headers.get('content-type'), /javascript/); assert.equal(sw.headers.get('service-worker-allowed'), '/');
});
await test('performance: app HTML is generated quickly (median under 25 ms)', async () => {
  const times = []; for (let i = 0; i < 25; i++) { const s = performance.now(); await (await call('/?ml_bridge=1')).text(); times.push(performance.now() - s); }
  times.sort((x, y) => x - y); const median = times[12];
  console.log('      median HTML render ' + median.toFixed(2) + ' ms, size ' + Math.round((await (await call('/?ml_bridge=1')).text()).length / 1024) + ' KB');
  assert.ok(median < 25, 'median ' + median);
});
console.log('TOTAL PASSED ' + n);
