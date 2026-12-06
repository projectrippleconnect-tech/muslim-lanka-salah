// v34 Rijal Al-Fajr 2.0: static checks plus the tracker's rules run in isolation (storage, states, journeys,
// statistics, backup validation, reminders). Browser behaviour is covered by test-browser-v34.py.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = (name, fn) => { fn(); n++; console.log('PASS ' + name); };
const html = fs.readFileSync('app/snapshots/live-v34.html', 'utf8'), mjs = fs.readFileSync('app/snapshots/live-v34.mjs', 'utf8'), ts = fs.readFileSync(fs.existsSync('release/index-v34.ts') ? 'release/index-v34.ts' : 'release/index.ts', 'utf8');
const strip = s => s.replace(/const salahHtml=".*";\n/, '');
const STR = JSON.parse(fs.readFileSync('tools/build/v34-input/strings.json', 'utf8'));

test('server byte-identical to v33 apart from the page', () => assert.equal(strip(ts), strip(fs.readFileSync('release/index-v33.ts', 'utf8'))));
test('page embedded in release/index.ts equals live-v34.html', () => assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]), html));
test('tracker code and stylesheet come from v34/', () => {
  assert.ok(mjs.includes(fs.readFileSync('tools/build/v34-input/fajr.js', 'utf8').trim()));
  assert.ok(html.includes(fs.readFileSync('tools/build/v34-input/fajr.css', 'utf8').replace(/\n/g, '')));
  assert.ok(!mjs.includes('function fjChallengePicker') && !html.includes('id="fajrUndo"'));
});
test('nothing outside the tracker changed (prayer times, reminders, Discover, Supabase calls)', () => {
  const v33 = fs.readFileSync('app/snapshots/live-v33.mjs', 'utf8');
  for (const f of ['function reminderEvents', 'function scheduleForegroundNew', 'function refEntry', 'function activeEntry', 'function hacDirUrl', 'function prayerModel'])
    assert.equal(mjs.match(new RegExp(f.replace(/[()]/g, '\\$&') + '[^\\n]*'))[0], v33.match(new RegExp(f.replace(/[()]/g, '\\$&') + '[^\\n]*'))[0], f);
  const calls = s => (s.match(/fetch\([^)]{0,80}/g) || []).sort().join('\n');
  assert.equal(calls(mjs), calls(v33), 'no new network calls');
});
test('tracker code never touches the network or other storage', () => {
  const js = fs.readFileSync('tools/build/v34-input/fajr.js', 'utf8');
  for (const bad of ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'supabase', '?api=', 'sessionStorage', 'indexedDB', 'gtag', 'analytics'])
    assert.ok(!js.includes(bad), bad);
  assert.deepEqual([...new Set(js.match(/localStorage\.\w+\((\w+)/g))].sort(), ['localStorage.getItem(FJ_KEY', 'localStorage.getItem(FJ_XKEY', 'localStorage.removeItem(FJ_KEY', 'localStorage.removeItem(FJ_XKEY', 'localStorage.setItem(FJ_KEY', 'localStorage.setItem(FJ_XKEY'].sort());
});
test('every string in English, Tamil and Sinhala with the same placeholders', () => {
  for (const l of ['ta', 'si']) {
    assert.deepEqual(Object.keys(STR[l]).sort(), Object.keys(STR.en).sort(), l);
    for (const k of Object.keys(STR.en)) assert.deepEqual((STR[l][k].match(/\{\w+\}/g) || []).sort(), (STR.en[k].match(/\{\w+\}/g) || []).sort(), l + ' ' + k);
  }
  const js = fs.readFileSync('tools/build/v34-input/fajr.js', 'utf8'), old = new Set([...html.matchAll(/"?(fj\w+)"?:/g)].map(m => m[1]));
  const used = new Set([...js.matchAll(/\b(?:u|fjFmt)\('(fj\w+)'/g)].map(m => m[1]));
  for (const k of used) if (k !== 'fjJ') assert.ok(k in STR.en || old.has(k), 'missing ' + k);
  for (const k of [7, 15, 30, 40, 100, 365, 0]) assert.ok(STR.en['fjJ' + k] && STR.ta['fjJ' + k] && STR.si['fjJ' + k]);
});
test('taglines and journey names as briefed', () => {
  assert.equal(STR.en.fjTagline, 'Every dawn. A new beginning.'); assert.equal(STR.en.fjFoot, 'Private. Personal. Purposeful.');
  assert.deepEqual([7, 15, 30, 40, 100, 365, 0].map(k => STR.en['fjJ' + k]), ['First Step', 'Building Consistency', 'Building a Habit', 'Commitment Journey', 'Dedication Journey', 'Year of Fajr', 'Lifetime Journey']);
  assert.equal(STR.en.fjJC, 'Personal Goal');
});
test('no verses, hadith or promised rewards in the tracker text', () => {
  const all = JSON.stringify(STR).toLowerCase();
  for (const w of ['reward', 'quran', 'surah', 'hadith', 'prophet', 'ﷺ', 'paradise', 'jannah', 'sin', 'punish', 'guarantee'])
    if (w === 'guarantee') assert.ok(/not a guarantee/.test(all)); else if (w === 'sin') assert.ok(!/\bsin\b/.test(all)); else assert.ok(!all.includes(w), w);
});
test('Android bridge schedules the extra Fajr reminders with their own wording', () => {
  const b = fs.readFileSync('mobile/scripts/build-www.mjs', 'utf8');
  assert.ok((/live-v(3[4-9]|[4-9]\d)\.html/.test(b) || b.includes('live-v${version}.html')) && b.includes("fjNativeEvents(d)") && b.includes('title:ev.title||') && b.includes('body:ev.body||'));
});

const same = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a === undefined ? null : a)), JSON.parse(JSON.stringify(b === undefined ? null : b)), m);
// ---- the rules, run in a sandbox with a fake phone
const pick = re => { const m = mjs.match(re); assert.ok(m, String(re)); return m[0]; };
const helpers = [/function localDateKey\(d = new Date\(\)\)\{[\s\S]*?\n\}/, /function atLocalDate\(dateKey,hm\)\{[\s\S]*?\n\}/, /function nextDateKey\(dateKey\)\{[^\n]*/].map(pick).join('\n');
const block = mjs.slice(mjs.indexOf("var FJ_KEY="), mjs.indexOf('function fjRenderTab'));
function phone(nowISO, opts = {}) {
  const store = new Map(Object.entries(opts.store || {})), toasts = [];
  const ctx = {
    Date: class extends Date { constructor(...a) { a.length ? super(...a) : super(nowISO); } static now() { return Date.parse(nowISO); } },
    Intl, Math, JSON, Number, String, Object, Array, Set, Map, RegExp, Boolean, Promise, encodeURIComponent,
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    toast: m => toasts.push(m), u: k => STR.en[k] || k, state: { lang: 'en', zoneConfirmed: opts.zone !== false, preferences: { fajr: { before: true, onTime: true, minutesBefore: 30 } }, display: {} },
    mlRemote: { fajr: { enabled: true } }, displayClock: t => t.toISOString().slice(11, 16), userEntry: () => null,
    dateRE: /^\d{4}-\d{2}-\d{2}$/, validTime: t => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t), COLOMBO_OFFSET_MINUTES: 330,
    $: () => null, document: { querySelector: () => null }, window: {}, fjPaint() {}, confirm: () => true,
  };
  vm.createContext(ctx);
  vm.runInContext(helpers + '\nfunction activeEntry(k){if(!state.zoneConfirmed)return null;return {times:{fajr:"04:48",sunrise:"06:10",dhuhr:"12:04",asr:"15:25",maghrib:"17:56",isha:"19:09"}}}\n' + block.replace('function fjPaint(){', 'function fjPaintReal(){') + ';this.fj={fjRead,fjWrite,fjPhase,fjCanRecord,fjStats,fjJourney,fjRecord,fjUnrecord,fjParseBackup,fjReminderEvents,fjArchive,fjMark,fjBackupData}', ctx);
  return { ...ctx.fj, store, toasts, ctx };
}
const at = (date, hm) => new Date(Date.parse(date + 'T' + hm + ':00+05:30')).toISOString();

