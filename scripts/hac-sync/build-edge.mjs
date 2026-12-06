// Generates supabase/functions/muslim-lanka-hac-sync/index.ts from the tested sync modules, so the
// Supabase-hosted nightly sync and the GitHub job run exactly the same code. Run after any change:
//   node scripts/hac-sync/build-edge.mjs
import fs from 'node:fs';
const strip = s => s.replace(/^import .*$/gm, '').replace(/^export /gm, '');
const parse = strip(fs.readFileSync('scripts/hac-sync/hac-parse.mjs', 'utf8'));
const core = strip(fs.readFileSync('scripts/hac-sync/hac-core.mjs', 'utf8'));
const handler = `
// ---- Supabase Edge Function wrapper: full HAC list in batches (owner decision 2026-12-06) ----
// pg_cron calls this every 5 minutes in a nightly window (migration ..._hac_listing_batches.sql). Each call takes
// a lock, fetches up to 35 listing pages (2 s apart) and saves them in hac_listing_stage; the call that
// finishes the list sends one snapshot to hac_ingest. A new run starts only if the last accepted full-list run
// is more than 20 hours old (an incomplete run retries in the next window), and only an authenticated scheduler may call it. The service key remains server-only.
const BUDGET = 35, DELAY = 2000; // ~160 pages per full run, about 5 calls
function reply(body, status = 200) { return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } }); }
function rest(url, key) {
  const call = async (path, init = {}) => {
    const r = await fetch(new URL(path, url), { ...init, headers: { apikey: key, authorization: 'Bearer ' + key, 'content-type': 'application/json', ...(init.headers || {}) }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw Error(path.split('?')[0] + ' ' + r.status);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  const store = {
    async currentRun() {
      const rows = await call('/rest/v1/hac_listing_stage?select=run_key&order=run_key.desc&limit=1');
      const k = rows?.[0]?.run_key || null;
      if (k && Date.now() - Date.parse(k) > 12 * 3600000) { await store.clear(); return null; }
      return k;
    },
    async startRun() { await store.clear(); },
    async getPages(runKey) { return (await call('/rest/v1/hac_listing_stage?select=kind,page,last_page,total,brands&run_key=eq.' + encodeURIComponent(runKey))) || []; },
    async savePage(row) { await call('/rest/v1/hac_listing_stage', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(row) }); },
    async clear() { await call('/rest/v1/hac_listing_stage?run_key=neq.__none__', { method: 'DELETE', headers: { prefer: 'return=minimal' } }); },
  };
  return { call, store };
}
async function batch(url, key) {
  const { call, store } = rest(url, key);
  if (await call('/rest/v1/rpc/hac_sync_try_lock', { method: 'POST', body: JSON.stringify({ p_seconds: 170 }) }) !== true) return { status: 'busy' };
  try {
    if (!(await store.currentRun())) {
      const last = await call('/rest/v1/hac_sync_runs?select=received_at&accepted=eq.true&discovery=eq.list&complete=eq.true&order=received_at.desc&limit=1');
      const t = Date.parse(last?.[0]?.received_at || '');
      if (Number.isFinite(t) && Date.now() - t < 20 * 3600000) return { status: 'skipped', reason: 'full list synced within the last 20 hours' };
    }
    const res = await runListingSync({ store, budget: BUDGET, delay: DELAY });
    if (!res.done) return { status: res.error ? 'error' : 'in progress', pending: res.pending ?? null, error: res.error ?? null };
    const sent = await ingestSnapshot({ env: { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key }, snapshot: res.snapshot });
    await store.clear();
    return { status: sent.ok ? 'synced' : 'refused', brands: res.snapshot.brands.length, complete: res.snapshot.complete, result: sent.result ?? sent.error ?? null };
  } finally {
    try { await call('/rest/v1/rpc/hac_sync_unlock', { method: 'POST', body: '{}' }); } catch {}
  }
}
// Dedicated 256-bit hex credential; never use a public/publishable key or a service-role key as this token.
function authorizedScheduler(req) {
  const expected = Deno.env.get('HAC_SYNC_SECRET') || '';
  const supplied = req.headers.get('x-ml-hac-sync-secret') || '';
  if (!/^[a-f0-9]{64}$/.test(expected) || !/^[a-f0-9]{64}$/.test(supplied)) return false;
  let mismatch = 0;
  for (let i = 0; i < 64; i++) mismatch |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
  return mismatch === 0;
}
Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply({ error: 'method not allowed' }, 405);
  if (!authorizedScheduler(req)) return reply({ error: 'unauthorized' }, 401);
  const url = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return reply({ error: 'not configured' }, 500);
  const job = batch(url, key).then(r => { console.log('hac sync', JSON.stringify(r)); return r; }, e => { console.error('hac sync failed', String(e && e.message || e)); return { status: 'error', error: String(e && e.message || e) }; });
  const rt = globalThis.EdgeRuntime;
  if (rt && typeof rt.waitUntil === 'function' && new URL(req.url).searchParams.get('wait') !== '1') { rt.waitUntil(job); return reply({ status: 'started' }, 202); }
  return reply(await job);
});
`;
const out = '// GENERATED by scripts/hac-sync/build-edge.mjs from hac-parse.mjs and hac-core.mjs. Do not edit by hand.\n' + parse + '\n' + core + handler;
fs.mkdirSync('supabase/functions/muslim-lanka-hac-sync', { recursive: true });
fs.writeFileSync('supabase/functions/muslim-lanka-hac-sync/index.ts', out);
console.log('written supabase/functions/muslim-lanka-hac-sync/index.ts', out.length, 'bytes');
