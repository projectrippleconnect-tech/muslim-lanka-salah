# Muslim Lanka – Salah

A prayer-first companion for Muslims in Sri Lanka: ACJU-referenced prayer timetables, live Qibla, nearby mosques, offline use, and Adhan reminders. Available in English, Tamil and Sinhala.

- **Live web app:** https://muslim-lanka-live.vercel.app/
- **Current release:** v21 (6 December 2026). See [`README-v21.md`](README-v21.md) for the full release notes.
- **Owner:** Muslim Lanka (projectrippleconnect-tech)

## Collaborators

Three AI agents work on this repo, each under the owner's direction:

| Agent | Instructions file | Branch prefix |
|---|---|---|
| Claude Code | [`CLAUDE.md`](CLAUDE.md) | `claude/` |
| OpenAI Codex | [`AGENTS.md`](AGENTS.md) | `codex/` |
| ChatGPT | [`AGENTS.md`](AGENTS.md) | `chatgpt/` |

All three share the same rules. Read [`AGENTS.md`](AGENTS.md) before making any change. Progress is recorded in [`DEVELOPMENT_LOG.md`](DEVELOPMENT_LOG.md), plans in [`ROADMAP.md`](ROADMAP.md), and released changes in [`CHANGELOG.md`](CHANGELOG.md).

## Architecture

```
Browser ──► Vercel project "muslim-lanka-live"  (bridge-v20/: fixed-origin proxy + CSP)
                │
                ▼
        Supabase project "Muslim Lanka" (tkcgbjttebqqgwdmzzhm)
          Edge Function  muslim-lanka-web              ← public app, source: release/index.ts
          Edge Function  muslim-lanka-combined-stage   ← staging
          Edge Function  muslim-lanka-staff            ← staff/catalog tools
          Postgres (catalog, submissions, staff; RLS on)

Android ──► native-v21/  (WebView loads bundled assets/salah.html; Kotlin sensors + exact alarms)
```

- **The whole public web app is one Edge Function.** `release/index.ts` embeds the Salah HTML/JS (`const salahHtml=…`), ACJU timetable data, the mosque snapshot and the service worker.
- **Vercel only proxies.** `bridge-v20/api/bridge.js` forwards `/` and two function paths to Supabase, and adds a nonce-bound Content-Security-Policy.
- **Prayer times are local.** ACJU monthly and Ramadan references are bundled. Users confirm their zone, school and dates, and confirmed times are stored on the device.
- **Location never leaves the device.** GPS is used for Qibla and to sort the mosque list.

## Repository layout (v21)

| Path | What it is |
|---|---|
| `release/index.ts` | Production Edge Function source (v21) |
| `release/v20-rollback.ts`, `release/v19-rollback.ts` | Rollback sources |
| `live-v21.html`, `live-v21.mjs` | Extracted app HTML and script, for reading and tests |
| `prayer-sw-v21.js` | Service worker (offline cache `muslim-lanka-salah-public-v4`) |
| `bridge-v20/` | Vercel proxy project |
| `native-v21/` | Android Gradle project (`lk.muslimlanka.salah`) |
| `native-bridge-v21.js`, `native-reminders-v21.js` | JS side of the Android bridge |
| `acju-v20-*.json`, `parse-acju-v20.py`, `v20-input/` | ACJU timetable data and parser |
| `mosque-snapshot-v20.json`, `extract-mosques-v20.py`, `nearby-v20.js` | OSM mosque directory (535 places) |
| `build-v20.py`, `build-v21.py`, `build-native-v21.py` | Build steps that patch the previous release into the next |
| `test-*.cjs`, `test-*.mjs`, `bridge-v20/test.mjs` | Test suites |
| `HAC_FEED_HANDOFF.md`, `docs/HAC-SYNC.md` | HAC directory: nightly mirror of hac.lk (`scripts/hac-sync/`, Supabase function `muslim-lanka-hac-sync` + pg_cron) |
| `supabase/` | Exported migrations, schema snapshot and the staff/sources Edge Functions (see `supabase/README.md`) |
| `docs/AUDIT-v21.md` | Technical audit of v21 |

## Run the tests

You need Node 20 or newer. There are no npm dependencies.

```sh
node test-live-v21.cjs
node test-acju-v21.cjs
node test-nearby-v21.cjs
node test-sw-v21.mjs
node bridge-v20/test.mjs
node test-native-bridge-v21.cjs
node test-supabase-v21.mjs
node test-hac-sync.mjs      # v29 HAC parser and nightly job
node test-hac-edge.mjs      # v29 Supabase-hosted sync function
node test-v29.mjs           # v29 ?api=hac endpoint
python3 test-browser-v29.py # v29 Discover tab (needs Playwright + Chrome)
node test-v30.mjs           # v30 My Fajr: switch and counting rules
python3 test-browser-v30.py # v30 My Fajr card (needs Playwright + Chrome)
node test-v31.mjs           # v31 Rijal Al-Fajr tracker: counting rules, migration, privacy
python3 test-browser-v31.py # v31 Rijal Al-Fajr card and tracker page (needs Playwright + Chrome)
node test-v32.mjs           # v32 Fajr tab and compact Today: static checks
python3 test-browser-v32.py # v32 Fajr tab, all prayer times at a glance (needs Playwright + Chrome)
node test-v33.mjs           # v33 first-milestone wording
python3 test-browser-v33.py # v33 milestone line in EN/TA/SI (needs Playwright + Chrome)
node test-v34.mjs           # v34 Rijal Al-Fajr 2.0: storage, states, journeys, stats, backup, reminders
python3 test-browser-v34.py # v34 Rijal Al-Fajr 2.0 in EN/TA/SI at fixed Sri Lanka times (needs Playwright + Chrome)
node test-v35.mjs           # v35 compact Nearby: radius, short status, no update button
python3 test-browser-v35.py # v35 Nearby at one glance, radius 5/10/25/50 km, EN/TA/SI (needs Playwright + Chrome)
node test-v36.mjs           # v36 Nearby radius slider: range, saving, list follows
python3 test-browser-v36.py # v36 slider dragged and keyed, EN/TA/SI, small screens (needs Playwright + Chrome)
```

To run the Android unit tests, use JDK 17 and Android SDK 36, then run `./gradlew test` from `native-v21/`.

## Releases

Production releases need the owner's written approval. See "Release process" in [`AGENTS.md`](AGENTS.md).

## v22 GPS candidate (not yet live)

See [README-v22.md](README-v22.md) for the candidate, tests, and manual-device acceptance steps. Run the same v22-suffixed JS suites, plus `node test-gps-v22.cjs`, and `gradle testDebugUnitTest --no-daemon` from `native-v22/`. Current approved production remains v21 until owner approval.