test('states A–E and Z follow ACJU Fajr, sunrise and Isha in Colombo time', () => {
  const s = (iso, o) => { const p = phone(iso, o); return p.fjPhase(p.fjRead()).s; };
  assert.equal(s(at('2026-12-07', '02:00')), 'B'); assert.equal(s(at('2026-12-07', '04:47')), 'B');
  assert.equal(s(at('2026-12-07', '04:48')), 'C'); assert.equal(s(at('2026-12-07', '06:09')), 'C');
  assert.equal(s(at('2026-12-07', '06:10')), 'E'); assert.equal(s(at('2026-12-07', '19:08')), 'E');
  assert.equal(s(at('2026-12-07', '19:09')), 'A'); assert.equal(s(at('2026-12-07', '23:59')), 'A');
  assert.equal(s(at('2026-12-07', '10:00'), { zone: false }), 'Z');
  const p = phone(at('2026-12-07', '05:00')); p.fjRecord('2026-12-07'); assert.equal(p.fjPhase(p.fjRead()).s, 'D');
});
test('no premature or future records', () => {
  const p = phone(at('2026-12-07', '04:30'));
  assert.equal(p.fjCanRecord('2026-12-07'), false, 'before Fajr'); assert.equal(p.fjRecord('2026-12-07'), false);
  assert.equal(p.fjCanRecord('2026-12-08'), false, 'future'); assert.equal(p.fjCanRecord('2026-12-06'), true, 'yesterday');
  assert.equal(p.fjCanRecord('2024-12-06'), false, 'over two years back'); assert.equal(p.fjCanRecord('2026-02-30'), false);
  assert.equal(phone(at('2026-12-07', '04:48')).fjCanRecord('2026-12-07'), true);
  assert.equal(phone(at('2026-12-07', '03:59'), { zone: false }).fjCanRecord('2026-12-07'), false, 'no zone: never before 04:00');
  assert.equal(phone(at('2026-12-07', '05:30'), { zone: false }).fjCanRecord('2026-12-07'), true);
});
test('recording during Fajr notes "before sunrise"; after sunrise leaves it to the user', () => {
  const p = phone(at('2026-12-07', '05:00')); p.fjMark('c'); assert.equal(p.fjRead().t['2026-12-07'], 'b');
  const q = phone(at('2026-12-07', '07:00')); q.fjMark('c'); assert.equal(q.fjRead().t['2026-12-07'], undefined); assert.equal(q.fjRead().days['2026-12-07'], 'c');
});
test('v2 data from v31–v33 is read as is, and old releases can still read what v34 writes', () => {
  const old = { v: 2, days: { '2026-12-05': 'm', '2026-12-06': 'c' }, ch: { len: 40, start: '2026-12-01' }, hide: false };
  const p = phone(at('2026-12-07', '08:00'), { store: { 'ml.fajr.v1': JSON.stringify(old) } }); const d = p.fjRead();
  same(d.days, old.days); same(d.ch, { len: 40, start: '2026-12-01', pz: [], paused: null });
  d.t['2026-12-06'] = 'a'; d.ch.len = 15; p.fjWrite(d);
  const v1 = JSON.parse(p.store.get('ml.fajr.v1'));
  same(Object.keys(v1).sort(), ['ch', 'days', 'hide', 'v']); assert.equal(v1.v, 2); assert.equal(v1.ch, null, '15-day journey is not shown to old releases');
  same(p.fjRead().ch.len, 15, 'but v34 keeps it'); assert.equal(p.fjRead().t['2026-12-06'], 'a');
});
test('a journey started on an older release after a rollback is adopted', () => {
  const p = phone(at('2026-12-07', '08:00')); const d = p.fjRead(); d.ch = { len: 100, start: '2026-12-01', pz: [], paused: null }; p.fjWrite(d);
  p.store.set('ml.fajr.v1', JSON.stringify({ v: 2, days: {}, ch: { len: 7, start: '2026-12-07' }, hide: false }));
  assert.equal(p.fjRead().ch.len, 7);
  p.store.set('ml.fajr.v1', JSON.stringify({ v: 2, days: {}, ch: null, hide: false })); assert.equal(p.fjRead().ch, null, 'ended on the old release');
});
test('corrupt storage never throws and never invents records', () => {
  const p = phone(at('2026-12-07', '08:00'), { store: { 'ml.fajr.v1': '{"days":{"2026-02-30":"c","x":"c","2026-12-01":"zz","2026-12-02":"m"},"ch":{"len":"40","start":"nope"}}', 'ml.fajr.x1': '[1,2' } });
  const d = p.fjRead(); same(d.days, { '2026-12-02': 'm' }); assert.equal(d.ch, null);
  const q = phone(at('2026-12-07', '08:00'), { store: { 'ml.fajr.x1': JSON.stringify({ t: { '2026-12-01': 'b' }, ch: { len: 5000, start: '2026-12-01' }, hist: [{ len: 'x' }], rem: { prepAt: '25:00', prep: 'yes' } }) } });
  const e = q.fjRead(); same(e.t, {}, 'timing without a record is dropped'); same(e.hist, []); assert.equal(e.rem.prepAt, '21:30'); assert.equal(e.rem.prep, false);
});
test('journey maths: duration, elapsed days, records, remaining, end date, percentage', () => {
  const p = phone(at('2026-12-07', '08:00')), days = { '2026-12-01': 'c', '2026-12-02': 'c', '2026-12-04': 'm', '2026-11-30': 'c' };
  const j = p.fjJourney({ len: 40, start: '2026-12-01', pz: [], paused: null }, days, '2026-12-07');
  same([j.len, j.elapsed, j.records, j.remaining, j.end, j.pct, j.upcoming, j.finished], [40, 7, 3, 33, '2027-01-09', 8, false, false]);
  const f = p.fjJourney({ len: 7, start: '2026-11-25', pz: [], paused: null }, days, '2026-12-07');
  same([f.finished, f.end, f.records, f.remaining], [true, '2026-12-01', 2, 0]);
  const life = p.fjJourney({ len: 0, start: '2026-12-01', pz: [], paused: null }, days, '2026-12-07');
  same([life.end, life.elapsed, life.records, life.pct, life.remaining], [null, 7, 3, 43, null]);
});
test('a future journey is "starts …", never "started"', () => {
  const p = phone(at('2026-12-07', '08:00')); const j = p.fjJourney({ len: 30, start: '2026-12-09', pz: [], paused: null }, { '2026-12-07': 'c' }, '2026-12-07');
  same([j.upcoming, j.untilStart, j.elapsed, j.records, j.end], [true, 2, 0, 0, '2027-01-07']);
  const d = p.fjRead(); d.ch = { len: 30, start: '2026-12-09', pz: [], paused: null }; p.fjArchive(d, '2026-12-07'); same(d.hist, [], 'cancelling an upcoming journey leaves no history');
});
test('pausing moves the end date and paused days do not count', () => {
  const p = phone(at('2026-12-07', '08:00'));
  const j = p.fjJourney({ len: 7, start: '2026-12-01', pz: [['2026-12-03', '2026-12-05']], paused: null }, { '2026-12-03': 'c', '2026-12-05': 'c' }, '2026-12-07');
  same([j.end, j.pausedDays, j.elapsed, j.records], ['2026-12-09', 2, 5, 1]);
  const open = p.fjJourney({ len: 7, start: '2026-12-01', pz: [], paused: '2026-12-06' }, {}, '2026-12-07');
  same([open.paused, open.pausedDays, open.elapsed, open.end], [true, 2, 5, '2026-12-09']);
});
test('ending keeps a history entry with what was recorded', () => {
  const p = phone(at('2026-12-07', '08:00')); const d = p.fjRead(); d.days = { '2026-12-05': 'c', '2026-12-06': 'c' }; d.ch = { len: 40, start: '2026-12-01', pz: [], paused: null };
  p.fjArchive(d, '2026-12-07', false); same(d.hist, [{ len: 40, start: '2026-12-01', end: '2026-12-07', rec: 2, done: false }]); assert.equal(d.ch, null);
});
test('consistency excludes future days and days before tracking began; streaks and totals', () => {
  const p = phone(at('2026-12-10', '08:00')); const d = p.fjRead(); d.days = { '2026-12-07': 'c', '2026-12-08': 'm', '2026-12-10': 'c', '2026-12-11': 'c' }; d.t = { '2026-12-07': 'b', '2026-12-08': 'a' };
  const s = p.fjStats(d, '2026-12-10');
  assert.equal(s.total, 3, 'a future-dated entry never counts'); assert.equal(s.streak, 1); assert.equal(s.longest, 2); assert.equal(s.since, '2026-12-07');
  same(s.week, { n: 3, of: 4, pct: 75 }, 'Mon 7 – Thu 10'); same(s.month, { n: 3, of: 4, pct: 75 }); same(s.year, { n: 3, of: 4, pct: 75 });
  same([s.before, s.timed, s.masjid], [1, 2, 1]);
  const e = p.fjStats({ days: {}, t: {}, ch: null }, '2026-12-10'); assert.equal(e.week.pct, null); assert.equal(e.since, null);
  const y = p.fjStats({ days: { '2026-12-09': 'c' }, t: {}, ch: null }, '2026-12-10'); assert.equal(y.streak, 1, 'streak alive until today ends');
});
test('backup: round trip, and anything else is refused', () => {
  const p = phone(at('2026-12-07', '08:00')); const d = p.fjRead(); d.days = { '2026-12-01': 'm' }; d.t = { '2026-12-01': 'b' }; d.ch = { len: 30, start: '2026-12-01', pz: [], paused: null }; p.fjWrite(d);
  const back = JSON.parse(JSON.stringify(p.fjBackupData())); assert.equal(back.app, 'muslim-lanka-rijal-al-fajr');
  const parsed = p.fjParseBackup(back); same(parsed.days, d.days); same(parsed.t, d.t); assert.equal(parsed.ch.len, 30);
  for (const bad of [null, [], {}, { app: 'other', format: 1, days: {} }, { ...back, format: 2 }, { ...back, days: [] }, { ...back, days: { 'x': 'c' } }])
    assert.equal(p.fjParseBackup(bad), null, JSON.stringify(bad).slice(0, 60));
  same(p.fjParseBackup({ ...back, days: { '2026-12-01': 'c', '2027-05-01': 'c' } }).days, { '2026-12-01': 'c' }, 'future days dropped');
  const many = {}; for (let i = 0; i < 5001; i++) many['x' + i] = 'c'; assert.equal(p.fjParseBackup({ ...back, days: many }), null);
});
test('reminders: night-before and bedtime name the next Fajr; follow-up only while today is unrecorded; discreet wording', () => {
  const p = phone(at('2026-12-07', '08:00')); const d = p.fjRead(); d.rem = { prep: true, prepAt: '21:30', bed: true, bedAt: '22:30', follow: true }; p.fjWrite(d);
  let ev = p.fjReminderEvents('2026-12-07'); same(ev.map(e => e.kind), ['fj-prep', 'fj-bed', 'fj-follow']);
  assert.equal(ev[0].time.toISOString(), at('2026-12-07', '21:30')); assert.equal(ev[2].time.toISOString(), at('2026-12-07', '05:55'));
  for (const e of ev) { assert.equal(e.title, 'Muslim Lanka'); assert.ok(!/fajr tracker|missed|rijal/i.test(e.body)); }
  assert.ok(ev[0].body.includes('Fajr'));
  const r = p.fjRead(); r.days['2026-12-07'] = 'c'; p.fjWrite(r); ev = p.fjReminderEvents('2026-12-07'); assert.ok(!ev.some(e => e.kind === 'fj-follow'));
  const q = phone(at('2026-12-07', '08:00'), { zone: false }); const x = q.fjRead(); x.rem.prep = true; q.fjWrite(x); same(q.fjReminderEvents('2026-12-07'), [], 'no zone, no reminders');
});
console.log('TOTAL PASSED ' + n);
