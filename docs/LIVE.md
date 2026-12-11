# Muslim Lanka LIVE: how it works and how to run it (phase 1)

Plan and decisions: [`LIVE-PLAN.md`](LIVE-PLAN.md). This page is the operating guide for what is built.

## What the reader sees

- A **LIVE** tab (Today · LIVE · Fajr · Nearby · Discover) with search, category chips (All, Official, Community, Local, Education, Jobs, Halal, More: Alerts, Hajj & Umrah, Events, Services, Saved), a district choice and compact cards.
- On **Today**, under the Rijal Al-Fajr card: the 3 newest items (pinned and urgent first) and **View all**. Nothing above it moves.
- An item shows the summary, dates (event, closing date, published, updated), districts, "From <source>", a link to the original, **Share**, **Save** and **Report a mistake**, and a note to check the source.
- **Share** uses the phone's share sheet (WhatsApp and others) with the headline, summary, closing date, source and a link `https://muslim-lanka-live.vercel.app/?live=<id>&lang=<xx>`. Without a share sheet it copies the text and opens WhatsApp. The link shows the headline in WhatsApp's preview (Open Graph tags) and opens the item for anyone, with or without the app, in the language it was shared in (first visit only; a saved language choice wins).
- District, saved items and the last copy of the feed stay **on the phone only**. Reports send an anonymous device id, which the server hashes before storing. No accounts, no GPS, no tracking.
- English, Tamil and Sinhala. An item without the reader's language shows in its own language.

Everything is hidden until the owner turns on **LIVE tab** in the staff portal (App settings). Shared links work regardless, because the items they open are already public.

## Where things are

| Part | File |
|---|---|
| Database (tables, public feed, collector inputs, admin functions) | `supabase/migrations/20261210214419_live.sql`, tests `supabase/tests/live.test.sql` (69) |
| Collection schedule (every 15 min) | `supabase/migrations/20261211060430_live_sync_schedule.sql` |
| DMC flood table: warnings only | `supabase/migrations/20261211060353_live_dmc_flood_filter.sql` |
| Collector | `scripts/live-sync/live-parse.mjs`, `live-core.mjs` → generated `supabase/functions/muslim-lanka-live-sync/index.ts` (`node scripts/live-sync/build-edge.mjs`), tests `tests/unit/test-live-sync.mjs` (13), deploy `.github/workflows/deploy-live-sync.yml` (branch `claude/deploy-live-sync`) |
| App | `app/src/js/12-live.js`, `app/src/page.html`, `app/src/styles.css`; server routes in `server/index.template.ts` (`?api=live`, `?api=live&id=`, `?api=live-report`, share preview for `?live=`) |
| Staff portal LIVE tab | `supabase/functions/muslim-lanka-staff/index.ts`, test `tests/browser/test-browser-staff-live.py` |
| Tests | `tests/unit/test-v44.mjs`, `tests/browser/test-browser-v44.py` |

## Sources (phase 1)

| Id | Source | How | Interval | Level |
|---|---|---|---|---|
| `acju` | ACJU media releases and news, English, Tamil and Sinhala (WordPress categories 150/80, 170/158, 164/160; fatwa categories excluded) | WordPress REST API | 60 min | B |
| `mrca` | Department of Muslim Religious and Cultural Affairs | WordPress REST API | 180 min | B |
| `slbfe` | SLBFE announcements | WordPress REST API (`slbfe-announcement`) | 360 min | B |
| `dmc-weather` | DMC weather warnings (routine forecasts skipped) | report table | 15 min | C |
| `dmc-landslide` | DMC landslide warnings | report table | 15 min | C |
| `dmc-flood` | DMC river and flood warnings | report table | 15 min | C |
| `hac` | One daily "HAC halal list update" from our HAC mirror | database | daily | C |
| `manual` | Announcements written in the staff portal | — | — | — |

The collector only reads `https` pages on each source's own host, follows redirects only on that host, stops at 2 MB, sends ETag/Last-Modified, and backs off (doubling, up to a day) when a source fails. It reads posts from the last 14 days (DMC: 3 days) so a first run does not flood the queue. ACJU posts each language separately: merge them into one item in the staff portal ("Merge into…").

## Daily work for the administrator (staff portal → LIVE)

1. **Waiting**: open the original, write a short summary in your own words (never copy the source text shown under the item), set category, districts, closing date or "hide after" date, then **Publish**. Reject what is not useful.
2. **Merge** the Tamil and Sinhala versions of the same ACJU release into the English one.
3. **Published**: **Pin** what everyone must see (it goes to the top and to Today), **Withdraw** anything wrong. Items flagged *source changed* or with *reports* need a look; **Mark checked** when done.
4. **+ New announcement** for things you write yourself (e.g. a confirmed Jumu'ah time change).
5. **Sources**: see health (last OK, failures, waiting). Keep levels B/C. Set a source to A only after weeks of clean items; A publishes without review.

Janazah, moon sighting and Eid, halal claims beyond HAC's own list, fundraising, politics and anything about named people always need your approval (level C rule in the plan).

## Turning it on (owner approval needed for each step)

1. Apply `20261210214419_live.sql` (additive; LIVE stays off).
2. Deploy the collector (push to `claude/deploy-live-sync`), then dry-run each source: `…/functions/v1/muslim-lanka-live-sync?dry=1&source=acju` (and `mrca`, `slbfe`, `dmc-weather`, `dmc-landslide`, `dmc-flood`). Each must return `ok: true` with sensible items.
3. Apply `20261211060353_live_dmc_flood_filter.sql`, then `20261211060430_live_sync_schedule.sql`. (Steps 1–3 done 11 Dec. To stop collecting: `select cron.unschedule(jobid) from cron.job where jobname = 'live-sync';`)
4. Deploy the staff portal (push to `claude/deploy-staff`). Review and publish the first items.
5. Deploy v44 to stage, check `?api=live`, then production.
6. Staff portal → App settings → **LIVE tab** → on.

## Rollback

- Hide LIVE at once: App settings → LIVE tab → off.
- Stop collecting: `select cron.unschedule(jobid) from cron.job where jobname = 'live-sync';`
- Previous app: `release/index-v43.ts` (push it as `release/index.ts` to `claude/deploy-production`).
- The tables can stay; nothing else reads them.

## Not in phase 1

AI drafts and translation, more sources (UGC, gazette, news.lk, VTA, NAITA, embassies, Sailan Muslim after permission), My Town (towns, not just districts), push notifications, daily briefing, share images, Android App Links, own domain. See the plan.

**Translations to check:** the Tamil and Sinhala words in `12-live.js` (interface) and in `live_hac_digest` (HAC titles) were written by Claude; please have a native speaker read them once.
