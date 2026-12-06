// v30: "My Fajr" (Rijal Al-Fajr phase 1). Server: the fajr switch in ?api=settings. Client: the counting rules.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const ts = fs.readFileSync('release/index.ts', 'utf8');
const html = fs.readFileSync('app/snapshots/live-v30.html', 'utf8');
const mjs = fs.readFileSync('app/snapshots/live-v30.mjs', 'utf8');
const SB = 'https://tkcgbjttebqqgwdmzzhm.supabase.co';
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });

function boot(rows) {
  const fetchImpl = async url => {
    const u = String(url);
    if (u.includes('/rest/v1/app_settings')) return rows === null ? new Response('{"message":"relation does not exist"}', { status: 404 }) : json(rows);
    return json([]);
  };
  let handler; const env = { SUPABASE_URL: SB, SUPABASE_ANON_KEY: 'anon-key', SUPABASE_SERVICE_ROLE_KEY: 'svc' };
  vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, encodeURIComponent, decodeURIComponent, fetch: fetchImpl, console });
  return p => handler(new Request('https://f' + p));
}
const settings = async rows => (await (await boot(rows)('/?api=settings')).json()).settings;

// The client counting functions, lifted out of the built page and run on their own.
const pick = name => { const m = mjs.match(new RegExp('function ' + name + '\\([\\s\\S]*?\\n(?=function |var |\\S)')); assert.ok(m, name); return m[0]; };
const raw = vm.runInNewContext(['fjClean', 'fjShift', 'fjStats'].map(pick).join('\n') + ';({fjClean,fjShift,fjStats})', { Object, Array, Date, Number, JSON });
const copy = x => JSON.parse(JSON.stringify(x));  // objects from the vm realm compare cleanly once copied
const lib = { fjClean: d => copy(raw.fjClean(d)), fjShift: raw.fjShift, fjStats: (d, t) => copy(raw.fjStats(d, t)) };
const days = (...keys) => Object.fromEntries(keys.map(k => [k, 'm']));

