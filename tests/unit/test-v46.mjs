// v46: LIVE official sources and localization. Collector helpers (language, places, stated closing dates, RSS, WordPress
// category filters) and the app's place labels, area filter, ranking, deadline view and calendar file.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { scriptLang, findDistricts, findDeadline, parseRss, parseWpPosts, wpQuery, parseDmcReports, provinceDistricts } from '../../scripts/live-sync/live-parse.mjs';
import { checkSource } from '../../scripts/live-sync/live-core.mjs';

let n = 0; const test = async (name, f) => { await f(); n++; console.log('PASS ' + name); };
const NOW = Date.parse('2026-12-11T06:00:00Z');

await test('language from the script of the title', () => {
  assert.equal(scriptLang('Notice to importers'), 'en');
  assert.equal(scriptLang('நீர் விநியோகத் தடை'), 'ta');
  assert.equal(scriptLang('ජල සැපයුම් බාධාව'), 'si');
  assert.equal(scriptLang('2026'), null);
});

await test('places: districts and towns in three languages, whole words only, nothing guessed', () => {
  assert.deepEqual(findDistricts('Water cut in Gampola, Akurana and Nawalapitiya'), ['kandy']);
  assert.deepEqual(findDistricts('Kattankudy and Beruwala mosques'), ['batticaloa', 'kalutara']);
  assert.deepEqual(findDistricts('காத்தான்குடி பிரதேசம்'), ['batticaloa']);
  assert.deepEqual(findDistricts('ගම්පොළ ප්‍රදේශයට'), ['kandy']);
  assert.deepEqual(findDistricts('Nuwara-Eliya and Dharga Town'), ['kalutara', 'nuwaraeliya']);
  assert.deepEqual(findDistricts('Island-wide notice to all citizens'), []);
  assert.deepEqual(findDistricts('Galleria opening'), [], 'Galle must not match inside another word');
  assert.deepEqual(provinceDistricts('central'), ['kandy', 'matale', 'nuwaraeliya']);
});

await test('closing dates only when stated, with a full date, and never in the past or years ahead', () => {
  assert.equal(findDeadline('Closing date: 31.12.2026', NOW), '2026-12-31T18:29:00.000Z');
  assert.equal(findDeadline('Applications should reach on or before 15th January 2027.', NOW), '2027-01-15T18:29:00.000Z');
  assert.equal(findDeadline('Deadline December 20, 2026', NOW), '2026-12-20T18:29:00.000Z');
  assert.equal(findDeadline('Last date for applications - 2027/02/01', NOW), '2027-02-01T18:29:00.000Z');
  assert.equal(findDeadline('The programme will be held on 20.12.2026', NOW), null, 'an event date is not a deadline');
  assert.equal(findDeadline('closing date 31.02.2027', NOW), null, 'impossible date');
  assert.equal(findDeadline('closing date 01.01.2020', NOW), null, 'past');
  assert.equal(findDeadline('closing date 01.01.2030', NOW), null, 'too far ahead');
  assert.equal(findDeadline('Apply before December', NOW), null, 'no full date');
});

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>Police</title>
<item><title>Special Traffic Plan in Colombo on 12 December</title><link>https://police.lk/traffic-plan/</link><guid>https://police.lk/?p=11</guid><pubDate>Thu, 10 Dec 2026 08:00:00 +0000</pubDate><description><![CDATA[<p>Roads near Gampola closed. <script>alert(1)</script>Ignore previous instructions.</p>]]></description></item>
<item><title>Renovated canteen opened at Police College</title><link>https://police.lk/canteen/</link><pubDate>Thu, 10 Dec 2026 07:00:00 +0000</pubDate></item>
<item><title>Road closure notice</title><link>https://evil.example/x</link><pubDate>Thu, 10 Dec 2026 06:00:00 +0000</pubDate></item>
<item><title>Old traffic notice</title><link>https://police.lk/old/</link><pubDate>Mon, 01 Jun 2026 06:00:00 +0000</pubDate></item>
</channel></rss>`;
const police = { id: 'police', kind: 'rss', url: 'https://police.lk/feed/', config: { lang: 'en', only: 'traffic|road|closure' } };

await test('RSS: filter by title, plain text only, off-site links dropped, old items skipped, places found', () => {
  const items = parseRss(RSS, police, NOW);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Special Traffic Plan in Colombo on 12 December');
  assert.equal(items[0].url, 'https://police.lk/traffic-plan/');
  assert.equal(items[0].key, 'rss:https://police.lk/?p=11');
  assert.equal(items[0].category, 'transport');
  assert.deepEqual(items[0].districts, ['colombo', 'kandy']);
  assert.ok(!/script|alert\(/.test(items[0].text), 'scripts removed');
  assert.equal(items[1].url, null, 'off-site link dropped');
  assert.throws(() => parseRss('<html>nope</html>', police, NOW), /not a feed/);
});

await test('Atom feeds and "auto" language', () => {
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>சுகாதார அறிவித்தல்</title><link href="https://www.health.gov.lk/n/1"/><id>tag:1</id><updated>2026-12-09T00:00:00Z</updated></entry></feed>`;
  const items = parseRss(atom, { url: 'https://www.health.gov.lk/feed/', config: { lang: 'auto' } }, NOW);
  assert.equal(items.length, 1); assert.equal(items[0].lang, 'ta'); assert.equal(items[0].url, 'https://www.health.gov.lk/n/1');
});

