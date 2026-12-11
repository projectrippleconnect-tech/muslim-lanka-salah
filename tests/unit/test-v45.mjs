// v45: LIVE shows each reader the posts in their language (liveForLang). The release embeds live-v45 with the filter
// in the list and the Today preview; everything from v44 stays.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const ts = fs.readFileSync('release/index.ts', 'utf8'), html = fs.readFileSync('app/snapshots/live-v45.html', 'utf8');
const js = fs.readFileSync('app/snapshots/live-v45.mjs', 'utf8');
let n = 0; const test = (name, f) => { f(); n++; console.log('PASS ' + name); };
test('build.json is version 45 and the v44 rollback copy exists', () => {
  assert.equal(JSON.parse(fs.readFileSync('app/src/build.json', 'utf8')).version, 45);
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
console.log(`v45: ${n} tests passed, TOTAL PASSED ${n}`);
