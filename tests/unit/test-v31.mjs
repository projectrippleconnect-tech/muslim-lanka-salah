// v31: private Rijal Al-Fajr tracker. Counting rules, data migration from v30, privacy and release checks.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const html = fs.readFileSync('app/snapshots/live-v31.html', 'utf8'), mjs = fs.readFileSync('app/snapshots/live-v31.mjs', 'utf8');
const ts = fs.existsSync('release/index-v31.ts') ? fs.readFileSync('release/index-v31.ts', 'utf8') : fs.readFileSync('release/index.ts', 'utf8');  // after v31 ships, check its own copy

const pick = name => { const m = mjs.match(new RegExp('function ' + name + '\\([\\s\\S]*?\\n(?=function |var |\\S)')); assert.ok(m, name); return m[0]; };
const raw = vm.runInNewContext('var FJ_LENS=[7,30,40,100,365,0];' + ['fjDateOk', 'fjClean', 'fjShift', 'fjStats'].map(pick).join('\n') + ';({fjClean,fjShift,fjStats,fjDateOk})', { Object, Array, Date, Number, JSON, Math, String });
const copy = x => JSON.parse(JSON.stringify(x));
const lib = { clean: d => copy(raw.fjClean(d)), stats: (d, t) => copy(raw.fjStats(raw.fjClean(d), t)), shift: raw.fjShift, ok: raw.fjDateOk };
const days = (...k) => Object.fromEntries(k.map(x => [x, 'c']));