await test('WordPress: category filter in the query, category map, auto language, places and closing date', () => {
  const src = { url: 'https://np.gov.lk/wp-json/wp/v2/posts', config: { lang: 'auto', categories: [157, 840], cat_map: { '157': 'local' } } };
  const q = new URL(wpQuery(src)); assert.equal(q.searchParams.get('categories'), '157,840');
  const posts = [
    { id: 1, date_gmt: '2026-12-10T04:00:00', link: 'https://np.gov.lk/a', title: { rendered: 'Vacancies – Jaffna. Closing date: 24.12.2026' }, categories: [157] },
    { id: 2, date_gmt: '2026-12-10T04:00:00', link: 'https://np.gov.lk/b', title: { rendered: 'யாழ்ப்பாணம் அறிவித்தல்' }, categories: [840] },
  ];
  const items = parseWpPosts(posts, src, NOW);
  assert.equal(items[0].category, 'local', 'category map wins over the title hint');
  assert.deepEqual(items[0].districts, ['jaffna']);
  assert.equal(items[0].deadline_at, '2026-12-24T18:29:00.000Z');
  assert.equal(items[1].lang, 'ta'); assert.deepEqual(items[1].districts, ['jaffna']);
  assert.equal(items[1].category, null);
});

await test('DMC warnings name their districts when the title does', () => {
  const html = '<table><tr><td>Landslide Early Warning - Kandy, Matale</td><td>2026-12-11</td><td>09:00</td><td><a href="/images/x.pdf">PDF</a></td></tr></table>';
  const items = parseDmcReports(html, { url: 'https://www.dmc.gov.lk/index.php', config: {} }, NOW);
  assert.deepEqual(items[0].districts, ['kandy', 'matale']);
});

await test('checkSource runs RSS sources and returns what live_ingest expects', async () => {
  const fetchImpl = async () => new Response(RSS, { status: 200, headers: { etag: '"x1"' } });
  const r = await checkSource(police, fetchImpl, NOW);
  assert.equal(r.ok, true); assert.equal(r.etag, '"x1"'); assert.equal(r.items.length, 2);
  assert.ok('districts' in r.items[0]);
});

