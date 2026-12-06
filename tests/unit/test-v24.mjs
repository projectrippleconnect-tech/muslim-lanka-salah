// v24: official ACJU times apply automatically once a zone is chosen; user times still win;
// no published reference still fails closed.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = (name, fn) => { fn(); n++; console.log('PASS ' + name); };
const src = fs.readFileSync('app/snapshots/live-v24.mjs', 'utf8').split("\n$('settingsButton').onclick=")[0];
const ctx = vm.createContext({ localStorage: { getItem: () => null, setItem() {} }, Intl, Date, Math, console, window: {} });
vm.runInContext(src + '\nthis.t={state,activeEntry,userEntry,displayEntry,refEntry,reminderEvents,validChronology,DEFAULT_REMINDERS};', ctx);
const t = ctx.t; const day = '2027-01-15', ramadan = '2027-02-20', noRef = '2028-06-01';

test('no zone chosen: no automatic times (user must pick a zone first)', () => {
  t.state.zoneConfirmed = false; t.state.zone = 1; t.state.tables = {};
  assert.equal(t.activeEntry(day), null);
});
test('zone chosen: official ACJU times are active automatically and drive reminders', () => {
  t.state.zoneConfirmed = true; t.state.zone = 1; t.state.tables = {};
  const e = t.activeEntry(day), r = t.refEntry(day);
  assert.ok(e && r); assert.equal(e.verifiedBy, 'acju-reference'); assert.deepEqual({ ...e.times }, { ...r.times });
  assert.ok(e.sourceUrl.startsWith('https://www.acju.lk/'));
  assert.ok(t.reminderEvents(day, e.times, t.DEFAULT_REMINDERS).length >= 5);
  assert.equal(t.displayEntry(day).source, 'reference');           // labelled as ACJU, not "you confirmed"
});
test('every zone has automatic times for every 2027 date', () => {
  t.state.zoneConfirmed = true; t.state.tables = {};
  for (let z = 1; z <= 13; z++) { t.state.zone = z; for (const d of ['2027-01-01', '2027-06-30', '2027-12-31']) assert.ok(t.activeEntry(d), z + ' ' + d); }
});
test('Ramadan dates use the ACJU Ramadan timetable automatically', () => {
  t.state.zoneConfirmed = true; t.state.zone = 1; t.state.tables = {};
  const e = t.activeEntry(ramadan); assert.ok(e && e.ramadan === true);
});
test("a user's own adjusted times take precedence over ACJU", () => {
  t.state.zoneConfirmed = true; t.state.zone = 1;
  const r = t.refEntry(day), mine = { ...r.times, asr: r.times.asr.replace(/\d$/, d => String((+d + 1) % 10)) };
  if (!t.validChronology(mine)) return;
  t.state.tables = { [day + ':zone1']: { times: mine, confirmed: true, verifiedBy: 'user', sourceUrl: r.url } };
  assert.equal(t.activeEntry(day).verifiedBy, 'user'); assert.equal(t.activeEntry(day).times.asr, mine.asr);
  assert.equal(t.displayEntry(day).source, 'confirmed');
});
test('a stale month confirmation no longer blocks reminders: falls back to current ACJU times', () => {
  t.state.zoneConfirmed = true; t.state.zone = 1;
  const r = t.refEntry(day), old = { ...r.times, fajr: '04:00' };
  t.state.tables = { [day + ':zone1']: { times: old, confirmed: true, verifiedBy: 'user-month-review', sourceUrl: r.url } };
  assert.equal(t.userEntry(day), null); assert.equal(t.activeEntry(day).verifiedBy, 'acju-reference');
  assert.equal(t.activeEntry(day).times.fajr, r.times.fajr);
});
test('dates with no published ACJU reference still fail closed', () => {
  t.state.zoneConfirmed = true; t.state.zone = 1; t.state.tables = {};
  assert.equal(t.refEntry(noRef), null); assert.equal(t.activeEntry(noRef), null);
});
console.log('TOTAL PASSED ' + n);
