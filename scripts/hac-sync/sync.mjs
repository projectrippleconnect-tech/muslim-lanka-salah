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
import { runSync as runCore, runListingSync, memoryStore, ingestSnapshot } from './hac-core.mjs';

// HAC_DISCOVERY=list (owner decision 2026-12-06): the full list from HAC's listing, in one go.
// Otherwise: only the brand pages named in data/hac/brand-slugs.txt.
export async function runSync(opts = {}) {
  const env = opts.env ?? process.env;
  if (env.HAC_DISCOVERY === 'list') {
    const res = await runListingSync({ fetchImpl: opts.fetchImpl, sleep: opts.sleep, store: memoryStore(), delay: Number(env.HAC_DELAY_MS ?? 2000), log: opts.log ?? console.log });
    if (!res.done) {
      const snapshot = { format: 1, discovery: 'list_failed', requested: 0, failed: 1, missing: [], brands: [], errors: [res.error || 'incomplete'], refused: res.error || 'incomplete' };
      return { snapshot, sent: false, ok: false };
    }
    return ingestSnapshot({ fetchImpl: opts.fetchImpl, env, snapshot: res.snapshot });
  }
  return runCore({ readFile: f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '', env, ...opts });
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
