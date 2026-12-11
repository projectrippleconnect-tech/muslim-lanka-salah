// v47: LIVE News section and more sources. News items stay in their own category (no title hints), WordPress sources can
// leave categories out, the app shows news only in the reader's language (else English) and never mixes it into the
// ranked official announcements or the Today preview.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { parseWpPosts, wpQuery, parseRss } from '../../scripts/live-sync/live-parse.mjs';
let n = 0; const test = (name, f) => { f(); n++; console.log('PASS ' + name); };
const NOW = Date.parse('2026-12-11T12:00:00Z');
const sql = fs.readFileSync(fs.readdirSync('supabase/migrations').filter(f => f.endsWith('_live_more.sql')).map(f => 'supabase/migrations/' + f)[0], 'utf8');
const cfgOf = id => { const m = new RegExp("\\('" + id + "', '[^']+', '(?:wp_json|rss)', '([^']+)',\\s*'([^']+)'").exec(sql); return { url: m[1], config: JSON.parse(m[2]) }; };

test('news sources: no category hint, so a story about floods or jobs stays News', () => {
  const posts = [{ id: 1, date_gmt: '2026-12-11T10:00:00', link: 'https://island.lk/a', title: { rendered: 'Floods: recruitment of volunteers' }, excerpt: { rendered: '<p>Teaser.</p>' }, categories: [4173] }];
  assert.equal(parseWpPosts(posts, cfgOf('n-island'), NOW)[0].category, null);
  const rss = '<rss><channel><item><title>Cyclone warning issued</title><link>https://www.dailynews.lk/x</link><pubDate>Fri, 11 Dec 2026 10:00:00 +0000</pubDate><description>Teaser text</description></item></channel></rss>';
  const it = parseRss(rss, cfgOf('n-dailynews'), NOW)[0];
  assert.equal(it.category, null); assert.equal(it.text, 'Teaser text');
});
test('news is two days at most', () => {
  const old = [{ id: 2, date_gmt: '2026-12-08T10:00:00', link: 'https://island.lk/b', title: { rendered: 'Old story' }, categories: [4173] }];
  assert.equal(parseWpPosts(old, cfgOf('n-island'), NOW).length, 0);
});
test('WordPress query leaves out international and sport for Newswire', () => {
  const q = new URL(wpQuery(cfgOf('n-newswire')));
  assert.equal(q.searchParams.get('categories'), '29'); assert.equal(q.searchParams.get('categories_exclude'), '698,332,31');
});
test('universities: ceremonies and awards skipped, vacancies kept and marked Jobs', () => {
  const posts = [
    { id: 1, date_gmt: '2026-12-10T04:00:00', link: 'https://www.rjt.ac.lk/a', title: { rendered: 'POST OF DEPUTY VICE CHANCELLOR – vacancy' }, categories: [97] },
    { id: 2, date_gmt: '2026-12-10T04:00:00', link: 'https://www.rjt.ac.lk/b', title: { rendered: 'Oath-taking ceremony of new students' }, categories: [16] },
    { id: 3, date_gmt: '2026-12-10T04:00:00', link: 'https://www.rjt.ac.lk/c', title: { rendered: 'Staff team wins championship' }, categories: [16] }];
  const items = parseWpPosts(posts, cfgOf('rjt'), NOW);
  assert.deepEqual(items.map(i => i.key), ['wp:1']); assert.equal(items[0].category, 'jobs');
});

const js = fs.readFileSync('app/src/js/12-live.js', 'utf8');
const body = js.slice(js.indexOf('function liveNewsForLang('), js.indexOf('function liveFiltered('));
const state = { lang: 'ta' };
const liveNewsForLang = new Function('state', body + '\nreturn liveNewsForLang;')(state);
const items = [
  { id: 1, c: 'news', l: 'en', t: { en: 'English story' }, at: '2026-12-11T10:00:00Z' },
  { id: 2, c: 'news', l: 'ta', t: { ta: 'தமிழ் செய்தி' }, at: '2026-12-11T09:00:00Z' },
  { id: 3, c: 'official', l: 'ta', t: { ta: 'அறிவிப்பு' }, at: '2026-12-11T11:00:00Z' },
  { id: 4, c: 'news', l: 'si', t: { si: 'සිංහල පුවත' }, at: '2026-12-11T11:00:00Z' }];
test('app: news in the reader\'s language only; English when there is none', () => {
  assert.deepEqual(liveNewsForLang(items).map(x => x.id), [2]);
  state.lang = 'en'; assert.deepEqual(liveNewsForLang(items).map(x => x.id), [1]);
  state.lang = 'si'; assert.deepEqual(liveNewsForLang(items).map(x => x.id), [4]);
  state.lang = 'ta'; assert.deepEqual(liveNewsForLang(items.filter(x => x.id !== 2)).map(x => x.id), [1], 'Tamil reader, no Tamil news: English');
});
test('app: news kept out of the ranked announcements and the Today preview', () => {
  assert.ok(js.includes("liveForLang(live.filter(x=>x.c!=='news'))"));
  assert.ok(js.includes("filter(x=>x.c!=='news'&&!liveEnded(x)&&liveForMe(x,p.areas))"));
});
test('app: News chip, teaser, note and three languages', () => {
  assert.ok(/LIVE_MAIN=\['all','alerts','dates','news'/.test(js));
  for (const l of ['UI.en', 'UI.ta', 'UI.si']) { const b = js.slice(js.indexOf('Object.assign(' + l)); for (const k of ['live_news', 'liveNewsSection', 'liveNewsNote', 'liveReadStory']) assert.ok(b.slice(0, b.indexOf('});')).includes(k + ':'), l + ' ' + k); }
});
test('release v47: build.json, rollback copy of v46, page embeds the News section', () => {
  const v = JSON.parse(fs.readFileSync('app/src/build.json', 'utf8')).version;
  assert.ok(v >= 47);
  assert.ok(fs.existsSync('release/index-v46.ts'));
  const html = fs.readFileSync('app/snapshots/live-v47.html', 'utf8');
  assert.ok(html.includes('liveNewsForLang'));
  assert.ok(fs.readFileSync(v > 47 ? 'release/index-v47.ts' : 'release/index.ts', 'utf8').includes(JSON.stringify(html).slice(1, 200)));
});
console.log('v47: ' + n + ' tests passed');
