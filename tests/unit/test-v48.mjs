// v48: feed quality and filtering. The title filters written by 20261211141903_live_feed_polish.sql, read the way the
// collector reads them (JavaScript), and the app's sort, source filter and date headings.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { categoryHint, parseWpPosts, sameHostLink } from '../../scripts/live-sync/live-parse.mjs';
import { sameSite, checkSource } from '../../scripts/live-sync/live-core.mjs';
let n = 0; const test = (name, f) => { f(); n++; console.log('PASS ' + name); };
const sql = fs.readFileSync(fs.readdirSync('supabase/migrations').filter(f => f.endsWith('_live_feed_polish.sql')).map(f => 'supabase/migrations/' + f)[0], 'utf8');
const skipOf = which => new RegExp(new RegExp("jsonb_build_object\\('skip', '([^']+)'\\) where " + which).exec(sql)[1], 'i');
const news = skipOf('category'), uni = skipOf('id in');
test('news filter drops foreign politics, sport and celebrity stories, keeps Sri Lankan news', () => {
  for (const t of ['Ukrainian general killed in Kyiv car bombing', 'MI, RCB retain top billing as IPL brand value rebounds', 'Gadi Eisenkot becomes Israel’s new prime minister', 'Campbelle cameo in vain as Pakistan clinch thriller in cricket', "Diana's iconic dress sells at New York auction"]) assert.ok(news.test(t), t);
  for (const t of ['Colombo opens two free Ayurvedic wellness centres', 'Committee approves bill to enable witness testimony through video links', 'Sri Lanka lawmakers question Finance Ministry over plan to double direct taxes', 'Navy seizes Indian fishing trawler in Sri Lankan waters']) assert.ok(!news.test(t), t);
});
test('university filter drops press releases, keeps vacancies and student notices', () => {
  for (const t of ['University of Sri Jayewardenepura Signs MoU with Sena Mills', 'USJ Leads Sri Lanka and Ranked 351–400 Globally', 'Meeting with the Pro-Vice Chancellor', 'RUSL Vice-Chancellor Participates in China–Sri Lanka Cooperation Forum', 'Establishment of Sri Lanka’s First 5-Metre Radio Telescope']) assert.ok(uni.test(t), t);
  for (const t of ['Post of Temporary Assistant Lecturer – Faculty of Arts', 'Mahapola Scholarship Application - Academic Year 2026', 'Special Holiday – Christmas 2026', 'Diploma in Food Business & Marketing', 'Walk-in Interview : Temporary Demonstrator']) assert.ok(!uni.test(t), t);
});
test('university job posts are filed under Jobs', () => {
  for (const t of ['Post of Temporary Instructor – Faculty of Nursing', 'Walk-in Interview : Temporary Assistant Lecturer', 'Internal Vacancy – Tractor Operator Gr. III', 'Faculty of Medicine – Post of Temporary Demonstrator']) assert.equal(categoryHint(t), 'jobs', t);
  assert.equal(categoryHint('Mahapola Scholarship Application'), 'education');
});

const js = fs.readFileSync('app/src/js/12-live.js', 'utf8');
test('app: sort, sources and dates-only are saved on the phone and checked when read', () => {
  assert.ok(js.includes("sort:['relevant','newest','closing'].includes(p.sort)?p.sort:'relevant'"));
  assert.ok(js.includes("srcs:Array.isArray(p.srcs)?p.srcs.filter(x=>typeof x==='string'&&/^[a-z0-9-]{2,40}$/.test(x))"));
});
test('app: every registered source has a group; news sources group as news', () => {
  const map = eval('(' + /const LIVE_SRC_GROUP=(\{[\s\S]*?\});/.exec(js)[1] + ')');
  const ids = [...sql.matchAll(/'([a-z0-9-]+)'/g)].map(m => m[1]);
  for (const id of ['acju', 'mrca', 'customs', 'ird', 'pucsl', 'uoc', 'sliate', 'cmc', 'np-council', 'dmc-weather', 'nbts']) assert.ok(map[id], id);
  const g = new Function('LIVE_SRC_GROUP', js.slice(js.indexOf('function liveSrcGroup('), js.indexOf('\n', js.indexOf('function liveSrcGroup('))) + '\nreturn liveSrcGroup;')(map);
  assert.equal(g({ si: 'n-island', c: 'news' }), 'news'); assert.equal(g({ si: 'acju', c: 'official' }), 'muslim'); assert.equal(g({ si: 'new-thing', c: 'jobs' }), 'other');
});
test('app: filter strings in three languages', () => {
  for (const l of ['UI.en', 'UI.ta', 'UI.si']) { const b = js.slice(js.indexOf('Object.assign(' + l)); for (const k of ['liveFilter', 'liveSortNewest', 'liveSortClosing', 'liveSources', 'liveToday', 'liveSG_edu', 'liveSG_news']) assert.ok(b.slice(0, b.indexOf('});')).includes(k + ':'), l + ' ' + k); }
});
test('release v48: build.json, rollback copy of v47, page embeds the filter panel', () => {
  const v = JSON.parse(fs.readFileSync('app/src/build.json', 'utf8')).version;
  assert.ok(v >= 48);
  assert.ok(fs.existsSync('release/index-v47.ts'));
  const html = fs.readFileSync('app/snapshots/live-v48.html', 'utf8');
  assert.ok(html.includes('liveFilterSheet'));
  assert.ok(fs.readFileSync(v > 48 ? 'release/index-v48.ts' : 'release/index.ts', 'utf8').includes(JSON.stringify(html).slice(1, 200)));
});
test('collector: a site may move between www and the bare domain, nowhere else', () => {
  assert.ok(sameSite('www.dailynews.lk', 'dailynews.lk') && sameSite('dailynews.lk', 'www.dailynews.lk') && sameSite('a.lk', 'a.lk'));
  assert.ok(!sameSite('dailynews.lk.evil.com', 'dailynews.lk') && !sameSite('evil.lk', 'dailynews.lk') && !sameSite('news.dailynews.lk', 'dailynews.lk'));
  assert.equal(sameHostLink('https://dailynews.lk/a', 'https://www.dailynews.lk/feed/', 'www.dailynews.lk'), 'https://dailynews.lk/a');
  assert.equal(sameHostLink('https://evil.lk/a', 'https://www.dailynews.lk/feed/', 'www.dailynews.lk'), null);
});
test('app: ranking varies the sources, but alerts and pinned items keep their place', () => {
  const src = js.slice(js.indexOf('function liveRank('), js.indexOf('function liveCountdown('));
  const liveRank = new Function('liveScore', src + '\nreturn liveRank;')((x) => x.score);
  const uni = i => ({ id: i, si: 'uoc', c: 'jobs', score: 200 - i });
  const list = [uni(1), uni(2), uni(3), uni(4), { id: 10, si: 'ird', c: 'tax', score: 150 }, { id: 11, si: 'acju', c: 'official', score: 140 }, { id: 12, si: 'dmc-weather', c: 'alerts', score: 120 }];
  const order = liveRank(list, []).map(x => x.id);
  assert.deepEqual(order.slice(0, 3), [1, 10, 11], 'three sources at the top, not three posts from one university');
  assert.ok(order.indexOf(2) < order.indexOf(3) && order.indexOf(3) < order.indexOf(4), 'repeats keep their own order');
  assert.ok(order.indexOf(12) < order.indexOf(4), 'an alert is never pushed under repeats');
});
console.log('v48: ' + n + ' tests passed');
