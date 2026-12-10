# Roadmap

The owner sets priorities. Agents add items, and mark work in progress with their branch name so nobody duplicates it. The finding codes (H1, M2 …) refer to [`docs/AUDIT-v21.md`](docs/AUDIT-v21.md).

**Status:** ⬜ not started · 🟨 in progress (branch) · ✅ done · ⛔ blocked (reason)

## P0: Collaboration foundation

- ✅ Shared repo, docs and CI (PR #1)
- ✅ Full v21 audit (`docs/AUDIT-v21.md`, PR #4)
- ✅ The standard Gradle build of `native/android-v21` compiles, and its 7 unit tests pass in CI. Next: make the CI job blocking.
- ⬜ Protect `main` on GitHub: require a PR and passing CI *(owner sets this; may need a paid GitHub plan for a private repo)*
- ⬜ Add `package.json` scripts so `npm test` runs every suite

## In progress

- ✅ v22: fresh GPS, reliable Qibla, travel-zone prompts (ChatGPT, PR #2/#6). Live as part of v23.
- ✅ v23 **live** 2026-12-06: admin settings, App settings, M1 (Android, not released), M6, M8 (User-Agent), L1

## Phase 1: Foundations (no effect on users)

- ✅ **H4** Exported the 8 migrations (checksum-verified), a schema snapshot (checksum-verified) and the staff v4 and sources v2 functions into `supabase/`. Stage v15 = ChatGPT's v22 (PR #2). Follow-up: the owner runs `supabase db dump` for a replayable baseline.
- ⬜ **H5** Split the app into source files with one build that reproduces the current release byte-for-byte, then remove dead code (`startQibla`, `openZones`, the `paint`/`tick` wrappers)
- ⬜ **L4** Retire version-suffixed file names once H5 is done
- ⬜ **M4** Complete the Tamil and Sinhala translations (web sheets and Android notifications) and add a missing-key test
- ✅ **L1** Staff nonce fixed (live, staff v5)

## Phase 2: Reliable reminders

- 🟨 **M1** Android late alarms shown as delayed, up to 10 minutes (v23, in CI)
- ⬜ **M2** Android: refresh the plan daily, and warn before reminders run out
- ⬜ **M3** Android: version migration and an upgrade test (keeps reminders)
- 🟨 **H2** Shared Capacitor app for Play and the App Store (`mobile/`, CI builds). ⛔ Store accounts, signing and a real-phone test pass are owner tasks (`docs/STORE-SUBMISSION.md`)
- ⬜ Android 14+ in-app prompt for "Alarms & reminders" (exact timing)
- ⬜ App icons and store screenshots; serve the privacy policy at a public URL
- ✅ **H3** ACJU times apply automatically (live in v24)

## Discover and halal directory

- ⬜ HAC map pins: some are wrong upstream (Thihariya; pairs in Horana, Negombo, Chilaw, Kochchikade, Piliyandala). Tell HAC; optionally add a reviewed corrections list so distances and sorting are right too

- 🟨 v29: More merged into Discover; HAC directory mirror (nightly in Supabase), search, scan, restaurants near me, alternatives. Merged; on stage with real data. ⛔ Owner: approve production; decide on `HAC_DISCOVERY=list` (`docs/HAC-SYNC.md`)
- ⬜ If HAC ever offers an official feed, replace the mirror with it (`docs/HAC_FEED_HANDOFF.md`)

## Phase 3: Reach and speed

- ⬜ **H1** Web Push reminders for confirmed times
- ✅ **M5a** Vercel function moved to Seoul (`icn1`), next to Supabase (live)
- ⬜ **M5b** Instant repeat visits: stale-while-revalidate service worker (the HTML nonce prevents CDN caching)
- ✅ **M6** Offline mode on any HTTPS host (live)
- ⬜ **H6** Yearly ACJU timetable pipeline, with 2028 data ready by Q4 2027
- ⬜ **M8** Rate-limit the public search API and the Open Food Facts lookup (User-Agent updated in v23)
- ⬜ **M9** Review the location disclosure for halal "nearby" search

- ⬜ Fix `tests/browser/test-browser-v22.py` (`live is not defined`) or retire it in favour of `tests/browser/test-browser-v23.py`

- ⬜ Clear the advisor warning on `settings_save` (switch to invoker + RLS update policy), cosmetic

- ✅ v25 **live**: mosque map, thumbnails, turn-by-turn navigation

- 🟨 v26: real mosque photos via Google Places (built; migration, bridge and web deploy pending)

## Nearby

- ✅ v35 compact Nearby (small tiles, radius 5/10/25/50 km, one-line status, no "Update map directory"): **Live** 6 Dec 2026 (PR #36)
- ✅ v36 radius slider 1–50 km instead of the four buttons: **Live** 6 Dec 2026 (PR #40)

## Rijal Al-Fajr (private tracker; plan: `docs/RIJAL-AL-FAJR.md`)

- ✅ v30 My Fajr (live 6 Dec 2026)
- ✅ v31 private tracker: card, tracker page, challenges, calendar, milestones. **Live** 6 Dec 2026. Next: native-speaker check of Tamil/Sinhala; feedback from real users
- ✅ v32 Fajr tab + compact Today. **Live** 6 Dec 2026
- ✅ Milestone wording + restaurant directions by name and address. **Live in v33** (6 Dec 2026)
- ✅ **v34 Rijal Al-Fajr 2.0** (time-aware daily card, journeys, consistency stats, calendar editor, milestones to 1000, extra Fajr reminders, backup/import): **Live** 6 Dec 2026 (PR #34). Next: native-speaker check of the new Tamil/Sinhala text; feedback from real users
- ⬜ Later, if wanted: encrypted backups; biometric lock in the Android app; iOS backup exclusion once there is an iOS build; native-speaker check of the new Tamil/Sinhala text
- 💤 Shelved: masjid platform (My Masjid draft on `claude/my-masjid-phase2`, never applied or deployed), masjid-confirmed attendance, rewards

## Ask a Scholar (IslamQA; plan: `docs/QA-SYNC.md`)

- ✅ v37 links-only IslamQA index in Discover (live 7 Dec 2026; weekly sync)
- 🟨 In-app browser in the mobile shell (`@capacitor/browser`) so answers open inside the app (`claude/in-app-browser`)
- ⬜ If IslamQA gives written permission: show full answers offline
- ⬜ Optional: Tamil index from IslamQA's Tamil answers; friendlier category names via `display_name`

## Muslim Lanka LIVE (plan: `docs/LIVE-PLAN.md`)

- ✅ Plan and source check; owner decisions 11 Dec (fifth tab + Today preview, all categories, no international news)
- 🟨 Phase 1 built on `claude/live-plan` (v44): tables + RLS, `muslim-lanka-live-sync` (ACJU, MRCA, SLBFE, DMC warnings, HAC changes), staff LIVE tab, LIVE tab + Today preview, sharing and `?live=<id>` links with WhatsApp previews. ⛔ Owner: approve the migration, collector, schedule, staff portal and v44 deploys (`docs/LIVE.md`); have the Tamil/Sinhala wording read once
- ⬜ Met Department advisories (PDF only; not in phase 1)
- ⬜ Phase 2: AI drafts (needs an API key), duplicates, more sources
- ⬜ Phase 3: My Town, push notifications (FCM topics), daily briefing
- ⬜ Phase 4: share images, app links (needs Play account), own domain
- ⬜ Phase 5: verified masjid/organisation submissions

## Waiting on the owner or outside parties

- ⬜ **M7** Discover has no content. Owner can hide it via `app_settings` (Supabase dashboard). Hidden in the mobile app
- ⛔ HAC halal certification feed *(HAC authorization; see `docs/HAC_FEED_HANDOFF.md`)*
- ⛔ Schedule for refreshing the Geofabrik OSM mosque extract
- ⛔ iOS app *(owner decision)*
- ⛔ Staging previews: link Vercel to GitHub only with production auto-deploy turned off *(owner approval)*
- ⛔ Google Cloud project with billing, Places API (New) key, quotas and the `GOOGLE_PLACES_KEY` secret (`docs/PHOTOS-SETUP.md`)
