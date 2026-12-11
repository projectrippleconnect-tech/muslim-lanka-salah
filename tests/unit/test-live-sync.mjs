// Muslim Lanka LIVE collector (phase 1): parsers, the careful fetch, and one run, against FAKE sites built from the
// structures seen on the live sites on 11 Dec 2026 (WordPress REST posts at acju.lk, muslimaffairs.gov.lk and slbfe.lk;
// the Disaster Management Centre's report table). The real sites are checked by the function's dry run.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process';
import { decode, plain, sameHostLink, categoryHint, parseWpPosts, wpQuery, parseDmcReports } from '../../scripts/live-sync/live-parse.mjs';
import { safeFetch, checkSource, runOnce, MAX_BYTES } from '../../scripts/live-sync/live-core.mjs';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const NOW = Date.parse('2026-12-11T00:00:00Z');

const ACJU = { id: 'acju', kind: 'wp_json', url: 'https://www.acju.lk/wp-json/wp/v2/posts',
  config: { langs: { 150: 'en', 80: 'en', 170: 'ta', 158: 'ta', 164: 'si', 160: 'si' }, only_categories: true } };
const MRCA = { id: 'mrca', kind: 'wp_json', url: 'https://muslimaffairs.gov.lk/wp-json/wp/v2/posts', config: { lang: 'en' } };
const DMC = { id: 'dmc-weather', kind: 'dmc_reports', url: 'https://www.dmc.gov.lk/index.php?option=com_dmcreports&view=reports&Itemid=273&report_type_id=2&lang=en',
  config: { only: '\\b(warning|advisory|alert|cyclon\\w*|depression|red|amber)\\b', skip: '^(weather (report|forecast)( \\(tamil language\\))?)$' } };
const post = (id, cat, title, date, extra = {}) => ({ id, date_gmt: date, modified_gmt: date, link: 'https://www.acju.lk/p-' + id + '/', title: { rendered: title }, excerpt: { rendered: '<p>Excerpt of ' + id + ' &amp; more</p>' }, categories: [cat], ...extra });
const ACJU_POSTS = [
  post(26689, 150, 'ACJU Calls Upon the Public to Engage in Du&#8216;a Amidst the Ongoing Floods', '2026-12-08T09:50:54'),
  post(26683, 164, 'ගංවතුර හේතුවෙන් දුආ කරන ලෙස ඉල්ලීමක්', '2026-12-08T09:36:33'),
  post(26679, 170, 'வெள்ளம்: துஆ செய்யுமாறு அழைப்பு', '2026-12-08T09:08:35'),
  post(26600, 228, 'A fatwa (not a LIVE category)', '2026-12-07T09:00:00'),
  post(26000, 150, 'An old release', '2026-10-01T09:00:00'),
  post(26500, 150, '<script>alert(1)</script>Hajj 2027 registration <b>opens</b>', '2026-12-05T04:00:00', { link: 'https://evil.example/x' }),
  { id: 'x', title: 'not a post' }, null,
];
const row = (t, d, tm, href) => `<tr class="row"><td class="t">${t}</td><td>${d}</td><td>${tm}</td><td><a class="btn" href="${href}">Download</a></td></tr>`;
const DMC_HTML = `<html><body><table><tr><td><input></td><td>S Reset</td></tr></table><table><thead><tr><th>Title</th><th>Date</th><th>Time (24h)</th><th></th></tr></thead><tbody>
${row('Weather forecast for December 11, 12, and 13, in relation to the &ldquo;G.C.E. (O/L) Examination &ndash; 2026&rdquo;', '2026-12-10', '19:37', '/images/dmcreports/x__1796916761.pdf')}
${row('Weather Report', '2026-12-10', '16:00', '/images/dmcreports/Weather_Report_at_1600hrs_on_2026__1796901992.pdf')}
${row('Weather Forecast (Tamil Language)', '2026-12-10', '16:00', '/images/dmcreports/Weather_Report_at_1600hrs_on_2026__1796902904.pdf')}
${row('Warning for the Cyclonic Storm in the Southwest Bay of Bengal (Red)', '2026-12-10', '11:00', '/images/dmcreports/Warning_for_the_Cyclonic_Storm_in_the_Southwest_Bay_of_Bengal_(Red)_at_1100hrs_on_2026__1796884788.pdf')}
${row('Warning for the Cyclonic Storm in the Southwest Bay of Bengal (Red)', '2026-12-10', '11:00', '/images/dmcreports/Warning_for_the_Cyclonic_Storm_in_the_Southwest_Bay_of_Bengal_(Red)_at_1100hrs_on_2026__1796886324.pdf')}
${row('Warning for the Cyclonic Storm in the Southwest Bay of Bengal', '2026-12-10', '04:00', 'https://other.example/a.pdf')}
${row('Advisory for heavy rain (Amber)', '2026-11-20', '10:00', '/images/dmcreports/old__1.pdf')}
${row('Rainfall considered normal for the season', '2026-12-10', '09:00', '/images/dmcreports/n__2.pdf')}
</tbody></table></body></html>`;

