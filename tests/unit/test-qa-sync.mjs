// Ask a Scholar (v37): IslamQA topic-page parser, batched walk, snapshot assembly and the generated Supabase
// function, against a FAKE islamqa.info (synthetic HTML built from the link patterns seen on the live site:
// /en/categories/topics/<n>, ?page=<n>, /en/answers/<n>). The real pages are checked by the function's dry run.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process';
import { parseTopicPage, decode, localPath } from '../../scripts/qa-sync/qa-parse.mjs';
import { pending, runBatch, assemble, topicPath, runKeyFor, langOfRunKey, timeOfRunKey, ingestRequest } from '../../scripts/qa-sync/qa-core.mjs';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };

// ---- fake site, like the live one: top 3 (child 4, grandchild 15) and top 25. A page links the top categories and its own
// sub-categories, and lists only its own answers (a parent does not repeat its sub-categories' answers). ----
const TREE = { 3: { name: 'Basic Tenets of Faith', parent: null, own: range(21, 45) }, 4: { name: 'Belief', parent: 3, own: range(13, 20) }, 15: { name: 'Tawhid (Divine Unity)', parent: 4, own: range(1, 12) }, 25: { name: 'Hadith &amp; its Sciences', parent: null, own: range(101, 105) } };
function range(a, b) { return Array.from({ length: b - a + 1 }, (_, i) => a + i); }
function answersOf(c) { return [...TREE[c].own].sort((x, y) => y - x); }
const treeHtml = (cat) => '<nav>' + Object.entries(TREE).filter(([id, t]) => t.parent === null || t.parent === cat).map(([id, t]) => `<a href="${id % 2 ? '/en/categories/topics/' + id : 'https://islamqa.info/en/categories/topics/' + id}"><span>${t.name}</span> <small>(${answersOf(id).length})</small></a>`).join('') + '</nav>';
function page(cat, p) {
  const all = answersOf(cat), last = Math.ceil(all.length / 10), list = all.slice((p - 1) * 10, p * 10);
  const items = list.map(id => id === 1 ? `<a href="/en/answers/1/x" title="The long title of answer one, in full">The long title of answer one…</a>` : `<a class="card" href="/en/answers/${id}"><h3>Question &#8220;${id}&#8221; &amp; more</h3></a>`).join('');
  const pager = range(1, last).map(k => `<a href="/en/categories/topics/${cat}?page=${k}">${k}</a>`).join('');
  return `<html><body><a href="/en">/en</a><a href="/en/categories/topics">Topics</a>${treeHtml(cat)}<main>${items}</main>${pager}<a href="https://example.com/en/answers/999">x</a></body></html>`;
}
function site({ fail = () => false } = {}) {
  const hits = [];
  const fetchImpl = async (url) => {
    const u = new URL(String(url)); hits.push(u.pathname + u.search);
    if (u.host !== 'islamqa.info') return new Response('no', { status: 404 });
    if (fail(u)) return new Response('busy', { status: 503 });
    if (u.pathname === '/en/categories/topics') return new Response('<main>' + [3, 25].map(id => `<a href="/en/categories/topics/${id}">${TREE[id].name}</a>`).join('') + '</main>');
    if (u.pathname === '/ta/categories/topics') return new Response(taRoot());
    const t = /^\/ta\/categories\/topics\/(\d+)$/.exec(u.pathname);
    if (t && TA[t[1]]) return new Response(taPage(Number(t[1])));
    const m = /^\/en\/categories\/topics\/(\d+)$/.exec(u.pathname);
    if (m && TREE[m[1]]) return new Response(page(Number(m[1]), Number(u.searchParams.get('page') || 1)));
    return new Response('not found', { status: 404 });
  };
  return { fetchImpl, hits };
}
// Tamil section, like the live one (2026-12-10): one flat list of topics, "<name> பதில்கள்: N", same numbers as English.
const TA = { 15: { name: 'தவ்ஹீத்', own: [12, 7, 3] }, 25: { name: 'ஹதீஸ் கலை', own: [104] } };
const taRoot = () => '<main><a href="/ta">முகப்பு</a>' + Object.entries(TA).map(([id, t]) => `<a href="/ta/categories/topics/${id}"><span>${t.name}</span><span>பதில்கள்: ${t.own.length}</span></a>`).join('') + '<a href="/en/categories/topics/3">EN</a></main>';
const taPage = (c) => `<html><a href="/ta/categories/topics">தலைப்புகள்</a><main>${TA[c].own.map(id => `<a href="/ta/answers/${id}"><h2>கேள்வி ${id}</h2></a>`).join('')}<a href="/en/answers/999">en</a></main><a href="?page=1">1</a></html>`;
const memStore = (rows = []) => ({ rows, async getRows() { return this.rows; }, async saveRow(r) { this.rows = this.rows.filter(x => !(x.category_id === r.category_id && x.page === r.page)).concat(r); } });
const noSleep = async () => {};

