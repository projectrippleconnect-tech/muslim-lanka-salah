// The server's LIVE filter (liveClean in server/index.template.ts) against the feed format that the database sends.
// Added after v48: the filter still had the v44 category list and dropped News, Tax, Transport and more, and stripped
// the v46-v48 fields, while the app's own tests fed the app directly. This test reads the real server code.
import fs from 'node:fs';
import assert from 'node:assert/strict';
let n = 0; const test = (name, f) => { f(); n++; console.log('PASS ' + name); };
const src = fs.readFileSync('server/index.template.ts', 'utf8');
const grab = (start, end) => src.slice(src.indexOf(start), src.indexOf(end, src.indexOf(start)));
const code = grab('const LIVE_CATS=', 'let liveMemo=') + grab('function liveText(', 'async function liveFeed(');
const { liveClean, LIVE_CATS } = new Function(code + '\nreturn { liveClean, LIVE_CATS };')();
const mig = fs.readdirSync('supabase/migrations').filter(f => fs.readFileSync('supabase/migrations/' + f, 'utf8').includes('function private.live_categories()')).sort().pop();
const dbCats = /live_categories\(\)[\s\S]*?array\[([^\]]+)\]/.exec(fs.readFileSync('supabase/migrations/' + mig, 'utf8'))[1].match(/'([a-z]+)'/g).map(x => x.slice(1, -1));

test('server knows every category the database allows', () => assert.deepEqual([...LIVE_CATS].sort(), [...dbCats].sort()));
test('every category passes the server', () => {
  for (const c of dbCats) assert.ok(liveClean({ id: 1, c, t: { en: 'Title' }, src: 'X' }), c);
  assert.equal(liveClean({ id: 1, c: 'gossip', t: { en: 'Title' } }), null);
});
test('a news row keeps its teaser, source id and no official mark', () => {
  const o = liveClean({ id: 7, c: 'news', l: 'en', si: 'n-dailynews', x: 'The budget was passed with a majority…', t: { en: 'Parliament passes the budget' }, src: 'Daily News', u: 'https://dailynews.lk/a', at: '2026-12-11T10:00:00Z' });
  assert.equal(o.x, 'The budget was passed with a majority…'); assert.equal(o.si, 'n-dailynews'); assert.ok(!('of' in o));
});
test('an announcement keeps area, official mark, source id and "date from the notice"', () => {
  const o = liveClean({ id: 8, c: 'tax', d: ['colombo', 'atlantis'], sc: 'r', ad: 1, of: 1, si: 'ird', dl: '2026-12-15T18:29:00Z', t: { en: 'Pay by 15 Dec' }, src: 'IRD', x: 'not for announcements' });
  assert.deepEqual(o.d, ['colombo']); assert.equal(o.sc, 'r'); assert.equal(o.ad, 1); assert.equal(o.of, 1); assert.equal(o.si, 'ird'); assert.ok(!('x' in o)); assert.ok(o.dl);
});
test('bad values are dropped, not passed on', () => {
  const o = liveClean({ id: 9, c: 'jobs', si: 'IRD; drop', sc: 'r', ad: true, of: 'yes', t: { en: 'T' } });
  assert.ok(!('si' in o) && !('sc' in o) && !('ad' in o) && !('of' in o));
});
test('the server keeps 300 announcements plus 60 news', () => assert.ok(src.includes('raw.items.slice(0,400)')));
console.log('live server: ' + n + ' tests passed');
