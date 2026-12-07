// Generates supabase/functions/muslim-lanka-qa-sync/index.ts from the tested modules, so the deployed
// function runs exactly the tested code. Run after any change:  node scripts/qa-sync/build-edge.mjs
import fs from 'node:fs';
const strip = s => s.replace(/^import .*$/gm, '').replace(/^export /gm, '');
const parse = strip(fs.readFileSync('scripts/qa-sync/qa-parse.mjs', 'utf8'));
const core = strip(fs.readFileSync('scripts/qa-sync/qa-core.mjs', 'utf8'));
const handler = `
// ---- Supabase Edge Function wrapper (Ask a Scholar, v37) ----
// pg_cron calls this every 5 minutes in a nightly window (migration ..._qa_sync_schedule.sql). Each call takes a
// lock, fetches up to 35 islamqa.info topic pages (2 s apart) and saves them in qa_sync_stage; the call that
// finishes the walk sends one snapshot to qa_ingest. A new run starts only when the last accepted run is
// more than 6 days old, so extra calls are harmless. ?dry=1&wait=1 reads two pages and returns what was parsed,
// without writing anything. The service key comes from Supabase itself.
const BUDGET = 35, DELAY = 2000, EVERY_DAYS = 6;
function reply(body, status = 200) { return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } }); }
function rest(url, key) {
  const call = async (path, init = {}) => {
    const r = await fetch(new URL(path, url), { ...init, headers: { apikey: key, authorization: 'Bearer ' + key, 'content-type': 'application/json', ...(init.headers || {}) }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw Error(path.split('?')[0] + ' ' + r.status);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  const clear = () => call('/rest/v1/qa_sync_stage?run_key=neq.__none__', { method: 'DELETE', headers: { prefer: 'return=minimal' } });
  const store = {
    async currentRun() {
      const rows = await call('/rest/v1/qa_sync_stage?select=run_key&order=run_key.asc&limit=1');
      const k = rows?.[0]?.run_key || null;
      if (k && Date.now() - Date.parse(k) > 6 * 86400000) { await clear(); return null; }
      return k;
    },
    async getRows(runKey) { // PostgREST returns at most 1000 rows per request: read on until a page comes back empty
      const out = [];
      for (let offset = 0; offset < 20000;) {
        const rows = (await call('/rest/v1/qa_sync_stage?select=category_id,page,ok,attempts,data&order=fetched_at.asc,category_id.asc,page.asc&limit=1000&offset=' + offset + '&run_key=eq.' + encodeURIComponent(runKey))) || [];
        if (!rows.length) break;
        out.push(...rows); offset += rows.length;
      }
      return out;
    },
    async saveRow(row) { await call('/rest/v1/qa_sync_stage', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ ...row, fetched_at: new Date().toISOString() }) }); },
    clear,
  };
  return { call, store };
}
async function batch(url, key, dry) {
  const { call, store } = rest(url, key);
  if (await call('/rest/v1/rpc/qa_sync_try_lock', { method: 'POST', body: JSON.stringify({ p_seconds: 170 }) }) !== true) return { status: 'busy' };
  try {
    if (dry) return { status: 'dry run', parsed: await dryRun({ delay: DELAY }) };
    let runKey = await store.currentRun();
    if (!runKey) {
      const last = await call('/rest/v1/qa_sync_runs?select=received_at&accepted=eq.true&order=received_at.desc&limit=1');
      const t = Date.parse(last?.[0]?.received_at || '');
      if (Number.isFinite(t) && Date.now() - t < EVERY_DAYS * 86400000) return { status: 'skipped', reason: 'index synced within the last ' + EVERY_DAYS + ' days' };
      runKey = new Date().toISOString();
    }
    const res = await runBatch({ store, runKey, budget: BUDGET, delay: DELAY });
    if (!res.done) return { status: 'in progress', fetched: res.fetched, failed: res.failed, pending: res.pending };
    const snapshot = assemble(res.rows);
    if (snapshot.refused) { await store.clear(); return { status: 'refused', reason: snapshot.refused, pages: snapshot.pages }; }
    const sent = await ingestSnapshot({ url, key, snapshot });
    // Keep the fetched pages if the database could not be reached or errored, so the next call retries the save
    // without reading islamqa.info again; clear them once the database has answered (accepted or refused).
    if (sent.result) await store.clear();
    return { status: sent.ok ? 'synced' : 'refused', complete: snapshot.complete, categories: snapshot.categories.length, questions: snapshot.questions.length, result: sent.result ?? sent.error ?? null };
  } finally {
    try { await call('/rest/v1/rpc/qa_sync_unlock', { method: 'POST', body: '{}' }); } catch {}
  }
}
Deno.serve(async (req) => {
  if (req.method !== 'GET' && req.method !== 'POST') return reply({ error: 'method not allowed' }, 405);
  const url = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return reply({ error: 'not configured' }, 500);
  const q = new URL(req.url).searchParams, dry = q.get('dry') === '1';
  const job = batch(url, key, dry).then(r => { console.log('qa sync', JSON.stringify(r).slice(0, 2000)); return r; }, e => { console.error('qa sync failed', String(e && e.message || e)); return { status: 'error', error: String(e && e.message || e) }; });
  const rt = globalThis.EdgeRuntime;
  if (rt && typeof rt.waitUntil === 'function' && q.get('wait') !== '1') { rt.waitUntil(job); return reply({ status: 'started' }, 202); }
  return reply(await job);
});
`;
const out = `// GENERATED by scripts/qa-sync/build-edge.mjs from scripts/qa-sync/qa-parse.mjs and qa-core.mjs. Do not edit by hand.
// Supabase Edge Function muslim-lanka-qa-sync: weekly index of islamqa.info's English topic tree (links only).
${parse}
${core}
${handler}`;
fs.mkdirSync('supabase/functions/muslim-lanka-qa-sync', { recursive: true });
const target = 'supabase/functions/muslim-lanka-qa-sync/index.ts';
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  if (cur !== out) { console.error(target + ' is out of date: run node scripts/qa-sync/build-edge.mjs'); process.exit(1); }
  console.log(target + ' is up to date');
} else { fs.writeFileSync(target, out); console.log('wrote ' + target); }