await test('decode and localPath', async () => {
  assert.equal(decode('A &amp; B &#8220;x&#8221; &#x27;y&#x27; &nbsp;'), 'A & B “x” \'y\'  ');
  assert.equal(localPath('https://islamqa.info/en/answers/5'), '/en/answers/5');
  assert.equal(localPath('//islamqa.info/en/answers/5'), '/en/answers/5');
  assert.equal(localPath('https://example.com/en/answers/5'), null);
  assert.equal(localPath('/en/answers/5'), '/en/answers/5');
});
await test('topic page: answers, sub-categories, last page; foreign links and self links ignored', async () => {
  const p = parseTopicPage(page(3, 1), 3);
  assert.equal(p.lastPage, 3);
  assert.equal(p.answers.length, 10);
  assert.deepEqual(p.answers[0], [45, 'Question “45” & more']);
  assert.deepEqual(p.cats.map(c => c[0]).sort(), [25, 4].sort(), 'top categories and its own sub-category');
  assert.equal(p.cats.find(c => c[0] === 25)[1], 'Hadith & its Sciences', 'count stripped, entity decoded');
  assert.ok(!p.answers.some(a => a[0] === 999), 'other sites ignored');
});
await test('a cut-off title is replaced by the full title attribute', async () => {
  const p = parseTopicPage(page(15, 2), 15);
  assert.deepEqual(p.answers.find(a => a[0] === 1), [1, 'The long title of answer one, in full']);
});
await test('pending: root first, then page 1 of every known category, then the other pages', async () => {
  assert.deepEqual(pending([]), [[0, 0]]);
  const rows = [{ category_id: 0, page: 0, ok: true, attempts: 1, data: { cats: [[3, 'A'], [25, 'B']] } }];
  assert.deepEqual(pending(rows), [[3, 1], [25, 1]]);
  rows.push({ category_id: 3, page: 1, ok: true, attempts: 1, data: { last: 3, cats: [[4, 'x']], answers: [] } });
  assert.deepEqual(pending(rows), [[3, 2], [3, 3], [25, 1], [4, 1]]);
  rows.push({ category_id: 25, page: 1, ok: false, attempts: 3, data: {} });
  assert.ok(!pending(rows).some(([c]) => c === 25), 'gives up after 3 attempts');
});
await test('full walk in batches builds the tree and the questions', async () => {
  const s = site(), store = memStore(); let res, k = 0;
  do { res = await runBatch({ store, runKey: 'r', fetchImpl: s.fetchImpl, sleep: noSleep, budget: 4 }); k++; } while (!res.done && k < 20);
  assert.ok(res.done && k > 1, 'needed several batches');
  const snap = assemble(store.rows);
  assert.equal(snap.complete, true); assert.equal(snap.refused, null);
  const parent = Object.fromEntries(snap.categories.map(c => [c.id, c.parent_id]));
  assert.deepEqual(parent, { 3: null, 25: null, 4: 3, 15: 4 });
  assert.equal(snap.questions.length, 50);
  assert.deepEqual(snap.questions.find(q => q.id === 5).categories, [15], 'own category only; the app adds the branch');
  assert.equal(snap.categories.find(c => c.id === 25).name, 'Hadith & its Sciences');
  assert.ok(s.hits.every(h => h.startsWith('/en/categories/topics')), 'only topic pages are read, never answers');
  assert.equal(s.hits.length, 1 + 3 + 1 + 1 + 2, 'every page exactly once');
});
await test('a failing page is retried, then the run is incomplete and refused if too many failed', async () => {
  const s = site({ fail: u => u.pathname.endsWith('/25') }), store = memStore(); let res, k = 0;
  do { res = await runBatch({ store, runKey: 'r', fetchImpl: s.fetchImpl, sleep: noSleep, budget: 50 }); k++; } while (!res.done && k < 5);
  assert.equal(s.hits.filter(h => h === '/en/categories/topics/25').length, 3);
  const snap = assemble(store.rows);
  assert.equal(snap.complete, false); assert.match(snap.refused, /too many failed pages/);
});
await test('live layout (dry run 2026-12-07): "Answers : N" after names, slugs in category and page links', async () => {
  const html = '<a href="/en/categories/topics/19/shirk-and-its-different-forms">Shirk and its different forms <span>Answers : </span><span>54</span></a>'
    + '<a href="/en/categories/topics/20">intercession Answers :</a><a href="/en/categories/topics/21/x">Alliance (12)</a>'
    + '<a href="/en/categories/topics/3/basic-tenets-of-faith?page=2">2</a><a href="https://islamqa.info/en/categories/topics/3/basic-tenets-of-faith?page=14">14</a>'
    + '<a href="/en/answers/12/ruling-on-zodiac">Ruling on zodiac signs</a>';
  const p = parseTopicPage(html, 3);
  assert.deepEqual(p.cats, [[19, 'Shirk and its different forms'], [20, 'intercession'], [21, 'Alliance']]);
  assert.equal(p.lastPage, 14);
  assert.deepEqual(p.answers, [[12, 'Ruling on zodiac signs']]);
});
await test('relative ?page= links count as page links', async () => {
  assert.equal(parseTopicPage('<a href="?page=7">7</a><a href="/en/answers/5">Some title</a>', 3).lastPage, 7);
});
await test('no page links: reads on while pages are full and bring new answers', async () => {
  const noPager = { fetchImpl: async (url) => { const u = new URL(String(url));
    if (u.pathname === '/en/categories/topics') return new Response('<a href="/en/categories/topics/3">Faith</a>');
    const p = Number(u.searchParams.get('page') || 1), ids = p <= 2 ? range(p * 100, p * 100 + 9) : p === 3 ? [301, 302] : [];
    return new Response('<a href="/en">x</a>' + ids.map(i => `<a href="/en/answers/${i}">Question ${i}</a>`).join('')); } };
  const store = memStore(); const res = await runBatch({ store, runKey: 'r', fetchImpl: noPager.fetchImpl, sleep: noSleep, budget: 20 });
  assert.ok(res.done); assert.equal(res.fetched, 4, 'root + pages 1, 2, 3'); assert.equal(assemble(store.rows).questions.length, 22);
});
await test('Tamil parsing, run keys and the Tamil ingest request', async () => {
  const root = parseTopicPage(taRoot(), 0, 'ta'); assert.deepEqual(root.cats, [[15, 'தவ்ஹீத்'], [25, 'ஹதீஸ் கலை']]);
  assert.equal(parseTopicPage(taRoot(), 0, 'en').cats.length, 1, 'English parse ignores /ta links');
  const pg = parseTopicPage(taPage(15), 15, 'ta'); assert.deepEqual(pg.answers.map(a => a[0]), [12, 7, 3]); assert.equal(pg.lastPage, 1);
  assert.throws(() => parseTopicPage('', 0, 'xx'));
  assert.equal(topicPath(15, 2, 'ta'), '/ta/categories/topics/15?page=2');
  const k = runKeyFor('ta', '2026-12-10T00:00:00.000Z'); assert.equal(k, 'ta|2026-12-10T00:00:00.000Z'); assert.equal(langOfRunKey(k), 'ta'); assert.equal(langOfRunKey('2026-12-10T00:00:00.000Z'), 'en');
  assert.equal(timeOfRunKey(k), Date.parse('2026-12-10T00:00:00.000Z'));
  const req = ingestRequest({ lang: 'ta', complete: true, categories: [{ id: 1, parent_id: null, name: 'a', sort: 1 }], questions: [{ id: 2, title: 'b', categories: [1] }] });
  assert.equal(req.fn, 'qa_ingest_i18n'); assert.deepEqual(req.body, { p_lang: 'ta', p_snapshot: { format: 1, complete: true, categories: [{ id: 1, name: 'a' }], questions: [{ id: 2, title: 'b' }] } });
  assert.equal(ingestRequest({ complete: true, categories: [], questions: [] }).fn, 'qa_ingest');
});
await test('topicPath', async () => { assert.equal(topicPath(0, 0), '/en/categories/topics'); assert.equal(topicPath(3, 1), '/en/categories/topics/3'); assert.equal(topicPath(3, 2), '/en/categories/topics/3?page=2'); });

