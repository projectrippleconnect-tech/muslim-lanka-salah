// v29: HAC parser and nightly sync, against saved real HAC pages and a fake site (no network).
import fs from 'node:fs'; import assert from 'node:assert/strict';
import { parseBrandPage, parseListingPage, cleanText, canon, isNotFound } from './scripts/hac-sync/hac-parse.mjs';
import { runSync } from './scripts/hac-sync/sync.mjs';
let n = 0; const test = async (name, fn) => { await fn(); n++; console.log('PASS ' + name); };
const FX = name => fs.readFileSync('scripts/hac-sync/fixtures/' + name + '.html', 'utf8');
const BK = FX('burger-king'), AB = FX('aasife-biriyani'), MISSING = FX('missing');

await test('brand page: name, certified status, category, exclusions', async () => {
  const b = parseBrandPage(BK, 'burger-king');
  assert.equal(b.name, 'Burger King'); assert.equal(b.status, 'certified'); assert.equal(b.status_text, 'Halal Certified');
  assert.deepEqual(b.categories, [{ type: 'consumer', slug: 'restaurants', name: 'Restaurants' }]);
  assert.deepEqual(b.excluded, ['Soft Drinks']); assert.equal(b.source_url, 'https://www.hac.lk/en/brand/burger-king');
});
await test('brand page: 24 outlets with names, addresses and map pins', async () => {
  const b = parseBrandPage(BK, 'burger-king');
  assert.equal(b.outlets.length, 24);
  assert.deepEqual(b.outlets[0], { name: 'Burger King - Central Hospital', address: 'Central Hospital, No.114, Norris Canal Road, Colombo - 10', lat: 6.920437, lng: 79.865778 });
  assert.ok(b.outlets.every(o => o.lat > 5.9 && o.lat < 9.9 && o.lng > 79.6 && o.lng < 81.9));
  assert.equal(b.outlets.find(o => /Independent Arcade/.test(o.name)).address, "Auditor General's Building, Colombo 07."); // entity decoded
});
await test('brand page: single outlet brand, no exclusions; nothing copied but facts', async () => {
  const b = parseBrandPage(AB, 'aasife-biriyani');
  assert.equal(b.outlets.length, 1); assert.equal(b.outlets[0].address, 'No. 62, Negambo Road, Kurunegala'); assert.deepEqual(b.excluded, []);
  assert.ok(!JSON.stringify(b).includes('uploads/'), 'no logo or certificate image URLs');
});
await test('404 page and bad slugs give null', async () => {
  assert.equal(parseBrandPage(MISSING, 'bakers-fresh'), null); assert.ok(isNotFound(MISSING));
  assert.equal(parseBrandPage(BK, '../etc'), null); assert.equal(parseBrandPage('<html></html>', 'x'), null);
});
await test('status: never "certified" without that exact wording; suspended wording is cancelled', async () => {
  const swap = t => BK.replace(/<h5>Halal Certified[^<]*(<img[^>]*>)?\s*<\/h5>/, '<h5>' + t + '</h5>');
  assert.notEqual(swap('Halal Certified Pending'), BK);
  assert.equal(parseBrandPage(swap('Halal Certified Pending'), 'burger-king').status, 'unknown');
  assert.equal(parseBrandPage(swap('Suspended'), 'burger-king').status, 'cancelled');
  assert.equal(parseBrandPage(swap(''), 'burger-king').status, 'unknown');
});
await test('outlet pins outside Sri Lanka are dropped, not trusted', async () => {
  const b = parseBrandPage(BK.replace('6.920437,79.865778/@', '25.2,55.3/@'), 'burger-king');
  assert.equal(b.outlets[0].lat, null); assert.equal(b.outlets[0].lng, null);
});
await test('listing parser is tolerant and takes slug, name, company', async () => {
  const r = parseListingPage({ results: { data: [{ permalink: 'akbar', brand_name: 'Akbar', company: { company_name: 'Akbar Brothers (Pvt) Ltd' } }, { permalink: 'BAD SLUG' }, { slug: 'alli', name: 'Alli', company_name: 'Alli Company', status: 3 }], last_page: 7 } });
  assert.equal(r.lastPage, 7); assert.equal(r.items.length, 2);
  assert.deepEqual(r.items[0], { slug: 'akbar', name: 'Akbar', company: 'Akbar Brothers (Pvt) Ltd', cancelled: false });
  assert.equal(r.items[1].cancelled, true);
  assert.deepEqual(parseListingPage(null), { items: [], lastPage: 1 });
});
await test('helpers', async () => {
  assert.equal(cleanText('<b>A&amp;B</b>  &#039;x&#039;'), "A&B 'x'"); assert.equal(canon('Burger King (Items Excluded)'), 'burgerking');
});

// ---- the sync job against a fake HAC site ----
function fakeSite({ pages = {}, listing = null, failSlugs = [] } = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = String(url); calls.push({ u, init });
    if (u.endsWith('/rest/v1/rpc/hac_ingest')) { const body = JSON.parse(init.body); return new Response(JSON.stringify({ ok: true, brands: body.p_snapshot.brands.length, changes: 0 }), { status: 200 }); }
    if (u.includes('/api/get-brand-search-data')) {
      if (!listing) return new Response('no', { status: 403 });
      const body = JSON.parse(init.body); return new Response(JSON.stringify(listing(body)), { status: 200 });
    }
    if (u.endsWith('/en/certified-brands/consumer')) return new Response('<meta name="csrf-token" content="tok1234567890">', { status: 200, headers: { 'set-cookie': 'XSRF-TOKEN=abc%3D; path=/' } });
    const m = u.match(/\/en\/brand\/([a-z0-9-]+)$/);
    if (m) { if (failSlugs.includes(m[1])) return new Response('err', { status: 500 }); const h = pages[m[1]]; return h ? new Response(h, { status: 200 }) : new Response(MISSING, { status: 404 }); }
    return new Response('?', { status: 404 });
  };
  return { fetchImpl, calls };
}
const SLUGS = '/tmp/hac-test-slugs.txt';
fs.writeFileSync(SLUGS, '# test\nburger-king\naasife-biriyani\nbakers-fresh\nBAD SLUG\n');
const quiet = () => {};

