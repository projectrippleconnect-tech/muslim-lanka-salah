// v36: Nearby radius is a slider (1-50 km) instead of 5/10/25/50 buttons. Static checks plus the list logic.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const html = fs.readFileSync('app/snapshots/live-v36.html', 'utf8'), mjs = fs.readFileSync('app/snapshots/live-v36.mjs', 'utf8'), ts = fs.readFileSync(fs.existsSync('release/index-v36.ts') ? 'release/index-v36.ts' : 'release/index.ts', 'utf8');
const strip = s => s.replace(/const salahHtml=".*";\n/, '');
const T = Object.fromEntries(['en', 'ta', 'si'].map(l => [l, JSON.parse(mjs.match(new RegExp('Object\\.assign\\(UI\\.' + l + ',(\\{"mosqueWithinR".*?"\\})\\);'))[1])]));

await test('server byte-identical to v35 apart from the page', () => assert.equal(strip(ts), strip(fs.readFileSync('release/index-v35.ts', 'utf8'))));
await test('page embedded in release/index.ts equals live-v36.html', () => assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]), html));
await test('only the radius control changed from v35', () => {
  const v35 = fs.readFileSync('app/snapshots/live-v35.mjs', 'utf8');
  assert.ok(!mjs.includes('MOSQUE_RADII') && !mjs.includes("'mosque-km'") && mjs.includes("inp.type='range'"));
  for (const f of ['function closestMosques', 'function mosqueMatches', 'function fjRenderTab', 'function reminderEvents', 'function loadMosques'])
    assert.equal(mjs.match(new RegExp(f + '[^\\n]*'))[0], v35.match(new RegExp(f + '[^\\n]*'))[0], f);
});
await test('slider label in English, Tamil and Sinhala', () => {
  for (const l of ['ta', 'si']) for (const k of ['mosqueWithinR', 'mosqueRadiusL']) assert.ok(T[l][k], l + k);
  for (const l of ['en', 'ta', 'si']) assert.ok(T[l].mosqueWithinR.includes('{r}'));
});

const src = mjs.split("\n$('settingsButton').onclick=")[0];
function el(tag) { return { tag, children: [], dataset: {}, attrs: {}, textContent: '', value: '', hidden: false, append(...x) { this.children.push(...x) }, replaceChildren(...x) { this.children = [...x] }, setAttribute(k, v) { this.attrs[k] = v } } }
const ids = {}; const els = Object.fromEntries(['mosqueResults', 'mosqueStatus', 'mosqueSourceNote', 'mosqueSearchInput', 'mosqueRadius', 'mosqueCredit', 'mosqueMap', 'mosqueMapToggle'].map(k => [k, el('div')]));
const store = new Map();
const doc = { activeElement: null, getElementById: k => els[k] || ids[k], createElement: t => { const e = el(t); return new Proxy(e, { set(o, p, v) { o[p] = v; if (p === 'id') ids[v] = e; return true } }) } };
const ctx = vm.createContext({ document: doc, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)) }, Intl, Date, Math, console, AbortSignal, fetch: () => Promise.resolve({ ok: false }) });
const T35 = JSON.parse(mjs.match(/Object\.assign\(UI\.en,(\{"mosqueWithin".*?"\})\);/)[1]);
vm.runInContext(src + '\nObject.assign(UI.en,' + JSON.stringify({ ...T35, ...T.en }) + ');\nthis.a={state,live,MOSQUE_SNAPSHOT,renderNearby,closestMosques,mosqueRadius};', ctx);
const x = ctx.a, s = x.MOSQUE_SNAPSHOT, here = { lat: 7.05, lon: 80.533, accuracy: 10, at: Date.now() };
const render = () => { els.mosqueResults.dataset = {}; x.renderNearby(); };

await test('radius: any whole km 1-50, default 10; older saved 5/10/25/50 carry over', () => {
  assert.equal(x.mosqueRadius(), 10);
  for (const [v, want] of [['1', 1], ['5', 5], ['17', 17], ['25', 25], ['50', 50], ['0', 10], ['51', 10], ['2.5', 10], ['abc', 10], ['', 10]]) { store.set('ml.mosqueRadius', v); assert.equal(x.mosqueRadius(), want, JSON.stringify(v)); }
  store.delete('ml.mosqueRadius');
});
await test('slider: range 1-50 step 1, shows "Within 10 km", moving it filters the list and saves', () => {
  x.live.pos = here; x.live.pause = false; render();
  const inp = ids.mosqueRadiusRange, txt = ids.mosqueRadiusText;
  assert.deepEqual([inp.type, inp.min, inp.max, inp.step, inp.value], ['range', '1', '50', '1', '10']);
  assert.equal(txt.textContent, 'Within 10 km'); assert.equal(inp.attrs['aria-valuetext'], '10 km');
  inp.value = '3'; inp.oninput();
  assert.equal(store.get('ml.mosqueRadius'), '3'); assert.equal(txt.textContent, 'Within 3 km'); assert.match(els.mosqueStatus.textContent, /within 3 km$/);
  assert.ok(x.closestMosques(s.items, here).every(m => m.d <= 3));
  inp.value = '999'; inp.oninput(); assert.equal(store.get('ml.mosqueRadius'), '3', 'out-of-range values ignored');
});
await test('dragging keeps the same slider (not rebuilt), so the thumb is not lost', () => {
  const before = ids.mosqueRadiusRange; doc.activeElement = before; before.value = '20'; before.oninput();
  assert.equal(ids.mosqueRadiusRange, before); assert.equal(before.value, '20'); doc.activeElement = null;
});
await test('slider hidden without location and while searching', () => {
  els.mosqueSearchInput.value = 'x'; render(); assert.ok(els.mosqueRadius.hidden); els.mosqueSearchInput.value = '';
  x.live.pos = null; render(); assert.ok(els.mosqueRadius.hidden);
});
console.log('TOTAL PASSED ' + n);