function site(routes, hits = []) {
  return async (url, init = {}) => {
    hits.push({ url: String(url), headers: init.headers || {}, redirect: init.redirect });
    const u = new URL(String(url));
    const r = routes(u, init);
    if (r instanceof Response) return r;
    return new Response('not found', { status: 404 });
  };
}

await test('decode and plain: entities, tags, scripts, whitespace', () => {
  assert.equal(decode('Du&#8216;a &amp; &quot;x&quot; &#x41; &bogus;'), 'Du‘a & "x" A &bogus;');
  assert.equal(plain('<p>One<br>two</p><script>alert(1)</script>  <b>three</b>'), 'One two three');
  assert.equal(plain('a\u0000b\u200bc'), 'a b c');
  assert.ok(plain('word '.repeat(400), 100).length <= 100);
});
await test('sameHostLink: only https on the same host', () => {
  assert.equal(sameHostLink('/p/1/', 'https://www.acju.lk/wp-json/', 'www.acju.lk'), 'https://www.acju.lk/p/1/');
  assert.equal(sameHostLink('https://evil.example/x', 'https://www.acju.lk/', 'www.acju.lk'), null);
  assert.equal(sameHostLink('http://www.acju.lk/x', 'https://www.acju.lk/', 'www.acju.lk'), null);
  assert.equal(sameHostLink('javascript:alert(1)', 'https://www.acju.lk/', 'www.acju.lk'), null);
  assert.equal(sameHostLink('https://u:p@www.acju.lk/x', 'https://www.acju.lk/', 'www.acju.lk'), null);
});
await test('categoryHint: hajj, alerts, jobs, education, halal; nothing for plain news', () => {
  assert.equal(categoryHint('Instructions to Masjids regarding Pilgrims Registration for Hajj 2027'), 'hajj');
  assert.equal(categoryHint('Warning for the Cyclonic Storm (Red)'), 'alerts');
  assert.equal(categoryHint('Job Vacancies in Israel (Manufacturing Sector)'), 'jobs');
  assert.equal(categoryHint('MCF Scholarship 2026 for GCE A/L students'), 'education');
  assert.equal(categoryHint('Selection of the New Executive Committee'), null);
});
await test('WordPress query asks only for the mapped categories and the fields we read', () => {
  const u = new URL(wpQuery(ACJU));
  assert.equal(u.searchParams.get('categories'), '80,150,158,160,164,170');
  assert.equal(u.searchParams.get('per_page'), '20');
  assert.ok(u.searchParams.get('_fields').includes('excerpt'));
  assert.equal(new URL(wpQuery(MRCA)).searchParams.get('categories'), null);
});
await test('ACJU posts: language from category, fatwa and old posts skipped, unsafe link dropped', () => {
  const items = parseWpPosts(ACJU_POSTS, ACJU, NOW);
  assert.deepEqual(items.map(i => [i.key, i.lang]), [['wp:26689', 'en'], ['wp:26683', 'si'], ['wp:26679', 'ta'], ['wp:26500', 'en']]);
  assert.equal(items[0].title, 'ACJU Calls Upon the Public to Engage in Du‘a Amidst the Ongoing Floods');
  assert.equal(items[0].url, 'https://www.acju.lk/p-26689/');
  assert.equal(items[0].published_at, '2026-12-08T09:50:54.000Z');
  assert.equal(items[0].text, 'Excerpt of 26689 & more');
  assert.equal(items[3].title, 'Hajj 2027 registration opens');
  assert.equal(items[3].url, null);
  assert.equal(items[3].category, 'hajj');
  assert.throws(() => parseWpPosts({ code: 'rest_no_route' }, ACJU, NOW));
});
await test('MRCA posts: one language for the whole source', () => {
  const items = parseWpPosts([{ id: 10217, date_gmt: '2026-12-07T03:50:31', link: 'https://muslimaffairs.gov.lk/selected-travel-operators-2027/', title: { rendered: 'Selected Travel Operators 2027' }, categories: [1] }], MRCA, NOW);
  assert.deepEqual(items.map(i => [i.key, i.lang, i.url]), [['wp:10217', 'en', 'https://muslimaffairs.gov.lk/selected-travel-operators-2027/']]);
});
await test('DMC reports: warnings kept, routine forecasts and duplicates dropped, Sri Lanka time', () => {
  const items = parseDmcReports(DMC_HTML, DMC, NOW);
  assert.deepEqual(items.map(i => i.title), ['Warning for the Cyclonic Storm in the Southwest Bay of Bengal (Red)', 'Warning for the Cyclonic Storm in the Southwest Bay of Bengal']);
  assert.equal(items[0].published_at, '2026-12-10T05:30:00.000Z');
  assert.equal(items[0].url, 'https://www.dmc.gov.lk/images/dmcreports/Warning_for_the_Cyclonic_Storm_in_the_Southwest_Bay_of_Bengal_(Red)_at_1100hrs_on_2026__1796884788.pdf');
  assert.equal(items[1].url, null, 'a link to another site is dropped');
  assert.ok(items.every(i => i.category === 'alerts' && i.lang === 'en'));
  const land = parseDmcReports(DMC_HTML, { ...DMC, config: {} }, NOW);
  assert.equal(land.length, 6, 'a landslide or flood table keeps every row of the last 3 days, once each');
});
await test('DMC flood table: routine water-level bulletins dropped, flood warnings kept', () => {
  const FLOOD = { id: 'dmc-flood', kind: 'dmc_reports', url: 'https://www.dmc.gov.lk/index.php?option=com_dmcreports&view=reports&Itemid=277&report_type_id=6&lang=en',
    config: { only: '\\b(warning|alert|flood\\w*|minor|major|critical|danger|evacuat\\w*|spill\\w*|red|amber)\\b', skip: '^water levels?( (&|and) rainfall)?$' } };
  const html = '<table>' + [
    row('water level', '2026-12-10', '21:30', '/a.pdf'), row('Water level &amp; Rainfall', '2026-12-10', '18:30', '/b.pdf'),
    row('Water level', '2026-12-10', '15:30', '/c.pdf'), row('Flood Warning - Kalu Ganga (Major Flood)', '2026-12-10', '12:00', '/d.pdf'),
    row('Minor flood alert for Kelani Ganga', '2026-12-10', '10:00', '/e.pdf'),
  ].join('') + '</table>';
  assert.deepEqual(parseDmcReports(html, FLOOD, NOW).map(i => i.title), ['Flood Warning - Kalu Ganga (Major Flood)', 'Minor flood alert for Kelani Ganga']);
});
await test('safeFetch: sends ETag and Last-Modified, accepts 304', async () => {
  const hits = [];
  const f = site(() => new Response(null, { status: 304 }), hits);
  const r = await safeFetch('https://www.acju.lk/wp-json/wp/v2/posts', { ...ACJU, etag: 'W/"9"', last_modified: 'Tue, 08 Dec 2026 09:50:54 GMT' }, f);
  assert.equal(r.status, 304);
  assert.equal(hits[0].headers['if-none-match'], 'W/"9"');
  assert.equal(hits[0].headers['if-modified-since'], 'Tue, 08 Dec 2026 09:50:54 GMT');
  assert.equal(hits[0].redirect, 'manual');
  assert.match(hits[0].headers['user-agent'], /^MuslimLankaLIVE\//);
});
await test('safeFetch: same-host redirect followed, off-site redirect and http refused', async () => {
  const f = site(u => u.pathname === '/a' ? new Response(null, { status: 301, headers: { location: '/b' } }) : u.pathname === '/b' ? new Response('ok') : u.pathname === '/c' ? new Response(null, { status: 302, headers: { location: 'https://evil.example/x' } }) : null);
  assert.equal((await safeFetch('https://www.acju.lk/a', ACJU, f)).text, 'ok');
  await assert.rejects(safeFetch('https://www.acju.lk/c', ACJU, f), /off-site/);
  await assert.rejects(safeFetch('http://www.acju.lk/a', ACJU, f), /off-site/);
  await assert.rejects(safeFetch('https://evil.example/', ACJU, f), /off-site/);
});
await test('safeFetch: too large refused, errors reported', async () => {
  const big = site(() => new Response('x'.repeat(MAX_BYTES + 10)));
  await assert.rejects(safeFetch('https://www.acju.lk/x', ACJU, big), /too large/);
  const declared = site(() => new Response('x', { headers: { 'content-length': String(MAX_BYTES + 1) } }));
  await assert.rejects(safeFetch('https://www.acju.lk/x', ACJU, declared), /too large/);
  const down = site(() => new Response('busy', { status: 503 }));
  await assert.rejects(safeFetch('https://www.acju.lk/x', ACJU, down), /HTTP 503/);
});
await test('checkSource: WordPress and DMC results in the shape live_ingest expects', async () => {
  const f = site(u => u.hostname === 'www.acju.lk' ? new Response(JSON.stringify(ACJU_POSTS), { headers: { etag: 'W/"10"', 'content-type': 'application/json' } }) : u.hostname === 'www.dmc.gov.lk' ? new Response(DMC_HTML) : null);
  const a = await checkSource(ACJU, f, NOW);
  assert.equal(a.ok, true); assert.equal(a.etag, 'W/"10"'); assert.equal(a.items.length, 4);
  const d = await checkSource(DMC, f, NOW);
  assert.equal(d.ok, true); assert.equal(d.items.length, 2);
  const bad = await checkSource(ACJU, site(() => new Response('<html>not json')), NOW);
  assert.equal(bad.ok, false); assert.ok(bad.error.length <= 300);
  assert.deepEqual(await checkSource({ ...ACJU, kind: 'ftp' }, f, NOW), { ok: false, error: 'unknown kind ftp' });
});
await test('runOnce: checks each due source, hands results to the database, runs the HAC digest', async () => {
  const saved = [];
  const db = { due: async () => [ACJU, { id: 'hac', kind: 'hac' }, DMC], ingest: async (id, r) => { saved.push([id, r.ok, r.items.length]); return { source: id, ok: r.ok, new: r.items.length }; }, hacDigest: async () => ({ made: 1 }) };
  const f = site(u => u.hostname === 'www.acju.lk' ? new Response(JSON.stringify(ACJU_POSTS)) : new Response(DMC_HTML));
  const r = await runOnce({ db, fetchImpl: f, delay: 0, now: () => NOW });
  assert.equal(r.checked, 3);
  assert.deepEqual(saved, [['acju', true, 4], ['dmc-weather', true, 2]]);
  assert.deepEqual(r.report[1], { source: 'hac', ok: true, new: 1 });
});
await test('generated function matches its sources, has no imports, and compiles', () => {
  execFileSync('node', ['scripts/live-sync/build-edge.mjs', '--check'], { stdio: 'pipe' });
  const src = fs.readFileSync('supabase/functions/muslim-lanka-live-sync/index.ts', 'utf8');
  assert.ok(!/^import /m.test(src) && !/^export /m.test(src));
  new vm.Script('(async()=>{' + src.replace('Deno.serve(', 'globalThis.__serve=(') + '})');
  assert.ok(src.includes("call('live_ingest'") && src.includes('live_hac_digest') && src.includes("q.get('dry') === '1'"));
});
console.log(`live sync: ${n} tests passed`);