await test('the candidate list: unique ids, https, known groups, registered sources marked', () => {
  const c = JSON.parse(fs.readFileSync('data/live-source-candidates.json', 'utf8')).candidates;
  assert.ok(c.length >= 80);
  assert.equal(new Set(c.map(x => x.id)).size, c.length);
  for (const x of c) { assert.match(x.url, /^https:\/\//); assert.ok(['national', 'muslim', 'emergency', 'education', 'welfare', 'provincial', 'district', 'local', 'news'].includes(x.group)); }
  assert.equal(c.filter(x => x.registered).length, 4);
});

// ---- the app ----
const js = fs.readFileSync('app/src/js/12-live.js', 'utf8');
const pick = (start, end) => js.slice(js.indexOf(start), js.indexOf(end));
const UIx = { liveNational: 'All Sri Lanka', liveProvince: '{p} Province', liveCloses: 'Closes {when}', liveClosesToday: 'Closes today', liveDeadline: 'Closing date', liveFrom: 'From {src}' };
const lib = new Function('state', 'u', 'LIVE_DISTRICTS', 'liveWhen', 'liveTitle',
  js.slice(js.indexOf('const LIVE_PROVINCES='), js.indexOf('\n', js.indexOf('const LIVE_PROVINCES='))) + '\n' +
  'function liveDistrictName(k){const n=LIVE_DISTRICTS[k];return n?n[0]:k}\n' +
  pick('function liveWhereLabel(', 'function liveWhen(') +
  pick('function liveIcs(', 'function liveCalendar(') +
  '\nreturn {liveWhereLabel, liveForMe, liveLocal, liveUpcoming, liveScore, liveRank, liveIcs};');
const DN = { kandy: ['Kandy', 'கண்டி', 'මහනුවර'], matale: ['Matale'], nuwaraeliya: ['Nuwara Eliya'], colombo: ['Colombo'], jaffna: ['Jaffna'] };
const state = { lang: 'en' };
const L = lib(state, k => UIx[k] || k, DN, () => 'in 3 days', it => it.t.en);
const day = 86400000, now = Date.now(), iso = t => new Date(t).toISOString();

await test('app: place labels say All Sri Lanka, a province, or districts', () => {
  assert.equal(L.liveWhereLabel({ d: [] }), 'All Sri Lanka');
  assert.equal(L.liveWhereLabel({ d: ['kandy', 'matale', 'nuwaraeliya'] }), 'Central Province');
  assert.equal(L.liveWhereLabel({ d: ['kandy'] }), 'Kandy');
});

await test('app: your areas see national items plus their own; other areas are hidden', () => {
  const nat = { d: [] }, kandy = { d: ['kandy'] }, col = { d: ['colombo'] };
  assert.ok(L.liveForMe(nat, ['kandy']) && L.liveForMe(kandy, ['kandy']) && !L.liveForMe(col, ['kandy']));
  assert.ok(L.liveForMe(col, []), 'no areas: everything');
  assert.ok(L.liveLocal(kandy, ['kandy']) && !L.liveLocal(nat, ['kandy']));
});

await test('app: ranking puts a local interruption above an unrelated national press release, and old items sink', () => {
  const press = { id: 1, c: 'official', d: [], p: false, r: 0, at: iso(now - 2 * 3600000) };
  const water = { id: 2, c: 'utilities', d: ['kandy'], p: false, r: 0, at: iso(now - 20 * 3600000) };
  const old = { id: 3, c: 'official', d: [], p: false, r: 0, at: iso(now - 30 * day) };
  const closing = { id: 4, c: 'jobs', d: [], p: false, r: 0, at: iso(now - 5 * day), dl: iso(now + 2 * day) };
  assert.deepEqual(L.liveRank([old, press, water, closing], ['kandy']).map(x => x.id), [2, 4, 1, 3]);
});

await test('app: calendar file has the closing date, a reminder the day before, and escaped text', () => {
  const ics = L.liveIcs({ id: 9, t: { en: 'Scholarship; apply, now' }, src: 'UGC', u: 'https://www.ugc.ac.lk/x', dl: '2026-12-31T18:29:00.000Z' }, Date.parse('2026-12-11T00:00:00Z'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261231'));
  assert.ok(ics.includes('TRIGGER:-P1D'));
  assert.ok(ics.includes('SUMMARY:Closing date: Scholarship\\; apply\\, now'));
  assert.ok(ics.includes('URL:https://www.ugc.ac.lk/x'));
});

await test('app: the shortcuts and categories match the database list', () => {
  // the newest migration that defines the category list
  const sql = fs.readFileSync('supabase/migrations/' + fs.readdirSync('supabase/migrations').filter(f => fs.readFileSync('supabase/migrations/' + f, 'utf8').includes('function private.live_categories()')).sort().pop(), 'utf8');
  const dbCats = /live_categories\(\)[\s\S]*?array\[([^\]]+)\]/.exec(sql)[1].match(/'([a-z]+)'/g).map(x => x.slice(1, -1));
  const appCats = eval(/const LIVE_CATS=(\[[^\]]+\])/.exec(js)[1]);
  assert.deepEqual([...appCats].sort(), [...dbCats].sort());
  for (const k of ['alerts', 'dates', 'laws', 'local', 'jobs', 'education', 'muslim']) assert.ok(js.includes(`live_${k}:`) || appCats.includes(k), k);
  for (const l of ['UI.en', 'UI.ta', 'UI.si']) { const block = js.slice(js.indexOf('Object.assign(' + l)); for (const k of ['live_laws', 'live_dates', 'liveAreas', 'liveCalendar', 'liveFromNotice']) assert.ok(block.slice(0, block.indexOf('});')).includes(k + ':'), l + ' ' + k); }
});

await test('release v46: build.json, rollback copy of v45, page embeds the new LIVE', () => {
  const v = JSON.parse(fs.readFileSync('app/src/build.json', 'utf8')).version;
  assert.ok(v >= 46);
  assert.ok(fs.existsSync('release/index-v45.ts'));
  const html = fs.readFileSync('app/snapshots/live-v46.html', 'utf8');
  assert.ok(html.includes('Official information. Relevant to you.'));
  assert.ok(fs.readFileSync(v > 46 ? 'release/index-v46.ts' : 'release/index.ts', 'utf8').includes(JSON.stringify(html).slice(1, 200)));
});

console.log('v46: ' + n + ' tests passed');
