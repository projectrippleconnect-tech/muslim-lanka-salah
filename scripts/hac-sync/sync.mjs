#!/usr/bin/env node
// Nightly HAC directory sync (GitHub Actions: .github/workflows/hac-sync.yml).
//
// 1. Read the brand slugs in data/hac/brand-slugs.txt.
// 2. Optional, only when the owner sets HAC_DISCOVERY=list: also read HAC's own brand listing
//    (the request the public "Certified Brands" page makes) to find new and cancelled brands.
//    Off by default, because HAC's robots.txt asks automated tools to stay out of /api/.
// 3. Fetch each public brand page (allowed by robots.txt), slowly, and parse the facts.
// 4. Send one snapshot to Supabase (RPC hac_ingest). The database compares it with the last good
//    snapshot, records every change and refuses a snapshot that looks broken.
//
// Without SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY it is a dry run: the snapshot is written to
// HAC_OUT (default hac-snapshot.json) and nothing is sent.
import fs from 'node:fs';
import { parseBrandPage, parseListingPage, normSlug, isNotFound } from './hac-parse.mjs';

const BASE = 'https://www.hac.lk';
const UA = 'MuslimLankaDirectory/1.0 (+https://muslim-lanka-live.vercel.app; nightly, 1 request every few seconds)';

export async function runSync({
  fetchImpl = fetch, env = process.env, sleep = ms => new Promise(r => setTimeout(r, ms)),
  slugFile = 'data/hac/brand-slugs.txt', log = console.log,
} = {}) {
  const delay = Math.max(0, Number(env.HAC_DELAY_MS ?? 2500));
  const discovery = env.HAC_DISCOVERY === 'list';
  const maxBrands = Math.min(5000, Math.max(1, Number(env.HAC_MAX_BRANDS ?? 3000)));
  const started = new Date().toISOString();
  const errors = [];
  let requests = 0;

  async function get(path, init = {}) {
    if (requests > 0) await sleep(delay);
    requests++;
    const r = await fetchImpl(BASE + path, { ...init, headers: { 'user-agent': UA, accept: 'text/html,application/json', ...(init.headers || {}) }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    return r;
  }

  // ---- slugs ----
  const seeds = fs.existsSync(slugFile) ? fs.readFileSync(slugFile, 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(normSlug).filter(Boolean) : [];
  const listed = new Map(); // slug -> {company, cancelled}
  let discoveryOk = false;
  if (discovery) {
    try {
      // The listing endpoint wants the site's session cookie and CSRF token, like the page itself.
      const page = await get('/en/certified-brands/consumer');
      const html = await page.text();
      const token = (html.match(/<meta name="csrf-token" content="([^"]{10,200})"/i) || [])[1] || '';
      const cookies = (page.headers.getSetCookie?.() || [page.headers.get('set-cookie') || '']).map(c => c.split(';')[0]).filter(Boolean).join('; ');
      const xsrf = decodeURIComponent((cookies.match(/XSRF-TOKEN=([^;]+)/) || [])[1] || '');
      for (const type of ['consumer', 'industrial']) {
        for (let pageNo = 1, last = 1; pageNo <= last && pageNo <= 200; pageNo++) {
          const r = await get('/api/get-brand-search-data', { method: 'POST', headers: { 'content-type': 'application/json', 'x-requested-with': 'XMLHttpRequest', 'x-csrf-token': token, 'x-xsrf-token': xsrf, cookie: cookies, referer: BASE + '/en/certified-brands/' + type }, body: JSON.stringify({ page: pageNo, lang: 'en', type }) });
          if (!r.ok) throw Error('listing HTTP ' + r.status);
          const { items, lastPage } = parseListingPage(await r.json());
          last = lastPage;
          for (const it of items) if (!listed.has(it.slug)) listed.set(it.slug, it);
        }
      }
      discoveryOk = listed.size > 0;
      if (!discoveryOk) errors.push('discovery returned no brands');
    } catch (e) { errors.push('discovery failed: ' + e.message); }
  }
  const slugs = [...new Set([...seeds, ...listed.keys()])].slice(0, maxBrands);

  // ---- brand pages ----
  const brands = [];
  const missing = [];
  let failed = 0;
  for (const slug of slugs) {
    try {
      const r = await get('/en/brand/' + slug);
      const html = await r.text();
      if (isNotFound(html, r.status)) { missing.push(slug); continue; }
      if (!r.ok) throw Error('HTTP ' + r.status);
      const b = parseBrandPage(html, slug);
      if (!b) throw Error('not a brand page');
      const meta = listed.get(slug);
      if (meta?.company) b.company = meta.company;
      if (meta?.cancelled && b.status === 'certified') b.status = 'unknown'; // the two sources disagree: never claim certified
      brands.push(b);
    } catch (e) { failed++; if (errors.length < 50) errors.push(slug + ': ' + e.message); }
  }

  const snapshot = {
    format: 1,
    source: BASE,
    started_at: started,
    finished_at: new Date().toISOString(),
    complete: discovery && discoveryOk && failed === 0, // only a complete listing may mark brands as no longer listed
    discovery: discovery ? (discoveryOk ? 'list' : 'list_failed') : 'seed',
    requested: slugs.length,
    failed,
    missing,
    brands,
    errors,
  };
  log(`HAC sync: ${brands.length} brands parsed, ${missing.length} no longer on HAC, ${failed} failed, ${requests} requests (${snapshot.discovery}).`);

  // A run with many failures is not sent at all; the database keeps the last good data.
  const failRatio = slugs.length ? failed / slugs.length : 1;
  if (!brands.length || failRatio > 0.1) {
    snapshot.refused = 'too many failures (' + failed + '/' + slugs.length + ')';
    return { snapshot, sent: false, ok: false };
  }

  const url = env.SUPABASE_URL, key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { snapshot, sent: false, ok: true, dryRun: true };
  const r = await fetchImpl(new URL('/rest/v1/rpc/hac_ingest', url), {
    method: 'POST', headers: { apikey: key, authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify({ p_snapshot: snapshot }), signal: AbortSignal.timeout(30000),
  });
  const text = await r.text();
  let result = null; try { result = JSON.parse(text); } catch {}
  if (!r.ok) return { snapshot, sent: true, ok: false, error: 'ingest HTTP ' + r.status + ' ' + text.slice(0, 300) };
  return { snapshot, sent: true, ok: result?.ok === true, result };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const out = process.env.HAC_OUT || 'hac-snapshot.json';
  const res = await runSync();
  fs.writeFileSync(out, JSON.stringify(res.snapshot, null, 1));
  const lines = [
    '## HAC directory sync', '',
    `- Brands parsed: **${res.snapshot.brands.length}** of ${res.snapshot.requested} (${res.snapshot.discovery})`,
    `- No longer on HAC: ${res.snapshot.missing.length ? res.snapshot.missing.join(', ') : 'none'}`,
    `- Failed: ${res.snapshot.failed}`,
    res.dryRun ? '- Dry run: Supabase secrets not set, nothing sent.' : res.sent ? `- Sent to Supabase: ${res.ok ? 'accepted' : 'refused'} ${JSON.stringify(res.result ?? res.error ?? '')}` : `- Not sent: ${res.snapshot.refused}`,
  ];
  if (res.snapshot.errors.length) lines.push('', '<details><summary>Errors</summary>', '', ...res.snapshot.errors.map(e => '- ' + e), '', '</details>');
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  console.log(lines.join('\n'));
  process.exit(res.ok ? 0 : 1);
}
