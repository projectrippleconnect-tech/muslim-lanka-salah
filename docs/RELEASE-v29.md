# Release v29: Discover = HAC directory (More merged in)

| Piece | Source | Target | Status |
|---|---|---|---|
| Database | `supabase/migrations/20261206071551_hac_directory.sql` | project `tkcgbjttebqqgwdmzzhm` | ✅ applied 2026-12-06 (owner approved; server md5 = file md5 `331fb903…`) |
| Web app + API | `release/index.ts` (v29, PR #22, branch `claude/v29-discover-hac`) | Edge Function `muslim-lanka-combined-stage` | ✅ function version 25, deployed 2026-12-06 by `deploy-stage.yml` |
| Nightly sync | `supabase/functions/muslim-lanka-hac-sync` + `20261206080958_hac_sync_schedule.sql` | Supabase (Edge Function + pg_cron, 02:45 Colombo) | ✅ deployed 2026-12-06; first sync accepted (4 brands, 107 outlets) |
| Bridge | unchanged (v11) | Vercel | no change |
| Production | `release/index.ts` | `muslim-lanka-web` | ⬜ needs the owner's written approval after stage checks |

## 1. Stage (approved)

Deploy `release/index.ts` from the head of `claude/v29-discover-hac` to `muslim-lanka-combined-stage`, with `verify_jwt: false` and entrypoint `index.ts`. Transfer it straight from GitHub; don't edit it.

- **Automated:** `.github/workflows/deploy-stage.yml`. Once the owner has added the repository secret `SUPABASE_ACCESS_TOKEN` (a Supabase personal access token), pushing the commit to the branch `claude/stage-deploy` (or a tag `stage-*`) deploys it to stage only. The workflow can't touch production.
- **By hand:** ChatGPT, as for v23–v28.

SHA-256 of `release/index.ts` (v29): `91fe228f58fff207014e255371ed659878dbe3361d165cd1219323b2ef308b52`

Checks on stage:

1. `?api=hac` returns 200 `{"format":1,"brands":[...]}`. The list is empty (`brands: []`) until the first sync has run.
2. The app has three tabs (Today, Nearby, Discover). Discover shows the actions, the search box, the HAC links and "Your space". The reminders, timetable and language buttons open their sheets.
3. `?api=settings`, `?api=status`, `?api=mosques` and `?api=mosque-photo` behave as on v28.
4. After the first sync (step 2): searching "burger" shows Burger King with 24 outlets. "Restaurants near me" lists outlets nearest first.

## 2. First sync (done 2026-12-06, from Supabase; GitHub variant below is optional)

GitHub → Settings → Secrets and variables → Actions: variable `SUPABASE_URL=https://tkcgbjttebqqgwdmzzhm.supabase.co` and secret `SUPABASE_SERVICE_ROLE_KEY`. Then Actions → "HAC directory sync" → Run workflow. On the PR branch this needs the workflow on `main`, so it runs after the merge. The run summary should say "Sent to Supabase: accepted". Optional: `HAC_DISCOVERY=list` (see `docs/HAC-SYNC.md`).

## 3. Production (owner's written approval)

Deploy the same `release/index.ts` to `muslim-lanka-web`. Verify the same checks, record the deployment IDs in `CHANGELOG.md` and tag `v29`.

**Rollback:** redeploy `release/index-v28.ts` (or `release/index-v27.ts`, the live version before v28). The migration can stay: older versions never call it.
