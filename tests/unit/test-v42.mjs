// v42: Ask a Scholar in Tamil and Sinhala. Tamil titles and topic names from IslamQA's own Tamil section; answers open in
// Tamil there when IslamQA has them, otherwise (and always in Sinhala) translated by Google on islamqa.info's own page.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const ts = fs.readFileSync(fs.existsSync('release/index-v42.ts') ? 'release/index-v42.ts' : 'release/index.ts', 'utf8'), html = fs.readFileSync('app/snapshots/live-v42.html', 'utf8');
const tpl = fs.readFileSync('server/index.template.ts', 'utf8'), qa = fs.readFileSync('app/src/js/11-qa.js', 'utf8'), names = fs.readFileSync('app/src/js/11-qa-names.js', 'utf8');

// ---- the app's link and name rules, taken from the page source ----
const linkCode = qa.slice(qa.indexOf("const QA_SITE="), qa.indexOf('function qaKey('));
const app = lang => new Function('state', names + linkCode + ';return {qaHref,qaNumHref,qaSiteHref,qaTitleOf,qaName,qaMt,QA_NAMES};')({ lang });
const q1 = { id: 49030, title: 'What Is the Meaning of Tawhid?', ta: 'தவ்ஹீத் என்பதன் பொருள் என்ன?' }, q2 = { id: 5, title: 'Wudu', ta: null };

await test('English: answers open on islamqa.info/en as before', async () => {
  const a = app('en'); assert.equal(a.qaHref(q1), 'https://islamqa.info/en/answers/49030'); assert.equal(a.qaTitleOf(q1), q1.title); assert.equal(a.qaSiteHref(), 'https://islamqa.info/en');
});
await test('Tamil: IslamQA\'s own Tamil answer when there is one, Google-translated page otherwise', async () => {
  const a = app('ta');
  assert.equal(a.qaHref(q1), 'https://islamqa.info/ta/answers/49030'); assert.equal(a.qaTitleOf(q1), q1.ta);
  assert.equal(a.qaHref(q2), 'https://islamqa-info.translate.goog/en/answers/5?_x_tr_sl=en&_x_tr_tl=ta&_x_tr_hl=ta&_x_tr_pto=wapp'); assert.equal(a.qaTitleOf(q2), 'Wudu');
  assert.equal(a.qaSiteHref(), 'https://islamqa.info/ta');
});
await test('Sinhala: every answer opens on islamqa.info translated into Sinhala by Google', async () => {
  const a = app('si'); for (const q of [q1, q2]) assert.equal(a.qaHref(q), 'https://islamqa-info.translate.goog/en/answers/' + q.id + '?_x_tr_sl=en&_x_tr_tl=si&_x_tr_hl=si&_x_tr_pto=wapp');
  assert.equal(a.qaNumHref(77), a.qaMt('/en/answers/77', 'si')); assert.equal(a.qaTitleOf(q1), q1.title);
});
await test('topic names: IslamQA\'s Tamil name first, then ours, then English; all 268 topics named in both languages', async () => {
  const c = { id: 208, name: 'Innovations in Religion and Worship', ta: 'பித்ஆ' };
  assert.equal(app('ta').qaName(c), 'பித்ஆ'); assert.equal(app('ta').qaName({ ...c, ta: null }), app('ta').QA_NAMES.ta[208]);
  assert.equal(app('si').qaName(c), app('si').QA_NAMES.si[208]); assert.equal(app('en').qaName(c), c.name);
  assert.equal(app('ta').qaName({ id: 99999, name: 'New topic' }), 'New topic');
  const N = app('en').QA_NAMES; assert.equal(Object.keys(N.ta).length, 268); assert.equal(Object.keys(N.si).length, 268);
  for (const l of ['ta', 'si']) for (const v of Object.values(N[l])) assert.ok(typeof v === 'string' && v.length > 1 && !/[<>]/.test(v));
});
await test('answers are never framed: no iframe in Ask a Scholar, every link is a normal new-tab link', async () => {
  assert.ok(!/iframe/i.test(qa)); assert.match(qa, /a\.target='_blank';a\.rel='noopener noreferrer'/);
  assert.match(tpl, /frame-src 'self'/, 'app CSP still allows no outside frames');
});
await test('phone app: translated pages and /ta open in the in-app browser', async () => {
  const b = fs.readFileSync('mobile/scripts/build-www.mjs', 'utf8'), src = b.slice(b.indexOf("if(!/") + 5, b.indexOf("/.test(href))return;")), re = new RegExp(src);
  for (const u of ['https://islamqa.info/ta', 'https://islamqa.info/ta/answers/1', 'https://islamqa-info.translate.goog/en/answers/1?_x_tr_tl=si', 'https://islamqa.info/en/answers/1']) assert.ok(re.test(u), u);
  for (const u of ['https://islamqa.info.evil.com/', 'https://translate.goog/x', 'https://evil-islamqa-info.translate.goog/']) assert.ok(!re.test(u), u);
});