await test('server is byte-identical to v30 apart from the embedded page (no backend change)', async () => {
  const v30 = fs.readFileSync('release/index-v30.ts', 'utf8'), strip = s => s.replace(/const salahHtml=".*";\n/, '');
  assert.equal(strip(ts), strip(v30));
});
await test('v30 data migrates in place: entries, challenge and storage key kept', async () => {
  const v30 = { v: 1, days: { '2026-12-01': 'm', '2026-12-02': 'h' }, ch: { len: 40, start: '2026-12-01' } };
  assert.deepEqual(lib.clean(v30), { v: 2, days: { '2026-12-01': 'm', '2026-12-02': 'h' }, ch: { len: 40, start: '2026-12-01' }, hide: false });
  assert.ok(mjs.includes("localStorage.getItem('ml.fajr.v1')") && mjs.includes("localStorage.setItem('ml.fajr.v1'"));
});
await test('clean: 100, 365 and continuous (0) challenges accepted; others and bad dates refused', async () => {
  for (const len of [7, 30, 40, 100, 365, 0]) assert.equal(lib.clean({ ch: { len, start: '2026-12-01' } }).ch.len, len);
  assert.equal(lib.clean({ ch: { len: 41, start: '2026-12-01' } }).ch, null);
  assert.equal(lib.clean({ ch: { len: 40, start: '2026-02-30' } }).ch, null, 'impossible date');
  assert.deepEqual(lib.clean({ days: { '2026-12-01': 'c', '2026-13-01': 'c', '2026-12-02': 'x', '2026-12-03<b>': 'c' } }).days, { '2026-12-01': 'c' });
  assert.equal(lib.clean({ hide: 'yes' }).hide, false); assert.equal(lib.clean({ hide: true }).hide, true);
  assert.deepEqual(lib.clean('garbage'), { v: 2, days: {}, ch: null, hide: false });
});
await test('one bad date never wipes the rest of the history', async () => {
  const c = lib.clean({ days: { '2026-13-45': 'c', '2026-12-01': 'm', '9999-99-99': 'c' }, ch: { len: 7, start: '2026-00-01' } });
  assert.deepEqual(c.days, { '2026-12-01': 'm' }); assert.equal(c.ch, null);
});
await test('one entry per date: the store is keyed by local date, so a second mark cannot duplicate', async () => {
  assert.ok(/function fjMark\(where\)\{const d=fjRead\(\),t=localDateKey\(\);if\(!d\.days\[t\]\)/.test(mjs));
});
await test('longest streak survives a break; current streak counts back from today or yesterday', async () => {
  const s = lib.stats({ days: days('2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-10', '2026-12-09', '2026-12-10') }, '2026-12-10');
  assert.equal(s.longest, 4); assert.equal(s.streak, 2); assert.equal(s.total, 7);
  assert.equal(lib.stats({ days: days('2026-12-08', '2026-12-09') }, '2026-12-10').streak, 2);
});
await test('streaks across month and year ends', async () => {
  const s = lib.stats({ days: days('2026-12-30', '2026-12-31', '2027-01-01') }, '2027-01-01');
  assert.equal(s.streak, 3); assert.equal(s.longest, 3);
});
await test('challenge: progress, percentage and still-to-go count only days since the start', async () => {
  const s = lib.stats({ days: days('2026-11-25', '2026-12-01', '2026-12-02', '2026-12-05'), ch: { len: 40, start: '2026-12-01' } }, '2026-12-06');
  assert.equal(s.inCh, 3); assert.equal(s.pct, 8); assert.equal(s.left, 37); assert.equal(s.complete, false); assert.equal(s.total, 4);
});
await test('a missed day never erases progress: completion still reached cumulatively', async () => {
  const k = []; for (let i = 0; i < 14; i += 2) k.push(lib.shift('2026-12-01', i));
  const s = lib.stats({ days: days(...k), ch: { len: 7, start: '2026-12-01' } }, '2026-12-14');
  assert.equal(s.inCh, 7); assert.equal(s.complete, true); assert.equal(s.pct, 100); assert.equal(s.left, 0);
});
await test('future start: not started yet, nothing counted, no completion', async () => {
  const s = lib.stats({ days: days('2026-12-06'), ch: { len: 30, start: '2026-12-08' } }, '2026-12-06');
  assert.equal(s.started, false); assert.equal(s.inCh, 0); assert.equal(s.complete, false);
});
await test('continuous tracking has no goal and never completes', async () => {
  const s = lib.stats({ days: days('2026-12-01', '2026-12-02'), ch: { len: 0, start: '2026-12-01' } }, '2026-12-06');
  assert.equal(s.goal, 0); assert.equal(s.complete, false); assert.equal(s.inCh, 2);
});
await test('wrong phone clock: future-dated entries are never counted', async () => {
  const s = lib.stats({ days: days('2026-12-06', '2027-03-01') }, '2026-12-06');
  assert.equal(s.total, 1); assert.equal(s.streak, 1); assert.equal(s.longest, 1);
});
await test('milestones are 1, 7, 15, 30, 40, 100, 365 and challenge lengths 7, 30, 40, 100, 365, continuous', async () => {
  assert.ok(mjs.includes('FJ_LENS=[7,30,40,100,365,0],FJ_MILES=[1,7,15,30,40,100,365]'));
});
await test('privacy: no network, beacon, analytics or console call anywhere in the tracker code', async () => {
  const code = mjs.slice(mjs.indexOf('// ---- v31: Rijal Al-Fajr'), mjs.indexOf("document.querySelectorAll('.nav-button').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));"));
  assert.ok(code.length > 5000); assert.ok(!/fetch\(|sendBeacon|XMLHttpRequest|WebSocket|console\.|navigator\.share|postMessage/.test(code));
});
await test('the v30 card code is fully replaced, not duplicated', async () => {
  assert.ok(!mjs.includes('v30: My Fajr')); assert.equal(mjs.split('function fjPaint(').length, 2); assert.equal(html.split('id="fajrCard"').length, 2);
  for (const id of ['fajrMark', 'fajrUndo', 'fajrAtMasjid', 'fajrElsewhere', 'fajrOpen', 'moreFajr']) assert.equal(html.split('id="' + id + '"').length, 2, id);
  for (const gone of ['fajrMasjid', 'fajrHome', 'fajrRemind']) assert.ok(!html.includes('id="' + gone + '"'), gone);
});
await test('prayer times above the card are unchanged from v30', async () => {
  const a = fs.readFileSync('app/snapshots/live-v30.html', 'utf8'), cut = s => { const t = s.slice(s.indexOf('id="todayTab"'), s.indexOf('id="nearbyTab"')); return t.slice(0, t.indexOf('<div class="fajr-card"')); };
  assert.equal(cut(html), cut(a));
});
await test('every tracker string exists in English, Tamil and Sinhala; Arabic title present', async () => {
  const sets = [...mjs.matchAll(/Object\.assign\(UI\.(en|ta|si),(\{"fjTitle".*?\})\);/g)].map(m => JSON.parse(m[2]));
  assert.equal(sets.length, 3); const k = sets.map(s => Object.keys(s).sort().join()); assert.equal(k[0], k[1]); assert.equal(k[0], k[2]);
  for (const s of sets) for (const v of Object.values(s)) assert.ok(typeof v === 'string' && v.trim());
  assert.ok(html.includes('رجال الفجر'));
});
console.log('TOTAL PASSED ' + n);
