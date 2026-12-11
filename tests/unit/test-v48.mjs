// v48: LIVE filters. A filter panel (order, dates only, categories by group, sources), chip counts, a filter line,
// all kept on the phone. Browser behaviour is in tests/browser/test-browser-v48.py; this checks the release and wording.
import fs from 'node:fs';
import assert from 'node:assert/strict';
let n = 0; const test = (name, f) => { f(); n++; console.log('PASS ' + name); };
const js = fs.readFileSync('app/src/js/12-live.js', 'utf8');
test('filter groups cover every category exactly once', () => {
  const cats = eval(/const LIVE_CATS=(\[[^\]]+\])/.exec(js)[1]);
  const groups = eval(/const LIVE_FILTER_GROUPS=(\[[\s\S]*?\]\]\]);/.exec(js)[1]).flatMap(g => g[1]);
  assert.deepEqual([...groups].sort(), [...cats].sort());
});
test('filters are checked when read back from the phone (unknown categories dropped, sort limited)', () => {
  assert.ok(js.includes("f.cats.filter(c=>LIVE_CATS.includes(c))"));
  assert.ok(js.includes("sort:f.sort==='newest'?'newest':'relevant'"));
  assert.ok(js.includes("filter:p.filter||{}"));
});
test('panel wording in three languages', () => {
  for (const l of ['UI.en', 'UI.ta', 'UI.si']) { const b = js.slice(js.indexOf('Object.assign(' + l)); for (const k of ['liveFilter', 'liveFilterTitle', 'liveSort', 'liveSortRelevant', 'liveSortNewest', 'liveDatesOnly', 'liveCategories', 'liveSources', 'liveClearAll', 'liveShowN', 'liveFiltered', 'liveGroupAlerts', 'liveGroupNews']) assert.ok(b.slice(0, b.indexOf('});')).includes(k + ':'), l + ' ' + k); }
});
test('release v48: build.json, rollback copy of v47, page embeds the filters', () => {
  assert.equal(JSON.parse(fs.readFileSync('app/src/build.json', 'utf8')).version, 48);
  assert.ok(fs.existsSync('release/index-v47.ts'));
  const html = fs.readFileSync('app/snapshots/live-v48.html', 'utf8');
  assert.ok(html.includes('liveFilterSheet'));
  assert.ok(fs.readFileSync('release/index.ts', 'utf8').includes(JSON.stringify(html).slice(1, 200)));
});
const { sameSite, safeFetch } = await import('../../scripts/live-sync/live-core.mjs');
test('collector: www and the bare domain are the same site, nothing wider', () => {
  assert.ok(sameSite('www.dailynews.lk', 'dailynews.lk') && sameSite('dailynews.lk', 'www.dailynews.lk') && sameSite('a.lk', 'a.lk'));
  assert.ok(!sameSite('evil.dailynews.lk', 'dailynews.lk') && !sameSite('dailynews.lk.evil.com', 'dailynews.lk') && !sameSite('www.other.lk', 'dailynews.lk'));
});
await (async () => {
  const hops = []; const fetchImpl = async (u) => { hops.push(u); return u.startsWith('https://www.') ? new Response('', { status: 301, headers: { location: 'https://dailynews.lk/feed/' } }) : new Response('<rss></rss>', { status: 200 }); };
  const r = await safeFetch('https://www.dailynews.lk/feed/', { url: 'https://www.dailynews.lk/feed/' }, fetchImpl);
  assert.equal(r.status, 200); assert.deepEqual(hops, ['https://www.dailynews.lk/feed/', 'https://dailynews.lk/feed/']);
  const off = async () => new Response('', { status: 301, headers: { location: 'https://feeds.example.com/x' } });
  await assert.rejects(() => safeFetch('https://www.dailynews.lk/feed/', { url: 'https://www.dailynews.lk/feed/' }, off), /off-site/);
  n++; console.log('PASS collector: follows www to bare domain, still refuses other hosts');
})();
test('app: one busy source cannot fill the ranked list', () => {
  const body = js.slice(js.indexOf('function liveWhereLabel('), js.indexOf('function liveCountdown('));
  const L = new Function('u', 'LIVE_DISTRICTS', 'LIVE_PROVINCES', 'liveDistrictName', body + '\nreturn {liveRank};')(k => k, {}, {}, k => k);
  const now = Date.now(), iso = h => new Date(now - h * 3600000).toISOString();
  const uni = Array.from({ length: 6 }, (_, i) => ({ id: i + 1, c: 'education', d: [], p: false, r: 0, src: 'University', at: iso(i) }));
  const other = { id: 99, c: 'official', d: [], p: false, r: 0, src: 'Ministry', at: iso(8) };
  const order = L.liveRank([...uni, other], []).map(x => x.id);
  assert.ok(order.indexOf(99) <= 2, 'another source comes within the top three: ' + order);
});
console.log('v48: ' + n + ' tests passed');