// ---- server search: Tamil titles are searchable and come back as the 4th element ----
const code = tpl.slice(tpl.indexOf('const QA_STOP'), tpl.indexOf('const qaMemo=new Map();'));
await test('search finds a question by its Tamil title, keeps Tamil vowel signs, returns the Tamil title', async () => {
  const S = new Function(code + ';return {qaNorm,qaFuzzy};')();
  assert.equal(S.qaNorm('தொழுகை'), 'தொழுகை'.normalize('NFKD'), 'vowel signs kept');
  const rows = [[1, 'Meaning of Tawhid', [3], 'தவ்ஹீத் என்பதன் பொருள்'], [2, 'Praying in shoes', [3], null]];
  const titles = [], post = new Map();
  for (const q of rows) { const ta = q[3], i = titles.length, norm = S.qaNorm(q[1] + (ta ? ' ' + ta : '')); titles.push({ id: q[0], title: q[1], ta, norm }); for (const w of new Set(norm.split(' '))) (post.get(w) || post.set(w, []).get(w)).push(i); }
  const idx = { titles, post, vocab: [...post.keys()] };
  assert.deepEqual(S.qaFuzzy(idx, 'தவ்ஹீத்'), [[1, 'Meaning of Tawhid', [], 'தவ்ஹீத் என்பதன் பொருள்']]);
  assert.deepEqual(S.qaFuzzy(idx, 'shoes'), [[2, 'Praying in shoes', [], null]]);
  assert.match(tpl, /norm=qaNorm\(q\[1\]\+\(ta\?" "\+ta:""\)\)/, 'the live loader indexes Tamil titles too');
});
function boot() {
  const json = b => new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } });
  const fetchImpl = async (url) => { const u = String(url);
    if (u.endsWith('/rpc/qa_index_public')) return json({ format: 1, synced_at: 'x', categories: [], questions: [[1, 'Meaning of Tawhid', [3], 'தவ்ஹீத் என்பதன் பொருள்'], [2, 'Praying in shoes', [3], null]] });
    if (u.endsWith('/rpc/qa_topics_public')) return json({ format: 2, synced_at: 'x', categories: [[208, null, 'Innovations', 19, 19, 'பித்ஆ']] });
    return json([]); };
  let handler; const env = { SUPABASE_URL: 'https://tkcgbjttebqqgwdmzzhm.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc' };
  vm.runInNewContext(ts, { Deno: { serve: h => { handler = h }, env: { get: k => env[k] } }, Response, Request, URL, URLSearchParams, Headers, crypto, JSON, Intl, Date, Math, AbortSignal, TextEncoder, TextDecoder, Number, Array, Object, String, Set, Map, Promise, Error, RegExp, encodeURIComponent, decodeURIComponent, fetch: fetchImpl, console });
  return p => handler(new Request('https://f' + p));
}
await test('release: ?api=qa&q= in Tamil works end to end; topics pass the Tamil name through', async () => {
  const get = boot();
  const d = await (await get('/?api=qa&q=' + encodeURIComponent('தவ்ஹீத்'))).json(); assert.equal(d.questions[0][0], 1); assert.equal(d.questions[0][3], 'தவ்ஹீத் என்பதன் பொருள்');
  const t = await (await get('/?api=qa')).json(); assert.equal(t.categories[0][5], 'பித்ஆ');
});
await test('page: release v42 embeds live-v42.html, which carries the topic names and translated links', async () => {
  assert.equal(JSON.parse(ts.match(/const salahHtml=(".*");\n/)[1]), html);
  assert.ok(html.includes('var QA_NAMES=') && html.includes('islamqa-info.translate.goog') && html.includes('qaOpensMt'));
  assert.ok(html.indexOf('var QA_NAMES=') < html.indexOf('function qaName('), 'names load before Ask a Scholar');
});
await test('Tamil and Sinhala credit lines say answers are machine-translated and stay © Islam Q&A', async () => {
  const m = l => { const line = qa.split('\n').find(x => x.startsWith('Object.assign(UI.' + l + ',')); return JSON.parse(line.slice(('Object.assign(UI.' + l + ',').length, -2)); };
  assert.match(m('ta').qaCredit, /© Islam Q&A/); assert.match(m('ta').qaCredit, /Google/); assert.match(m('si').qaCredit, /© Islam Q&A/); assert.match(m('si').qaCredit, /Google/);
});
console.log(`v42: ${n} tests passed, TOTAL PASSED ${n}`);
