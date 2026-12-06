// v30: Hijri date computed by the app, magnetic declination, and the release wiring (no network).
import fs from 'node:fs';
import assert from 'node:assert/strict';
let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const html = fs.readFileSync('live-v30.html', 'utf8');
const grab = (start, end) => html.slice(html.indexOf(start), html.indexOf(end));
const src = grab('const HIJRI_MONTHS=', 'function hijriLabel(') + grab('function magneticDeclination(', 'function orientationReading(');
const { hijriDate, magneticDeclination, HIJRI_MONTHS } = new Function(src + ';return {hijriDate,magneticDeclination,HIJRI_MONTHS}')();
const at = s => new Date(s);

await test('6 Dec 2026 is 25 Jumada al-Akhirah 1448 (matches the date the phone showed)', () => {
  assert.deepEqual(hijriDate(at('2026-12-06T10:00:00Z')), { year: 1448, month: 6, day: 25 });
});
await test('known civil-calendar dates', () => {
  assert.deepEqual(hijriDate(at('2026-02-18T06:00:00Z')).month, 9);            // Ramadan 1447 begins mid-Feb 2026
  assert.deepEqual(hijriDate(at('2026-02-18T06:00:00Z')).year, 1447);
  assert.deepEqual(hijriDate(at('2025-06-27T06:00:00Z')), { year: 1447, month: 1, day: 1 }); // 1 Muharram 1447 = 27 Jun 2025 (civil calendar)
});
await test('matches the ICU islamic-civil calendar on every day 2020-2035', () => {
  const f = new Intl.DateTimeFormat('en-u-ca-islamic-civil', { timeZone: 'Asia/Colombo', day: 'numeric', month: 'numeric', year: 'numeric' });
  for (let t = Date.UTC(2020, 0, 1, 6); t < Date.UTC(2036, 0, 1); t += 86400000) {
    const p = Object.fromEntries(f.formatToParts(new Date(t)).map(x => [x.type, x.value])), x = hijriDate(new Date(t));
    assert.deepEqual([x.year, x.month, x.day], [parseInt(p.year), +p.month, +p.day], new Date(t).toISOString());
  }
});
await test('the day turns at midnight in Sri Lanka, not UTC', () => {
  const before = hijriDate(at('2026-12-06T18:20:00Z')), after = hijriDate(at('2026-12-06T18:40:00Z')); // 23:50 and 00:10 Colombo
  assert.equal(after.day - before.day, 1);
});
await test('every day of 2020-2035 gives a valid date, never a gap or a jump', () => {
  let prev = null;
  for (let t = Date.UTC(2020, 0, 1, 6); t < Date.UTC(2036, 0, 1); t += 86400000) {
    const x = hijriDate(new Date(t));
    assert.ok(x.month >= 1 && x.month <= 12 && x.day >= 1 && x.day <= 30, JSON.stringify(x));
    if (prev) assert.ok(x.day === prev.day + 1 || (x.day === 1 && (prev.day === 29 || prev.day === 30)), JSON.stringify([prev, x]));
    prev = x;
  }
});
await test('month names exist in EN, TA and SI and no Gregorian name or "BC" can appear', () => {
  for (const l of ['en', 'ta', 'si']) assert.equal(HIJRI_MONTHS[l].length, 12);
  assert.ok(!/calendar:'islamic/.test(html) && !html.includes("calendar:'islamic-civil'"));
});
await test('declination: Colombo about -1.9, Jaffna about -1.5, clamped off the island', () => {
  assert.ok(Math.abs(magneticDeclination(6.93) + 1.91) < 0.05);
  assert.ok(Math.abs(magneticDeclination(9.66) + 1.53) < 0.1);
  assert.equal(magneticDeclination(40), magneticDeclination(10.1));
  assert.ok(Number.isFinite(magneticDeclination(undefined)));
});
await test('compass starts without a tap and only magnetic headings are corrected once', () => {
  assert.ok(html.includes('function armSensorGesture()') && html.includes('requestPermission(true)'));
  assert.equal((html.match(/magneticDeclination\(live\.pos/g) || []).length, 1);
  assert.ok(html.includes('Math.abs(angle)<=(wasAligned?6:3)'));
  assert.ok(!html.includes('tapCompass:"Enable compass"'));
});
await test('release/index.ts holds v30 and the rollback copy is the exact v29 release', () => {
  const ts = fs.readFileSync('release/index.ts', 'utf8');
  const get = s => JSON.parse(s.match(/const salahHtml=(".*");\n/)[1]);
  assert.equal(get(ts), html);
  assert.equal(get(fs.readFileSync('release/index-v29.ts', 'utf8')), fs.readFileSync('live-v29.html', 'utf8'));
  const strip = s => s.replace(/const salahHtml=".*";\n/, '');
  assert.equal(strip(ts), strip(fs.readFileSync('release/index-v29.ts', 'utf8')));
});
console.log(n + ' passed');
