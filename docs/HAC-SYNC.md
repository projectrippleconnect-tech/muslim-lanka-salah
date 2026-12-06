# HAC directory sync

Owner decision (2026-12-06): Muslim Lanka mirrors the public website of the Halal Assessment Council, **https://www.hac.lk**. A job runs once a night and copies the facts into Supabase. The app's Discover tab shows them in a clearer layout, with a link back to HAC on every entry.

## What is copied

From each brand page (`https://www.hac.lk/en/brand/<slug>`):

- brand name and status. "Certified" is recorded only when the page says exactly "Halal Certified". Suspended, cancelled or withdrawn wording counts as cancelled. Anything else is "unclear".
- HAC categories
- restaurant and shop outlets: name, address and the map pin HAC publishes. Pins outside Sri Lanka are dropped.
- excluded items, for example "Soft Drinks" at Burger King

Logos, certificate images and HAC's own text are not copied.

## How the job works

The nightly job runs **inside Supabase**: `pg_cron` (job `hac-directory-sync`, migration `20261206080958_hac_sync_schedule.sql`) calls the Edge Function `muslim-lanka-hac-sync` every night at 02:45 Colombo time. The function gets the database key from Supabase itself, so no secret is stored anywhere else. It runs at most once every 20 hours, whoever calls it. To run it by hand after 20 hours, open `https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-hac-sync`.

The function is generated from the same tested code as the GitHub job (`node scripts/hac-sync/build-edge.mjs`; `tests/unit/test-hac-edge.mjs` fails if it's out of date). It's deployed by pushing to `claude/deploy-hac-sync`. `.github/workflows/hac-sync.yml` is now a manual backup, and the place to run `HAC_DISCOVERY=list`, which takes too long for an Edge Function.

1. It reads the brand slugs in `data/hac/brand-slugs.txt`.
2. It fetches each brand page, waiting 2.5 seconds between requests and identifying itself with a contact URL. Brand pages are allowed by HAC's `robots.txt`.
3. It sends one snapshot to the database function `hac_ingest`. The function compares the snapshot with the last good copy, records every change in `hac_changes` (added, cancelled, renamed, outlets changed, exclusions, removed) and applies it.
4. **Safety checks.** If more than 10% of the pages fail, nothing is sent. The database also refuses a snapshot when a complete listing is 20% smaller than the mirror, or when more than 30% of certified brands would lose that status at once. Both usually mean HAC redesigned its site or had an outage. The app then keeps the last good copy and the job is marked failed in GitHub.
5. A brand page that answers "not found" marks that brand as "no longer listed by HAC".

## Full list (owner decision, 2026-12-06)

The owner chose to mirror HAC's **full** list. That uses HAC's own listing, the request their public "Certified Brands" page makes (`POST /api/get-brand-search-data`, 4 brands per page). It goes against the `/api/` line in HAC's robots.txt; that was the owner's call. One listing reply already holds every fact the app needs (name, status, categories, excluded items, outlets with coordinates), so no brand page is fetched.

- The Supabase function works in **batches** because a function may only run about 150 seconds. pg_cron calls it every 5 minutes from 02:30 to 04:25 Colombo time. Each call fetches up to 35 pages, 2 seconds apart, and saves them in `hac_listing_stage`. The call that fetches the last page sends one snapshot to `hac_ingest` and clears the saved pages. A lock (`hac_sync_try_lock`) stops two calls overlapping. A full run reads every brand and the cancelled list: about 160 pages, roughly 5 calls. HAC's totals count some brands twice, so a run is "complete" when every page and row arrived (2026-12-06: 625 unique brands, 592 certified and 33 cancelled, from 606 + 33 rows). An incomplete run retries in the next window. After that, calls skip without touching HAC until 20 hours have passed.
- A snapshot counts as **complete**, and may therefore remove brands, only when it holds at least as many brands as HAC reported in total. Otherwise brands are added and updated, but none are removed.
- `data/hac/brand-slugs.txt` and the brand-page parser remain for the GitHub backup job without `HAC_DISCOVERY=list`.

## Setup

Done on 2026-12-06: migration applied, sync function deployed, nightly schedule on, first sync accepted (4 brands, 107 outlets). The steps below are only needed for the GitHub backup job.

### GitHub backup job (optional)

1. ✅ **Migration applied 2026-12-06** (`supabase/migrations/20261206071551_hac_directory.sql`, owner approved). It creates `hac_brands`, `hac_outlets`, `hac_changes`, `hac_sync_runs`, `hac_ingest` (service role only) and `hac_directory_public` (read-only for the app). It's tested by `scripts/db-test.sh` (39 checks).
2. **GitHub → Settings → Secrets and variables → Actions:**
   - Variable `SUPABASE_URL` = `https://tkcgbjttebqqgwdmzzhm.supabase.co`
   - Secret `SUPABASE_SERVICE_ROLE_KEY` = the service role key (Supabase → Project settings → API). It only ever lives in GitHub's secret store.
   - Optional: variable `HAC_DISCOVERY` = `list` (see above).
3. Run the workflow once by hand and read its summary: brands parsed, removed, failed, and whether Supabase accepted the snapshot.
4. **Deploy v29** (stage first, then production with your approval). Until steps 1–3 are done, the Discover tab says the directory isn't available and shows the three HAC links.

Without the secrets the job is a dry run: it fetches and parses, then stops without sending anything. A dry run against hac.lk on 2026-12-06 parsed all 4 seed brands, with 107 outlets, all with map pins.

## In the app (v29)

- Discover tab: search by brand, company or barcode; **Scan a product** (camera, where the phone supports barcode reading); **Restaurants near me**; **Local alternative** (other HAC-certified brands in the same HAC category).
- Distances are worked out on the phone. The location is never sent.
- Barcodes are identified through the existing `?api=lookup` (Open Food Facts, credited) and matched to HAC by brand name. The app says that it's a brand-name match and asks people to check the pack for the HAC logo.
- Not being in the list is never shown as "not halal".
- Every entry links to its HAC page. The footer shows "copied daily" and the last update date, and warns when the copy is more than 3 days old.

## Files

| Path | Purpose |
|---|---|
| `scripts/hac-sync/hac-parse.mjs` | Brand page and listing parsers (no dependencies) |
| `scripts/hac-sync/sync.mjs` | The nightly job |
| `scripts/hac-sync/fixtures/` | Saved HAC pages used by the tests |
| `data/hac/brand-slugs.txt` | Brands refreshed every night |
| `supabase/migrations/20261206071551_hac_directory.sql` | Tables and functions |
| `supabase/tests/hac_directory.test.sql` | Database tests |
| `tests/unit/test-hac-sync.mjs` | Parser and job tests (fake HAC site) |
| `tests/unit/test-v29.mjs`, `tests/browser/test-browser-v29.py` | `?api=hac` endpoint and app tests |