await test('settings: fajr is on when the database has no fajr row', async () => {
  assert.deepEqual((await settings([{ key: 'discover', value: { enabled: true }, updated_at: '2026-12-06T00:00:00Z' }])).fajr, { enabled: true });
});
await test('settings: the owner can switch fajr off', async () => {
  assert.deepEqual((await settings([{ key: 'fajr', value: { enabled: false }, updated_at: '2026-12-06T00:00:00Z' }])).fajr, { enabled: false });
});
await test('settings: database unavailable gives the safe default (on)', async () => {
  assert.deepEqual((await settings(null)).fajr, { enabled: true });
});
await test('rollback copy is the exact v29 release and v30 only adds the fajr switch to the server', async () => {
  const v29 = fs.readFileSync('release/index-v29.ts', 'utf8'), strip = s => s.replace(/const salahHtml=".*";\n/, '');
  const v30 = fs.existsSync('release/index-v30.ts') ? fs.readFileSync('release/index-v30.ts', 'utf8') : ts;  // after v30 ships, compare its own rollback copy
  const back = strip(v30).replace(',fajr:{enabled:!(raw.fajr&&typeof raw.fajr==="object"&&raw.fajr.enabled===false)}', '').replace(',fajr:{enabled:true}},source:"defaults"', '},source:"defaults"');
  assert.equal(back, strip(v29));
});
await test('page: the card sits at the end of Today, after the prayer times (which do not move)', async () => {
  const today = html.slice(html.indexOf('id="todayTab"'), html.indexOf('id="nearbyTab"'));
  assert.ok(today.indexOf('id="fajrCard"') > today.indexOf('id="prayerList"') && today.indexOf('id="fajrCard"') > today.indexOf('id="extraTimes"'));
  const v29 = fs.readFileSync('app/snapshots/live-v29.html', 'utf8'); const t29 = v29.slice(v29.indexOf('id="todayTab"'), v29.indexOf('id="nearbyTab"'));
  assert.equal(today.slice(0, today.indexOf('<div class="fajr-card"')), t29.slice(0, t29.indexOf('</details>') + '</details>'.length), 'everything above the card is unchanged');
  for (const id of ['fajrMasjid', 'fajrHome', 'fajrUndo', 'fajrCh', 'fajrRemind']) assert.equal(html.split('id="' + id + '"').length, 2, id);
});
await test('page: nothing about Fajr progress is ever sent: no fetch or beacon near the fajr code', async () => {
  const code = mjs.slice(mjs.indexOf('// ---- v30: My Fajr'), mjs.indexOf("document.querySelectorAll('.nav-button').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));"));
  assert.ok(code.length > 1000); assert.ok(!/fetch\(|sendBeacon|XMLHttpRequest|WebSocket/.test(code));
  assert.ok(code.includes("localStorage.setItem('ml.fajr.v1'"));
});
await test('every My Fajr string exists in English, Tamil and Sinhala', async () => {
  const sets = [...code_assigns()]; assert.equal(sets.length, 3);
  const keys = sets.map(s => Object.keys(s).sort().join()); assert.equal(keys[0], keys[1]); assert.equal(keys[0], keys[2]);
  for (const s of sets) for (const v of Object.values(s)) assert.ok(typeof v === 'string' && v.trim());
  function* code_assigns() { for (const m of mjs.matchAll(/Object\.assign\(UI\.(en|ta|si),(\{"fjTitle".*?\})\);/g)) yield JSON.parse(m[2]); }
});
await test('clean: only real dates with m/h, only 7/30/40 challenges; garbage becomes empty', async () => {
  assert.deepEqual(lib.fjClean(null), { v: 1, days: {}, ch: null });
  assert.deepEqual(lib.fjClean('x'), { v: 1, days: {}, ch: null });
  assert.deepEqual(lib.fjClean([1]), { v: 1, days: {}, ch: null });
  const c = lib.fjClean({ days: { '2026-12-01': 'm', '2026-12-02': 'h', '2026-12-03': 'x', 'bad': 'm', '2026-12-04<script>': 'm' }, ch: { len: 365, start: '2026-12-01' } });
  assert.deepEqual(c.days, { '2026-12-01': 'm', '2026-12-02': 'h' }); assert.equal(c.ch, null);
  assert.deepEqual(lib.fjClean({ ch: { len: 40, start: '2026-12-01', extra: 1 } }).ch, { len: 40, start: '2026-12-01' });
});
await test('date shift crosses months, years and leap days', async () => {
  assert.equal(lib.fjShift('2026-12-31', 1), '2027-01-01'); assert.equal(lib.fjShift('2027-03-01', -1), '2027-02-28');
  assert.equal(lib.fjShift('2028-03-01', -1), '2028-02-29'); assert.equal(lib.fjShift('2026-12-07', -7), '2026-11-30');
});
await test('streak counts back from today, or from yesterday while today is still open', async () => {
  const t = '2026-12-10';
  assert.equal(lib.fjStats({ days: days('2026-12-08', '2026-12-09', '2026-12-10'), ch: null }, t).streak, 3);
  const open = lib.fjStats({ days: days('2026-12-08', '2026-12-09'), ch: null }, t);
  assert.equal(open.streak, 2); assert.equal(open.missed, false); assert.equal(open.today, null);
});
await test('a missed day ends the streak but never the total, and shows the gentle message', async () => {
  const s = lib.fjStats({ days: days('2026-12-01', '2026-12-02', '2026-12-05'), ch: null }, '2026-12-07');
  assert.equal(s.streak, 0); assert.equal(s.total, 3); assert.equal(s.missed, true);
  const fresh = lib.fjStats({ days: {}, ch: null }, '2026-12-07'); assert.equal(fresh.missed, false); assert.equal(fresh.total, 0);
});
await test('challenges count days prayed since the start, not an unbroken run', async () => {
  const d = { days: days('2026-11-20', '2026-12-01', '2026-12-02', '2026-12-04', '2026-12-07'), ch: { len: 7, start: '2026-12-01' } };
  const s = lib.fjStats(d, '2026-12-07'); assert.equal(s.inCh, 4); assert.equal(s.total, 5);
});
await test('a date in the future (wrong phone clock) is not counted', async () => {
  const s = lib.fjStats({ days: days('2026-12-07', '2027-01-01'), ch: { len: 7, start: '2026-12-01' } }, '2026-12-07');
  assert.equal(s.total, 1); assert.equal(s.inCh, 1);
});
console.log('TOTAL PASSED ' + n);
