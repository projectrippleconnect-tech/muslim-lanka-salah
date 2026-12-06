// v29: HAC parser and nightly sync, against saved real HAC pages and a fake site (no network).
import fs from 'node:fs'; import assert from 'node:assert/strict';
import { parseBrandPage, parseListingPage, cleanText, canon, isNotFound, listingItemToBrand } from '../../scripts/hac-sync/hac-parse.mjs';
import { runListingSync, memoryStore } from '../../scripts/hac-sync/hac-core.mjs';
import { runSync } from '../../scripts/hac-sync/sync.mjs';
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
// Listing items shaped like HAC's real reply (2026-12-06).
const item = (i, extra = {}) => ({ id: i, name: 'Brand ' + i, permalink: 'brand-' + i, status: 1, excludes: null, company: { company_name: 'Co ' + i },
  brand_categories: [{ category: i % 2 ? 'Tea' : 'Biscuits', permalink: i % 2 ? 'tea' : 'biscuits', category_types: [{ type_name: 'Consumer' }], parent: null }],
  locations: i === 1 ? [{ name: 'Outlet 1', location: 'Galle Rd, Colombo', lat: '6.9', lng: '79.85' }] : [], ...extra });
function listingSite({ all = 60, cancelled = 6, failAt = null, shrink = false, skipInAll = null } = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = String(url); calls.push({ u, init });
    if (u.endsWith('/rest/v1/rpc/hac_ingest')) { const b = JSON.parse(init.body); return new Response(JSON.stringify({ ok: true, brands: b.p_snapshot.brands.length, changes: 0 }), { status: 200 }); }
    if (u.endsWith('/en/certified-brands/consumer')) return new Response('<meta name="csrf-token" content="tok1234567890">', { status: 200, headers: { 'set-cookie': 'XSRF-TOKEN=abc%3D; path=/' } });
    if (u.includes('/api/get-brand-search-data')) {
      const body = JSON.parse(init.body); if (failAt && body.page === failAt) return new Response('busy', { status: 503 });
      const isC = body.status === 2, per = 4;
      let pool = Array.from({ length: isC ? cancelled : all }, (_, k) => isC ? 1000 + k : k + 1);
      if (!isC && body.type === 1) pool = pool.filter(i => i % 2 === 1); else if (!isC && body.type === 2) pool = pool.filter(i => i % 2 === 0);
      const n = pool.length, last = Math.max(1, Math.ceil(n / per));
      const ids = pool.slice((body.page - 1) * per, body.page * per);
      const data = ids.filter(i => !(shrink && i === 7) && !(skipInAll === i && !body.type && !isC)).map(i => isC ? item(i, { status: 3, name: 'Gone ' + i, permalink: 'gone-' + i }) : item(i, i === 2 ? { excludes: '<ol><li>Soft Drinks</li></ol>' } : {}));
      return new Response(JSON.stringify({ results: { data, last_page: last, total: n, per_page: per, current_page: body.page } }), { status: 200 });
    }
    return new Response('?', { status: 404 });
  };
  return { fetchImpl, calls };
}
await test('listing item -> brand: status, company, categories, outlets, exclusions; no images', async () => {
  const b = listingItemToBrand(item(2, { excludes: '<ol><li>Soft Drinks</li><li>Pepsi</li></ol>' }));
  assert.equal(b.status, 'certified'); assert.equal(b.company, 'Co 2'); assert.deepEqual(b.excluded, ['Soft Drinks', 'Pepsi']);
  assert.deepEqual(b.categories, [{ type: 'consumer', slug: 'biscuits', name: 'Biscuits' }]);
  assert.equal(listingItemToBrand(item(3, { status: 3 })).status, 'cancelled'); assert.equal(listingItemToBrand(item(3, { status: 9 })).status, 'unknown');
  assert.deepEqual(listingItemToBrand(item(1)).outlets, [{ name: 'Outlet 1', address: 'Galle Rd, Colombo', lat: 6.9, lng: 79.85 }]);
  assert.equal(listingItemToBrand({ name: 'x', permalink: 'BAD SLUG' }), null);
  assert.ok(!JSON.stringify(listingItemToBrand({ ...item(4), image_url: 'https://www.hac.lk/uploads/x.png' })).includes('uploads'));
});
await test('full list in one go (CLI): every brand, cancelled list wins, complete, sent once', async () => {
  const site = listingSite();
  const res = await runSync({ fetchImpl: site.fetchImpl, env: { HAC_DISCOVERY: 'list', HAC_DELAY_MS: '0', SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc' }, sleep: async () => {}, log: quiet });
  assert.equal(res.ok, true); assert.equal(res.snapshot.discovery, 'list'); assert.equal(res.snapshot.complete, true);
  assert.equal(res.snapshot.brands.length, 66); assert.equal(res.snapshot.brands.filter(b => b.status === 'cancelled').length, 6);
  assert.equal(site.calls.filter(c => c.u.includes('/api/')).length, 15 + 2);
  const post = site.calls.find(c => c.u.includes('/api/')); assert.equal(post.init.headers['x-csrf-token'], 'tok1234567890'); assert.equal(post.init.headers['x-xsrf-token'], 'abc=');
  assert.equal(site.calls.filter(c => c.u.endsWith('/rpc/hac_ingest')).length, 1);
});
await test('batched (Supabase function): progress is kept between calls and the last call assembles', async () => {
  const site = listingSite(); const store = memoryStore(); let r, calls = 0;
  do { r = await runListingSync({ fetchImpl: site.fetchImpl, store, budget: 5, delay: 0, sleep: async () => {} }); calls++; } while (!r.done && calls < 20);
  assert.equal(r.done, true); assert.equal(r.snapshot.brands.length, 66); assert.equal(r.snapshot.complete, true); assert.ok(calls >= 4, calls);
  assert.equal(site.calls.filter(c => c.u.includes('/api/')).length, 17, 'no page fetched twice');
});
await test('a failed page stops the batch without losing progress; the next call resumes', async () => {
  const store = memoryStore(); const bad = listingSite({ failAt: 3 });
  const r1 = await runListingSync({ fetchImpl: bad.fetchImpl, store, delay: 0, sleep: async () => {} });
  assert.equal(r1.done, false); assert.match(r1.error, /HTTP 503/);
  const r2 = await runListingSync({ fetchImpl: listingSite().fetchImpl, store, delay: 0, sleep: async () => {} });
  assert.equal(r2.done, true); assert.equal(r2.snapshot.brands.length, 66);
});
await test('fewer brands than HAC reported: not complete, so nothing can be delisted', async () => {
  const r = await runListingSync({ fetchImpl: listingSite({ shrink: true }).fetchImpl, store: memoryStore(), delay: 0, sleep: async () => {} });
  assert.equal(r.done, true); assert.equal(r.snapshot.complete, false); assert.match(r.snapshot.errors[0], /fewer brands/);
});
await test('HAC counting a brand twice (duplicate rows) is still complete: every row arrived', async () => {
  const dup = listingSite(); const f = async (url, init = {}) => {
    const r = await dup.fetchImpl(url, init);
    if (!String(url).includes('/api/')) return r;
    const j = await r.json(); const b = JSON.parse(init.body);
    if (!b.status && b.page === 2) j.results.data[1] = j.results.data[0]; // a repeated row, as HAC does
    return new Response(JSON.stringify(j), { status: 200 });
  };
  const r = await runListingSync({ fetchImpl: f, store: memoryStore(), delay: 0, sleep: async () => {} });
  assert.equal(r.done, true); assert.equal(r.snapshot.complete, true); assert.equal(r.snapshot.brands.length, 65);
});
await test('company: names only, from HAC\'s list of company records', async () => {
  const b = listingItemToBrand({ ...item(5), company: [{ name: 'Akbar Brothers (Pvt) Ltd', email: 'x@y.lk', phone: '011' }, { name: 'Akbar Brothers (Pvt) Ltd' }] });
  assert.equal(b.company, 'Akbar Brothers (Pvt) Ltd'); assert.ok(!JSON.stringify(b).includes('x@y.lk'));
});
await test('a listing that suddenly reports almost nothing is refused', async () => {
  const r = await runListingSync({ fetchImpl: listingSite({ all: 8 }).fetchImpl, store: memoryStore(), delay: 0, sleep: async () => {} });
  assert.equal(r.done, false); assert.match(r.error, /refusing/);
});
await test('the real seed file lists the four HAC restaurant brands', async () => {
  const s = fs.readFileSync('data/hac/brand-slugs.txt', 'utf8').split('\n').filter(l => l && !l.startsWith('#'));
  assert.deepEqual(s, ['aasife-biriyani', 'burger-king', 'caravan-fresh', 'carnival']);
});
console.log(n + ' passed');
