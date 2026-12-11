// v35: compact Nearby tab — small feature tiles, no "Update map directory", one short status line, chosen radius.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const html = fs.readFileSync('app/snapshots/live-v35.html', 'utf8'), mjs = fs.readFileSync('app/snapshots/live-v35.mjs', 'utf8'), ts = fs.readFileSync(fs.existsSync('release/index-v35.ts') ? 'release/index-v35.ts' : 'release/index.ts', 'utf8');
const T = Object.fromEntries(['en', 'ta', 'si'].map(l => [l, JSON.parse(mjs.match(new RegExp('Object\\.assign\\(UI\\.' + l + ',(\\{"mosqueWithin".*?"\\})\\);'))[1])]));
const strip = s => s.replace(/const salahHtml=".*";\n/, '');

await test('server byte-identical to v34 apart from the page', () => assert.equal(strip(ts), strip(fs.readFileSync('release/index-v34.ts', 'utf8'))));
await test('page embedded in release/index.ts equals live-v35.html', () => assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]), html));
await test('no "Update map directory" button; radius row present', () => {
  assert.ok(!html.includes('id="mosqueRefresh"') && !mjs.includes("$('mosqueRefresh').onclick") && html.includes('id="mosqueRadius"'));
});
await test('Rijal Al-Fajr, prayer times and Discover untouched', () => {
  const v34 = fs.readFileSync('app/snapshots/live-v34.mjs', 'utf8');
  for (const f of ['function fjRenderTab', 'function reminderEvents', 'function refEntry', 'function hacDirUrl', 'function loadMosques'])
    assert.equal(mjs.match(new RegExp(f + '[^\\n]*'))[0], v34.match(new RegExp(f + '[^\\n]*'))[0], f);
});
await test('new strings in English, Tamil and Sinhala with the same placeholders', () => {
  const ph = s => (s.match(/\{\w\}/g) || []).sort().join();
  for (const k of ['mosqueWithin', 'mosqueFound', 'mosqueFoundMany', 'mosqueNoneR', 'mosqueNoLoc', 'mosqueNoMatch', 'mosqueNotOfficial', 'mosqueSearch'])
    for (const l of ['ta', 'si']) { assert.ok(T.en[k] && T[l][k], l + ' ' + k); assert.equal(ph(T[l][k]), ph(T.en[k]), l + ' ' + k); }
});

// ---- the list logic in a sandbox (same harness idea as test-nearby-v22.cjs)
const src = mjs.split("\n$('settingsButton').onclick=")[0];
function el() { return { children: [], dataset: {}, textContent: '', value: '', hidden: false, append(...x) { this.children.push(...x) }, replaceChildren(...x) { this.children = [...x] }, setAttribute() {} } }
const els = Object.fromEntries(['mosqueResults', 'mosqueStatus', 'mosqueSourceNote', 'mosqueSearchInput', 'mosqueRadius', 'mosqueCredit', 'mosqueMap', 'mosqueMapToggle'].map(k => [k, el()]));
const store = new Map(), requests = [];
const ctx = vm.createContext({ document: { getElementById: k => els[k], createElement: el }, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)) },
  Intl, Date, Math, console, AbortSignal, fetch: url => { requests.push(url); return Promise.resolve({ ok: false }); } });
vm.runInContext(src + '\nObject.assign(UI.en,' + JSON.stringify(T.en) + ');\nthis.a={state,live,MOSQUE_SNAPSHOT,renderNearby,closestMosques,mosqueRadius,mosqueMatches};', ctx);
const x = ctx.a, s = x.MOSQUE_SNAPSHOT, colombo = { lat: 6.9271, lon: 79.8612, accuracy: 10, at: Date.now() };
const render = () => { els.mosqueResults.dataset = {}; els.mosqueRadius.dataset = {}; x.renderNearby(); };

await test('radius defaults to 10 km and only accepts 5/10/25/50', () => {
  assert.equal(x.mosqueRadius(), 10);
  for (const [v, want] of [['5', 5], ['25', 25], ['50', 50], ['7', 10], ['abc', 10], ['1000', 10]]) { store.set('ml.mosqueRadius', v); assert.equal(x.mosqueRadius(), want, v); }
  store.delete('ml.mosqueRadius');
});
await test('closest mosques respect the chosen radius, nearest first, at most 25', () => {
  for (const r of [5, 10, 25, 50]) {
    store.set('ml.mosqueRadius', String(r)); const ms = x.closestMosques(s.items, colombo);
    assert.ok(ms.length > 0 && ms.length <= 25 && ms.every((m, i) => m.d <= r && (!i || m.d >= ms[i - 1].d)), String(r));
  }
  store.delete('ml.mosqueRadius'); assert.equal(x.closestMosques(s.items, null).length, 0);
});
await test('status: one short line, no directory count, date or disclaimer', () => {
  x.live.pos = null; render();
  assert.equal(els.mosqueStatus.textContent, 'Turn on location to see mosques near you, or search by name.');
  assert.ok(els.mosqueRadius.hidden, 'no radius row without location');
  assert.ok(els.mosqueResults.children.length > 0, 'browse still works without location');
  for (const bad of ['535', '2026-12', 'island-wide', 'official', 'Update']) assert.ok(!els.mosqueStatus.textContent.includes(bad), bad);
});
await test('with location: "{n} mosques within {r} km" and radius buttons that save the choice', () => {
  x.live.pos = colombo; x.live.pause = false; store.delete('ml.mosqueRadius'); render();
  assert.match(els.mosqueStatus.textContent, /^(\d+ mosques|Nearest 25 mosques|Nearest 25 of \d+ mosques) within 10 km$/);
  assert.equal(els.mosqueRadius.hidden, false);
  const btns = els.mosqueRadius.children.filter(c => c.dataset && c.dataset.km);
  assert.deepEqual(btns.map(b => b.dataset.km), ['5', '10', '25', '50']);
  btns.find(b => b.dataset.km === '50').onclick();
  assert.equal(store.get('ml.mosqueRadius'), '50'); assert.match(els.mosqueStatus.textContent, /within 50 km$/);
});
await test('search: names only, short "not found" message, radius hidden', () => {
  els.mosqueSearchInput.value = 'impossible search'; render();
  assert.equal(els.mosqueStatus.textContent, 'No mosque found with that name.'); assert.ok(els.mosqueRadius.hidden);
  els.mosqueSearchInput.value = s.items[0].name; render(); assert.equal(els.mosqueStatus.textContent, ''); assert.ok(els.mosqueStatus.hidden);
  els.mosqueSearchInput.value = '';
});
await test('the "mapped places, not the official register" note sits in the small credit line; no network used', () => {
  render(); assert.ok(els.mosqueCredit.textContent.includes('not the official register')); assert.equal(requests.length, 0);
});
console.log('TOTAL PASSED ' + n);