// ---- the generated Supabase function in a fake Deno with a fake Supabase REST API ----
const file = 'supabase/functions/muslim-lanka-qa-sync/index.ts';
const before = fs.readFileSync(file, 'utf8');
execFileSync('node', ['scripts/qa-sync/build-edge.mjs']);
const src = fs.readFileSync(file, 'utf8');
function world({ history = [], locked = false, ingestFails = 0 } = {}) {
  const s = site(); const db = { stage: [], locked, history: [...history], ingested: [], ingestedI18n: [], ingestFails };
  const json = (b, st = 200) => new Response(st === 204 ? null : b === null ? '' : JSON.stringify(b), { status: st });
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(String(url));
    if (u.host !== 'x.supabase.co') return s.fetchImpl(url, init);
    if (init.headers?.authorization !== 'Bearer svc') return json({ message: 'no' }, 401);
    const p = u.pathname, q = u.searchParams;
    if (p === '/rest/v1/rpc/qa_sync_try_lock') { if (db.locked) return json(false); db.locked = true; return json(true); }
    if (p === '/rest/v1/rpc/qa_sync_unlock') { db.locked = false; return json(null); }
    if (p === '/rest/v1/rpc/qa_ingest') { if (db.ingestFails > 0) { db.ingestFails--; return json({ code: '21000', message: 'UPDATE requires a WHERE clause' }, 400); } const snap = JSON.parse(init.body).p_snapshot; db.ingested.push(snap); db.history.push({ lang: 'en', received_at: new Date().toISOString(), accepted: true, complete: snap.complete }); return json({ accepted: true }); }
    if (p === '/rest/v1/rpc/qa_ingest_i18n') { const b = JSON.parse(init.body); db.ingestedI18n.push(b); db.history.push({ lang: b.p_lang, received_at: new Date().toISOString(), accepted: true }); return json({ accepted: true }); }
    if (p === '/rest/v1/qa_sync_runs') { const lang = (q.get('lang') || 'eq.en').slice(3); return json(db.history.filter(h => h.accepted && (h.lang || 'en') === lang).slice(-1)); }
    if (p === '/rest/v1/qa_sync_stage') {
      const m = init.method || 'GET';
      if (m === 'GET' && q.get('select') === 'run_key') return json(db.stage.map(r => ({ run_key: r.run_key })).sort((a, b) => a.run_key < b.run_key ? -1 : 1));
      if (m === 'GET') { const off = Number(q.get('offset') || 0); return json(db.stage.filter(r => r.run_key === q.get('run_key').slice(3)).slice(off, off + 3)); } // like max-rows, capped at 3
      if (m === 'POST') { const row = JSON.parse(init.body); db.stage = db.stage.filter(r => !(r.run_key === row.run_key && r.category_id === row.category_id && r.page === row.page)); db.stage.push(row); return json(null, 201); }
      if (m === 'DELETE') { const k = q.get('run_key').slice(3); db.stage = db.stage.filter(r => r.run_key !== k); return json(null, 204); }
    }
    return json({ message: 'unknown ' + p }, 404);
  };
  let handler; const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc' };
  const ctx = { Deno: { serve: h => { handler = h; }, env: { get: k => env[k] } }, fetch: fetchImpl, Response, Request, URL, URLSearchParams, AbortSignal, JSON, Date, Math, Number, String, Array, Object, Set, Map, Promise, Error, RegExp, encodeURIComponent, decodeURIComponent, parseInt, setTimeout: (f) => setTimeout(f, 0), console: { log() {}, error() {} } };
  ctx.globalThis = ctx; vm.runInNewContext(src, ctx);
  const call = async (qs = '', m = 'POST') => { const r = await handler(new Request('https://f/?wait=1' + qs, { method: m })); return { status: r.status, body: await r.json() }; };
  return { call, db, hits: s.hits };
}
await test('generated function is up to date with the shared sync code', async () => { assert.equal(src, before, 'run node scripts/qa-sync/build-edge.mjs and commit'); });
await test('function: repeated calls finish the walk, send one complete snapshot, then skip for 6 days', async () => {
  const w = world(); let r, k = 0;
  do { r = await w.call(); k++; } while (r.body.status === 'in progress' && k < 10);
  assert.equal(r.body.status, 'synced', JSON.stringify(r.body)); assert.equal(r.body.questions, 50); assert.equal(r.body.complete, true);
  assert.equal(w.db.ingested.length, 1); assert.deepEqual(Object.keys(w.db.ingested[0]).sort(), ['categories', 'complete', 'format', 'questions']);
  assert.equal(w.db.stage.length, 0); assert.equal(w.db.locked, false);
  // English is up to date, so the next calls walk the Tamil section, then both are skipped for 6 days
  r = await w.call(); assert.equal(r.body.lang, 'ta'); assert.equal(r.body.status, 'synced', JSON.stringify(r.body));
  assert.equal(w.db.ingestedI18n.length, 1); const ta = w.db.ingestedI18n[0];
  assert.equal(ta.p_lang, 'ta'); assert.deepEqual(ta.p_snapshot.questions.map(x => x.id).sort((a, b) => a - b), [3, 7, 12, 104]);
  assert.equal(ta.p_snapshot.questions.find(x => x.id === 7).title, 'கேள்வி 7'); assert.equal(ta.p_snapshot.complete, true);
  assert.deepEqual(ta.p_snapshot.categories, [{ id: 15, name: 'தவ்ஹீத்' }, { id: 25, name: 'ஹதீஸ் கலை' }]);
  assert.ok(!w.hits.some(h => h.startsWith('/en/answers') || h.startsWith('/ta/answers')), 'answer pages are never read');
  assert.equal(w.db.stage.length, 0);
  const hits = w.hits.length; assert.equal((await w.call()).body.status, 'skipped'); assert.equal(w.hits.length, hits);
});
await test('function: ?lang=ta walks only Tamil; an open English walk is left alone; bad lang refused', async () => {
  const w = world({ history: [{ lang: 'en', received_at: new Date(Date.now() - 864e5).toISOString(), accepted: true }] });
  w.db.stage.push({ run_key: runKeyFor('en', new Date().toISOString()), category_id: 0, page: 0, ok: true, attempts: 1, data: { cats: [[3, 'x']] } });
  const r = await w.call('&lang=ta'); assert.equal(r.body.status, 'synced', JSON.stringify(r.body)); assert.equal(r.body.lang, 'ta');
  assert.equal(w.db.stage.length, 1, 'English stage row kept'); assert.ok(w.hits.every(h => h.startsWith('/ta/')));
  assert.equal((await w.call('&lang=xx')).status, 400);
});
await test('function: a failed save keeps the fetched pages; the next call saves without reading the site again', async () => {
  const w = world({ ingestFails: 1 }); let r, k = 0;
  do { r = await w.call(); k++; } while (r.body.status === 'in progress' && k < 10);
  assert.equal(r.body.status, 'refused'); assert.ok(w.db.stage.length > 0, 'pages kept');
  const hits = w.hits.length; r = await w.call();
  assert.equal(r.body.status, 'synced'); assert.equal(w.hits.length, hits, 'no new page reads'); assert.equal(w.db.stage.length, 0);
});
await test('qa migrations: the live qa_ingest has a WHERE on every UPDATE (Supabase blocks UPDATE without one)', async () => {
  const fix = fs.readFileSync('supabase/migrations/' + fs.readdirSync('supabase/migrations').filter(f => /_qa_ingest_where_fix\.sql$/.test(f))[0], 'utf8');
  for (const m of fix.matchAll(/\bupdate\s+public\.[\s\S]*?;/gi)) assert.match(m[0], /\bwhere\b/i, m[0].slice(0, 80));
});
await test('function: dry run reads three pages and writes nothing', async () => {
  const w = world(); const r = await w.call('&dry=1');
  assert.equal(r.body.status, 'dry run'); assert.equal(r.body.parsed.top_categories, 2); assert.equal(r.body.parsed.answers_on_page, 10);
  assert.equal(r.body.parsed.page2_new, 10); assert.equal(w.hits.length, 3); assert.equal(w.db.stage.length, 0); assert.equal(w.db.ingested.length, 0);
});
await test('function: busy lock does nothing; other methods refused; key never echoed', async () => {
  const w = world({ locked: true }); assert.equal((await w.call()).body.status, 'busy'); assert.equal(w.hits.length, 0);
  assert.equal((await world().call('', 'DELETE')).status, 405);
  assert.ok(!JSON.stringify((await world().call()).body).includes('svc'));
});
console.log(`qa sync: ${n} tests passed`);