await test('seed run: parses brands, reports 404s, dry run without secrets, polite and robots-safe', async () => {
  const site = fakeSite({ pages: { 'burger-king': BK, 'aasife-biriyani': AB } }); const waits = [];
  const res = await runSync({ fetchImpl: site.fetchImpl, env: {}, slugFile: SLUGS, sleep: async ms => waits.push(ms), log: quiet });
  assert.equal(res.ok, true); assert.equal(res.dryRun, true); assert.equal(res.sent, false);
  assert.equal(res.snapshot.brands.length, 2); assert.deepEqual(res.snapshot.missing, ['bakers-fresh']);
  assert.equal(res.snapshot.complete, false); assert.equal(res.snapshot.discovery, 'seed');
  assert.ok(site.calls.every(c => !c.u.includes('/api/')), 'never touches /api/ unless the owner enables discovery');
  assert.ok(site.calls.every(c => /MuslimLankaDirectory\//.test(c.init.headers['user-agent'])));
  assert.deepEqual(waits, [2500, 2500], 'waits between requests');
});
await test('with secrets it sends one snapshot to hac_ingest with the service key', async () => {
  const site = fakeSite({ pages: { 'burger-king': BK, 'aasife-biriyani': AB } });
  const res = await runSync({ fetchImpl: site.fetchImpl, env: { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc', HAC_DELAY_MS: '0' }, slugFile: SLUGS, sleep: async () => {}, log: quiet });
  assert.equal(res.ok, true); assert.equal(res.sent, true);
  const ing = site.calls.filter(c => c.u.endsWith('/rpc/hac_ingest')); assert.equal(ing.length, 1);
  assert.equal(ing[0].init.headers.authorization, 'Bearer svc');
  assert.equal(JSON.parse(ing[0].init.body).p_snapshot.format, 1);
});
await test('too many failed pages: nothing is sent, last good data stays', async () => {
  const site = fakeSite({ pages: { 'aasife-biriyani': AB }, failSlugs: ['burger-king'] });
  const res = await runSync({ fetchImpl: site.fetchImpl, env: { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc' }, slugFile: SLUGS, sleep: async () => {}, log: quiet });
  assert.equal(res.ok, false); assert.equal(res.sent, false); assert.match(res.snapshot.refused, /too many failures/);
  assert.equal(site.calls.filter(c => c.u.includes('hac_ingest')).length, 0);
});
await test('discovery mode (owner opt-in): finds new brands, adds company, a complete listing', async () => {
  const listing = body => ({ results: { data: body.type === 'consumer' ? (body.page === 1 ? [{ permalink: 'burger-king', brand_name: 'Burger King', company: { company_name: 'Softlogic Restaurant (Pvt) Ltd' } }] : [{ permalink: 'carnival', brand_name: 'Carnival', company_name: 'Zai Tun' }]) : [], last_page: 2 } });
  const site = fakeSite({ pages: { 'burger-king': BK, 'aasife-biriyani': AB, carnival: AB.replace(/Aasife Biriyani/g, 'Carnival') }, listing });
  fs.writeFileSync(SLUGS, 'aasife-biriyani\n');
  const res = await runSync({ fetchImpl: site.fetchImpl, env: { HAC_DISCOVERY: 'list', HAC_DELAY_MS: '0' }, slugFile: SLUGS, sleep: async () => {}, log: quiet });
  assert.equal(res.snapshot.discovery, 'list'); assert.equal(res.snapshot.complete, true);
  assert.deepEqual(res.snapshot.brands.map(b => b.slug).sort(), ['aasife-biriyani', 'burger-king', 'carnival']);
  assert.equal(res.snapshot.brands.find(b => b.slug === 'burger-king').company, 'Softlogic Restaurant (Pvt) Ltd');
  const post = site.calls.find(c => c.u.includes('/api/get-brand-search-data'));
  assert.equal(post.init.headers['x-csrf-token'], 'tok1234567890'); assert.equal(post.init.headers['x-xsrf-token'], 'abc=');
});
await test('discovery failure falls back to the seed list and is never "complete"', async () => {
  const site = fakeSite({ pages: { 'aasife-biriyani': AB } });
  const res = await runSync({ fetchImpl: site.fetchImpl, env: { HAC_DISCOVERY: 'list', HAC_DELAY_MS: '0' }, slugFile: SLUGS, sleep: async () => {}, log: quiet });
  assert.equal(res.snapshot.discovery, 'list_failed'); assert.equal(res.snapshot.complete, false); assert.equal(res.snapshot.brands.length, 1);
});
await test('the real seed file lists the four HAC restaurant brands', async () => {
  const s = fs.readFileSync('data/hac/brand-slugs.txt', 'utf8').split('\n').filter(l => l && !l.startsWith('#'));
  assert.deepEqual(s, ['aasife-biriyani', 'burger-king', 'caravan-fresh', 'carnival']);
});
console.log(n + ' passed');
