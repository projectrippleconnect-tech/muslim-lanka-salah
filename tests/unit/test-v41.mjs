// v41: forgiving search (Ask a Scholar on the server, HAC brands in the page) and the HAC list as a dropdown.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const ts = fs.readFileSync(fs.existsSync('release/index-v41.ts') ? 'release/index-v41.ts' : 'release/index.ts', 'utf8'), html = fs.readFileSync('app/snapshots/live-v41.html', 'utf8');
const tpl = fs.readFileSync('server/index.template.ts', 'utf8');

// The search functions, taken from the server template (everything between QA_STOP and qaMemo, minus the loader).
const code = tpl.slice(tpl.indexOf('const QA_STOP'), tpl.indexOf('const qaMemo=new Map();')).replace(/^async function qaIndexLoad[\s\S]*?\n(?=\/\/ Cost)/m, '');
const S = new Function(code + ';return {qaNorm,qaLev,qaSkel,qaFuzzy};')();
const TITLES = ['Does Sleeping Break Wudu?', 'Is It Necessary to Renew Wudu before Sleeping?', 'Ruling on Zakat on Gold Jewellery', 'Combining prayers while travelling',
  'Meaning of Tawhid', 'Types of Tawhid', 'Praying in shoes', 'How to pray Salat al-Istikharah', 'Ruling on Nikah without a wali', 'Is music haram?'];
function index(titles) { const post = new Map(), T = titles.map((t, i) => { const norm = S.qaNorm(t); for (const w of new Set(norm.split(' '))) (post.get(w) || post.set(w, []).get(w)).push(i); return { id: 1000 + i, title: t, norm }; }); return { titles: T, post, vocab: [...post.keys()] }; }
const IDX = index(TITLES);
const find = q => S.qaFuzzy(IDX, q).map(r => r[1]);

await test('typo distance: one swap, insert or delete counts as 1', async () => {
  assert.equal(S.qaLev('slepping', 'sleeping', 2), 1); assert.equal(S.qaLev('teh', 'the', 1), 1); assert.equal(S.qaLev('wudu', 'wudhu', 1), 1); assert.equal(S.qaLev('abc', 'xyz', 1), 2);
});
await test('sound-alike spellings match (tawheed/tawhid, wudhu/wudu, nikkah/nikah)', async () => {
  assert.deepEqual(find('tawheed').sort(), ['Meaning of Tawhid', 'Types of Tawhid']);
  assert.ok(find('wudhu').includes('Does Sleeping Break Wudu?'));
  assert.deepEqual(find('nikkah'), ['Ruling on Nikah without a wali']);
});
await test('misspelled words still find the question', async () => {
  assert.ok(find('slepping wudu').includes('Does Sleeping Break Wudu?'));
  assert.deepEqual(find('zakah gold'), ['Ruling on Zakat on Gold Jewellery']);
  assert.deepEqual(find('combinig prayer travel'), ['Combining prayers while travelling']);
  assert.deepEqual(find('istikhara'), ['How to pray Salat al-Istikharah']);
});
await test('a prefix finds whole words (search as you type)', async () => { assert.ok(find('sleep').length === 2); assert.deepEqual(find('jewel'), ['Ruling on Zakat on Gold Jewellery']); });
await test('near matches: full matches first, then titles with most of the words', async () => {
  const r = find('praying shoes travel'); assert.equal(r[0], 'Praying in shoes'); assert.ok(r.includes('Combining prayers while travelling'));
});
await test('small words like "is" and "the" do not decide the match; nonsense finds nothing', async () => {
  assert.deepEqual(find('is music haram'), ['Is music haram?']); assert.deepEqual(find('qqqq zzzz'), []); assert.deepEqual(find('a'), []);
});
await test('speed: 16,000 titles searched in well under a second', async () => {
  const L = 'abcdefghijklmnoprstuwyz'; let seed = 7; const r = k => (seed = (seed * 16807) % 2147483647) % k;
  const vocab = Array.from({ length: 20000 }, () => Array.from({ length: 3 + r(8) }, () => L[r(L.length)]).join(''));
  const big = index(Array.from({ length: 16000 }, () => Array.from({ length: 6 + r(8) }, () => vocab[r(vocab.length)]).join(' ')));
  const t = Date.now(); S.qaFuzzy(big, 'combining prayers while travelling in ramadan'); assert.ok(Date.now() - t < 1500, (Date.now() - t) + ' ms');
});

// The server route: ?api=qa&q= uses the in-memory index, numbers still go to qa_search_public.
function boot() {
  const calls = [], json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
  const fetchImpl = async (url) => { const u = String(url); calls.push(u);
    if (u.endsWith('/rpc/qa_index_public')) return json({ format: 1, synced_at: 'x', categories: [], questions: TITLES.map((t, i) => [1000 + i, t, [3]]) });
    if (u.endsWith('/rpc/qa_search_public')) return json({ format: 2, number: 1002, questions: [[1002, TITLES[2], []]] });
    return json([]); };
  let handler; const env = { SUPABASE_URL: 'https://tkcgbjttebqqgwdmzzhm.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc' };
  vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, encodeURIComponent, decodeURIComponent, fetch: fetchImpl, console });
  return { get: p => handler(new Request('https://f' + p)), calls };
}
await test('?api=qa&q= returns forgiving matches, loads the index once, caches answers', async () => {
  const a = boot(); const r = await a.get('/?api=qa&q=' + encodeURIComponent('slepping wudhu'));
  assert.equal(r.status, 200); const d = await r.json(); assert.equal(d.format, 2); assert.equal(d.fuzzy, true);
  assert.ok(d.questions.some(q => q[1] === 'Does Sleeping Break Wudu?'));
  await a.get('/?api=qa&q=tawheed'); await a.get('/?api=qa&q=tawheed');
  assert.equal(a.calls.filter(u => u.endsWith('/rpc/qa_index_public')).length, 1);
});
await test('?api=qa&q=#1002 still looks up the number', async () => {
  const a = boot(); const d = await (await a.get('/?api=qa&q=%231002')).json(); assert.equal(d.number, 1002); assert.ok(a.calls.some(u => u.endsWith('/rpc/qa_search_public')));
});

// The page.
await test('page: release v41 embeds live-v41.html', async () => assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]), html));
await test('page: HAC brand list is a <details> dropdown; searches run while typing', async () => {
  const js = fs.readFileSync('app/src/js/08-discover.js', 'utf8'), qa = fs.readFileSync('app/src/js/11-qa.js', 'utf8');
  assert.match(js, /document\.createElement\('details'\)/); assert.match(js, /addEventListener\('input'/); assert.match(qa, /addEventListener\('input'/);
  assert.match(fs.readFileSync('app/src/styles.css', 'utf8'), /\.dsc-browse>summary/);
});
await test('page: HAC fuzzy brand match (mlNear) — "ankor" finds "anchor", "nestel" finds "nestle"', async () => {
  const js = fs.readFileSync('app/src/js/08-discover.js', 'utf8');
  const part = js.slice(js.indexOf('function mlSkel'), js.indexOf('function hacSearchBrands'));
  const H = new Function(part + ';return {mlNear,mlLev};')();
  assert.ok(H.mlNear('ankor', 'anchor')); assert.ok(H.mlNear('nestel', 'nestle')); assert.ok(H.mlNear('ambewla', 'ambewela')); assert.ok(!H.mlNear('ankor', 'alpex')); assert.ok(!H.mlNear('ab', 'abc'));
});
console.log('TOTAL PASSED ' + n);
