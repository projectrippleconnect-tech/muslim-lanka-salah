// v45: LIVE shows each reader the posts in their language (liveForLang). The release embeds live-v45 with the filter
// in the list and the Today preview; everything from v44 stays.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const ts = fs.readFileSync(fs.existsSync('release/index-v45.ts') && JSON.parse(fs.readFileSync('app/src/build.json', 'utf8')).version > 45 ? 'release/index-v45.ts' : 'release/index.ts', 'utf8'), html = fs.readFileSync('app/snapshots/live-v45.html', 'utf8');
const js = fs.readFileSync('app/snapshots/live-v45.mjs', 'utf8');
let n = 0; const test = (name, f) => { f(); n++; console.log('PASS ' + name); };
test('build.json is version 45 or later and the v44 rollback copy exists', () => {
  assert.ok(JSON.parse(fs.readFileSync('app/src/build.json', 'utf8')).version >= 45);
  assert.ok(fs.existsSync('release/index-v44.ts'));
});
test('release embeds the v45 page', () => assert.ok(ts.includes(JSON.stringify(html).slice(1, 200))));
test('language filter used by the list and the preview', () => {
  assert.ok(js.includes('function liveForLang(list)'));
  assert.equal((js.match(/liveForLang\(lv\.data\|\|\[\]\)/g) || []).length, 2);
});
test('the filter: same-language posts from a multilingual source, everything from a single-language source', () => {
  const src = js.slice(js.indexOf('function liveForLang(list)')); const body = src.slice(0, src.indexOf('\nfunction liveFiltered'));
  const state = { lang: 'en' }; const liveForLang = new Function('state', body + '\nreturn liveForLang;')(state);
  const A = 'ACJU', items = [{ t: { en: 'a' }, src: A }, { t: { ta: 'b' }, src: A }, { t: { si: 'c' }, src: A }, { t: { en: 'd' }, src: 'DMC' }, { t: { ta: 'e' }, src: 'T' }];
  assert.deepEqual(liveForLang(items).map(x => Object.values(x.t)[0]), ['a', 'd', 'e']);
  state.lang = 'ta'; assert.deepEqual(liveForLang(items).map(x => Object.values(x.t)[0]), ['b', 'd', 'e']);
  state.lang = 'si'; assert.deepEqual(liveForLang(items).map(x => Object.values(x.t)[0]), ['c', 'd', 'e']);
});
test('Hijri date computed without Intl calendars: matches islamic-civil for 25 years, Sri Lanka date', () => {
  const src = fs.readFileSync('app/src/js/03-prayer.js', 'utf8');
  const a = src.indexOf('const HIJRI_MONTHS='), b = src.indexOf('function hijriLabel(');
  const { hijriCivil, hijriText } = new Function(src.slice(a, b) + '\nreturn {hijriCivil, hijriText};')();
  const f = new Intl.DateTimeFormat('en', { calendar: 'islamic-civil', timeZone: 'Asia/Colombo', day: 'numeric', month: 'numeric', year: 'numeric' });
  const start = Date.parse('2015-01-01T00:00:00Z');
  for (let i = 0; i < 365 * 25 * 3; i++) {
    const t = start + i * 28800000 + 777, p = Object.fromEntries(f.formatToParts(new Date(t)).map(x => [x.type, x.value])), h = hijriCivil(t);
    assert.deepEqual([h.y, h.m, h.d], [+p.year, +p.month, +p.day], new Date(t).toISOString());
  }
  const today = hijriCivil(Date.parse('2026-12-11T06:00:00Z'));
  assert.equal(hijriText(today, 'en'), 'Rajab 1, 1448 AH');
  assert.equal(hijriText(today, 'ta'), '1 ரஜப், 1448 AH');
  assert.equal(hijriText(today, 'si'), 'AH 1448 Rajab 1');
  assert.ok(!/islamic/.test(src.slice(b, src.indexOf('\n', b))), 'hijriLabel no longer asks Intl for the Islamic calendar');
});
test('service worker: no 6 s cut-off, keeps downloading in the background, saved copy after 10 s', () => {
  assert.ok(!ts.includes('result=await fetch(req,{signal:AbortSignal.timeout(6000)})'));
  assert.ok(ts.includes("event.waitUntil(network.catch(()=>null))") && ts.includes('setTimeout(()=>res(null),10000)'));
});
console.log(`v45: ${n} tests passed, TOTAL PASSED ${n}`);
