# Development log

Newest entries first. Every agent adds an entry for each PR: the date (Asia/Colombo), the agent, the branch, what was done, and how it was tested.

---

## 2026-12-25 · Claude · `claude/play-store-ready`: Android app made ready for Google Play

- Owner: check Google Play's rules, make sure the app is ready, do what is necessary. Rules, form answers, store text and owner steps: `docs/PLAY-STORE.md`.
- Capacitor 7 → 8 (target Android 16, required for new apps), locked versions, icon/splash/notification icon, camera permission, optional hardware, version numbers, signing from secrets (`android-release.yml`, main only).
- Fixed in the phone build only: every `?api=` call now uses the production address by one general rule (Quran, Ask a Scholar, boycott, bc-report and the Nastaleeq font were missed); bundled ZXing barcode reader; share menu and backup files; back button; planner reminders no longer deleted by the prayer refresh; Friday reminder; phone wording; screen edges on Android 15+.
- Privacy policy in one source (`data/privacy-policy.json`) for the app and `/privacy`; About with independence statement and government sources.
- The website release (v62) and the database are unchanged. `/privacy` needs a Vercel production deploy (owner approval). Production is on bridge 13; the repo has 14.
- 26 Dec: owner chose a **personal** Play account. The emulator test found and we fixed: reminders not set while exact alarms are off (Android 14+), a squeezed message, LIVE hidden after a slow first open.
- Tests: unit 55/55 suites; `test-extras-browser.py` 20 (reads a real EAN-13 through a fake camera); Android 16 emulator test in `mobile.yml`. Not tested on a real phone. The Supabase connector had no access to this project today, so the live database was not re-audited. New Tamil and Sinhala lines need a native check.

---

## 2026-12-13 · Claude · `claude/scan-identify`: v62, automatic product identification

- Owner: a scan should identify the product or company by itself, not ask people to type.
- Findings: Open Food Facts has few Sri Lankan products and blocks anonymous search; GS1's "Verified by GS1" blocks automated lookups without an API agreement; a web search for the owner's can (4796027481798) finds nothing. The barcode side of a pack usually prints the maker, so reading the label is the dependable automatic route.
- Built: `?api=identify` (server: table → prefix guess → AI label read with digit check, quota, no photo storage), migration `20261213174817_barcode_identify` (barcode_products, barcode_ai_calls, barcode_put, barcode_ai_quota; service role only), Open Food Facts hits saved with brand_owner, app: automatic read of the scanned frame, "📷 Read the label", company hint on the halal tile, company in the boycott match, EN/TA/SI. `docs/BARCODES.md`.
- Tests: `tests/unit/test-v62.mjs` 14; `tests/browser/test-browser-v62.py` 25 (fake camera and BarcodeDetector); `supabase/tests/barcode_identify.test.sql` 16 and the full DB run; v61 (one check now allows the identify call), v58, v57, v56, v54–v48, v45-sw, v41, v36, v29, qa pass on v62; unit 54/54.
- Owner approved all three steps in chat (23:17). Migration applied with the Supabase connector as **20261213174817** (file renamed to match); checked: RLS on, anon cannot read the table or call the functions, 0 rows.
- AI key: the connector's secret prompt can only take a value typed by the owner, and creating a key here would put it in chat. Instead **bridge 14** passes the Vercel project's own short-lived OIDC token (header `x-vercel-oidc-token`) to the app server for `POST ?api=identify` only, as `x-ml-ai-token`; the server uses it for the AI Gateway call when no `AI_GATEWAY_API_KEY` is set. No stored key. Bridge previews now use the stage app (`VERCEL_ENV=preview`). Bridge tests 9, server tests 15.
- Probe (workflow `identify-probe.yml`, made-up label, barcode 2000000000008) through bridge 14 preview `dpl_MMNcZbMA7Vw37MWnqbvt88NjXQrC` → stage: the OIDC token reached the server, but the AI Gateway answered **403 customer_verification_required** (Vercel needs a card on file even for free credits; the owner has none). Added a free alternative: secret `GEMINI_API_KEY` (Google AI Studio, no card) through Google's OpenAI-compatible endpoint, used first when set.
- Owner did not want to set up a Google key and asked for another way. **v62b, shared naming** (no account, no key): migration `20261213191901_barcode_votes` (barcode_votes, barcode_vote(), source 'reader'); `?api=identify` takes a typed brand as a vote and returns a suggestion from other people's votes plus `labels` (whether label reading is switched on); the app votes automatically when a brand is typed, asks the next scanner "Is that what the pack says?", and hides the photo button when there is no AI key. DB test 10/10, server 19, browser 30.
- Bridge 14 (OIDC) stays in the repo but is not deployed to production: without a card on the Vercel team the AI Gateway refuses it.
- Owner approved all (00:48). `barcode_votes` applied as **20261213191901** (file renamed); checked: RLS on, anon cannot read or call it.
- Stage probe through the bridge-14 preview: vote 1 → suggestion shown; vote 2 → published as `reader`; lookup → found. Test rows (2000000000008) deleted afterwards; tables empty.
- **Production:** PR #92 merged as `756999a`; `Deploy production` run 49155702911 succeeded on its second attempt (first: Supabase CLI download rate limit) → `muslim-lanka-web`, sha256 `241fcb7f…`. Live check: 4796027481798 answered through `?api=identify`; no rows written by the check. Bridge 14 not deployed to production.
- Not yet: real-phone test.

## 2026-12-13 · Claude · `claude/scan-fix`: v61, barcode scan fix

- Owner: scanning 4796027481798 (a Sri Lankan can) "not working", stuck on "Loading the HAC directory…"; wants every scan classified for halal and BDS.
- Cause: the lookup only knows a barcode through Open Food Facts, which has almost no Sri Lankan products, so the scan ended with "not in the open product database" and two tiles ("Not on BDS lists", "Not in HAC list") that described an unidentified product. The status during the lookup reused "Loading the HAC directory…", and neither the lookup nor the boycott data load had a time limit, so a slow request left it on screen.
- Fix (app only, no server or database change): `08-discover.js` new `hacBarcode` with time limits and a run counter; unknown-product tiles in `bcVerdict`; brand question, on-phone barcode→brand memory (`ml.scanbrand.v1`, 200 newest), "Add this barcode for everyone" through the existing `?api=bc-report` (kind `other`, barcode, brand, device id only); GS1 Sri Lanka note for 479; similar HAC names shown separately; EN/TA/SI strings.
- Tests: new `tests/browser/test-browser-v61.py` (27); v29, v36, v41, v45-sw, v48-v54, v56, v57, v58 and qa pass on the v61 page; unit 53/53; build check passes. v60 (PR #89) is still open, so this release is built from main as v61; whichever merges second is rebuilt.
- **Stage (owner approved in chat):** `Deploy stage` run 49137365529 from `f185e69` → `muslim-lanka-combined-stage`, release sha256 `c1911131…` identical to the repo; stage `?api=boycott` answered normally. Stage HTML redirects to the Vercel host, so the screens were checked in headless Chrome.
- **Production (owner approved in chat, 22:29):** all CI jobs green on `ddac843`; PR #90 squash-merged as `4d8c43c`; `claude/deploy-production` fast-forwarded → `Deploy production` run 49140437779 → `muslim-lanka-web`, sha256 `c1911131…` (same as stage). Live check on muslim-lanka-live.vercel.app: 4796027481798 shows "Product not identified", the GS1 Sri Lanka note and the brand question; typing Elephant House gives "HAC certified" and "Not on BDS lists · Not a guarantee".
- Not yet tested on a real phone.

## 2026-12-12 · Claude · v58–v59: My Day planner, production hardening, bridge 13

- v58 planner shipped (PR #85). v59 hardening (PR #86): CSP blob: images, alarms never replace an open sheet, lighter alarm scan, HAC LIVE item date fix and two boycott indexes (migration 20261212170000_v59_hardening).
- Found while checking live: Supabase's gateway does not pass the app server's CSP header to the bridge, so the bridge always uses its own fallback policy (the v54 "server policy wins" path is not reached in production). Bridge 13 adds blob: to the fallback img-src so planner photos open. Deployed to Vercel production as dpl_9ukzzMz8CTxKgEmjtSb3ZroXCiF1 (previous: dpl_6WHwKznU69pJSpkPgN2gVou1FCLe, for rollback). Checked live: status 200, img-src has blob:, header x-muslim-lanka-html-bridge 13, the app loads.
- Applied 2026-12-12 16:59 by the owner in the Supabase SQL Editor (the connector's confirmation prompt timed out four times on mobile): 20261212160000_push_task_kind and 20261212170000_v59_hardening, as one transaction. They are not in supabase_migrations.schema_migrations; their files keep these names and are in CHECKSUMS.md5. Verified live: push_queue accepts 'task', push_subscribe and live_hac_digest updated, no LIVE item dated in the future (item 293 now 06:30 UTC), both boycott indexes present.
- Checks: database advisors (staff functions all require an active administrator with 2FA; deny-all tables by design; pg_net in public and leaked-password protection are dashboard-level notes), 24 h logs with no errors, 5 cron jobs with no failures, push queue clear, all live APIs, unit 53/53, DB 12 groups, browser 99/99, bridge 8.

## 2026-12-12 · v56 boycott check (Claude)

- New tables bc_sources, bc_entities, bc_listings, bc_links, bc_operators and `bc_public()`; data from `data/boycott/seed.json` (BDS guide of 6 Dec 2024 as updated, Mask off Maersk; 67 entities, 27 listings, 40 evidence-backed links, 7 Sri Lanka operators), checked 12 Dec 2026.
- Server route `?api=boycott`; app file `15-boycott.js` hooked into Discover scan, search and home; `docs/BOYCOTT.md`; honesty rule in AGENTS.md.
- Tests: DB 15, unit (data integrity) 8, browser v56 26; v29/v41/v52-v54 still pass on the v56 page.

## 2026-12-12 · Claude · `claude/v54-audio-indopak`: v54, verse audio fix, Indo-Pak script, reciters, adhan recordings

- Owner: verse audio does not play; wants Indo-Pak script for huffaz, several reciters, Makkah/Madinah style adhans.
- **Audio bug:** the Vercel bridge (`bridge-v20/api/bridge.js`) replaces the page policy with its own, whose `media-src` was `'self' blob:` only, so `cdn.islamic.network` audio was blocked on muslim-lanka-live.vercel.app (the app server's v52 policy change never reached users). Bridge v12: uses the app server's policy when it is strict (`safeUpstreamPolicy`: `default-src 'none'`, `base-uri 'none'`, scripts only by this page's nonce, `connect-src 'self'`, no wildcards or unsafe-eval, only https hosts), otherwise its own fallback, which now allows `cdn.islamic.network`, `cdn.aladhan.com` and `font-src 'self'`. Also: POST limit 10 KB to 64 KB (the push schedule is larger than 10 KB). **The bridge must be redeployed on Vercel for both fixes.**
- **Indo-Pak:** `?api=quran&...&script=indopak` replaces the Arabic with the King Fahd Complex Hafs Nastaleeq text (Quran.com API v4 `text_qpc_nastaleeq_hafs`, by chapter in pages of 50 or by key), checked verse by verse; translation unchanged. Font: `?asset=font-nastaleeq` serves the KFGQPC Nastaleeq font (fetched once from QUL's CDN, checked to be a font, cached a year). KFGQPC's licence allows use, copying and distribution free of charge without changes. Default script Indo-Pak; Madinah (Uthmani) selectable; choice remembered; also used for duas and guide verses.
- **Reciters:** 12, with each one's bitrates from AlQuran Cloud (`audio` / `audioSecondary`), choice remembered. `qPlayAyah`: loading state, second bitrate on error or 12 s without data, clear message if both fail, button never stuck.
- **Adhans:** 6 recordings from Islamic Network's Download Adhans page (Alafasy x3, Ahmad al-Nafees, Mansour Al-Zahrani, Hafiz Mustafa Özcan); Islamic Network answered on its forum that apps may bundle them, no attribution required, no redistribution limits. Karl Jenkins' concert adhan left out. No Makkah/Madinah Haram recordings with clear permission were found (an old blog's 2010 links are dead and unlicensed); users can still upload their own file.
- Tests: bridge 7 (2 new); `test-quran-server.mjs` 16; `test-browser-v54.py` 19; v53, v52 (play check loosened: empty fake audio is now reported), v51, v50, v48, v36 pass on v54; unit 52/52.

## 2026-12-12 · Claude · `claude/push`: v53, Web Push (notifications while the app is closed)

- Owner chose push notifications next. Earlier this was listed as blocked because the Android app would need Firebase and Play accounts; Web Push for the web app needs no account, so it is built for the web app now. The Android app is unchanged (its own alarms); FCM for it is still open.
- **Database** (`supabase/migrations/*_push.sql`, private schema, server only): `push_subscriptions` (push address, its two public keys, language, LIVE districts and topics), `push_queue` (what to send when), `push_keys` (the VAPID pair, made by the server on first use, so no key passes through anyone), `push_state` (LIVE marker). Functions `push_keys`, `push_subscribe`, `push_unsubscribe`, `push_claim`, `push_result`, `push_stats`, only for `service_role`. Only known push services (Google FCM, Mozilla, Microsoft, Apple) are accepted. LIVE alerts: urgent (priority 2), pinned or `alerts` always; chosen topics; district filter; at most 3 ordinary a day; 22:00 to 05:30 held; never the backlog from before push started. Late prayer reminders (15 min) are dropped, not sent late. 404/410 removes the browser; 429/5xx retries in a minute.
- **Server** (`server/index.template.ts`): Web Push encryption (RFC 8291 aes128gcm) and VAPID signing (RFC 8292, ES256) with WebCrypto only. `GET ?api=push` gives the public key; `POST ?api=push` subscribes/unsubscribes, optional test notification (once per 30 s); `?api=push-send` sends what is due (8 at a time), called every minute by pg_cron.
- **Worker** v23 = the served v22 + `push` and `notificationclick` (links only inside the app).
- **App** (`app/src/js/14-push.js`): panel at the top of "Adhan & prayer reminders" (EN/TA/SI), schedule of the next ~2 weeks from the ACJU timetable and the reminder settings (at most 150), Ramadan suhoor (Fajr − 30 min) and iftar, "Remind me" on LIVE notices with a date (2 days before 09:00 and on the day 08:00, or the evening before and morning of an event). Re-sent automatically when anything changes, at most every 6 h otherwise. Messages for blocked permission, unsupported browsers, iPhone (Add to Home Screen) and the Android app.
- Tests: `supabase/tests/push.test.sql` 34/34; `tests/unit/test-push-server.mjs` 11 (a browser-side decrypt of the message and a signature check); `tests/unit/test-sw-v23.mjs` 6; `tests/browser/test-browser-v53.py` 26; v52, v51, v50, v48, v47, v46, v36 pass on v53; unit 52/52.

## 2026-12-12 · Claude · `claude/islamic-tools`: v52, Islamic tools (Quran, duas, Zakat, Hajj & Umrah, AR Qibla, Ramadan)

- Owner asked for AR Qibla, Ramadan mode, a Zakat calculator, the Quran, Quranic duas, and Umrah and Hajj guides.
- **Quran text is never typed into the code.** New server route `?api=quran` (`quranApi` in `server/index.template.ts`) fetches AlQuran Cloud and passes on the Tanzil Uthmani Arabic and the published translation unchanged: English `en.sahih` (Saheeh International), Tamil `ta.tamil` (Jan Trust Foundation), Sinhala `si.naseemismail`. Routes: `list=1`, `surah=N&lang=`, `ayahs=2:201,...&lang=` (at most 60). Input is checked before any fetch; answers are cached for a day. The app shows the text with `textContent`-safe escaping. CSP `media-src` now allows `https://cdn.islamic.network` for recitation audio.
- Duas list only verse references (50 verses in 39 cards); some were checked against the source. The Hajj and Umrah guide's Quran verses (2:201, 2:125, 2:158) also come from the server. The Talbiyah (a hadith, not Quran) is in the code with transliteration and meanings.
- New `app/src/js/13-tools.js`: tools grid, Quran reader (search, translation choice, audio, last read, offline copies of the last 12 answers), duas, Zakat (87.48 g gold / 612.36 g silver, 2.5%, worn jewellery off by default as in the Shafi\'i school), guide, AR Qibla (rear camera, 60 degree field, edge arrows, glow within 5 degrees), Ramadan card and 30-day timetable (Fajr and Maghrib from the ACJU timetable; the app Hijri calendar gives 1 Ramadan 1448 = 8 Feb 2027, the same as the ACJU Ramadan PDF).
- **Owner should check:** the Tamil and Sinhala text of the guide and labels was written by Claude, and the step-by-step guide should be read by a scholar (it already tells users to follow their group scholar and the ACJU).
- Stage check: 5 verses at once worked, 25 at once failed (the source refuses bursts). The server now sends at most 4 requests to the source at a time and retries "too many requests" and server errors 3 times (0.4, 0.8, 1.6 s).
- Tests: new `tests/unit/test-quran-server.mjs` (10), `tests/browser/test-browser-v52.py` (50: all six tools, Tamil, offline, escaping, Ramadan on 12 and 13 Feb and 1 Mar 2027); v51, v50, v49, v36 pass on v52; unit 50/50.

## 2026-12-12 · Claude · `claude/qibla-live`: v51, the Qibla compass turns by itself on open

- Owner report: on Android Chrome the header compass did not turn when the app was opened.
- Cause 1: Chrome (158 here) now has `DeviceOrientationEvent.requestPermission`, which only iOS Safari used to have. `startSensor()` took that as "iOS, wait for a tap", so it never added the orientation listeners on open. Now the listeners are always added on open; on browsers with `requestPermission` the first tap anywhere (`touchend`/`click`) also asks, which iOS needs. After 5 s with no reading on a touch device with `requestPermission`, the label says "Enable compass"; otherwise "Bearing only".
- Cause 2: `orientationReading()` rejected any reading with `|beta|>45` as tilted. People hold the phone at 50 to 70 degrees to read it, so the heading was thrown away. New `tiltHeading(alpha,beta,gamma)` works out the forward direction from the full rotation (top edge when flat, back of the phone when upright, `cos(beta)*y + sin(beta)*(-z)`), the same at every pitch from flat to upright. Only face-down (`|beta|>110`), strong roll (`|gamma|>70`) or landscape count as tilted. iOS `webkitCompassHeading` is unchanged.
- Tests: `tests/browser/test-browser-v51.py` (no tap; tipped-up readings turn the needle; turning 90 degrees turns the needle 90 degrees; glow at 50 and 80 degrees; face-down gives no glow). `scripts/regression.sh` now runs the v22 tilt check with a face-down phone on the newest build.

## 2026-12-11 · Claude · `claude/nearby-map`: v50, the Nearby map follows the distance slider

- Owner (23:26): moving the slider from 27 to 50 km left the map unchanged. Cause: the map drew only the 25 listed mosques (at most 30 pins) and kept the zoom it opened with.
- **Fix (app v50, rollback `release/index-v49.ts`):** the map gets every mosque within the distance (up to 600 pins, only those in view are drawn), draws a ring for the distance, and zooms to fit the ring whenever the distance or your position changes, live while the slider moves. Panning or zooming by hand is kept until the distance changes again.
- **Tests:** new `test-browser-v50.py` 11/11 (pins = mosques within 3, 10, 20, 27, 50 km from the bundled directory; zoom out for wider, in for narrower; hand zoom kept; pin card still opens); v49, v48, v47, v43, v36 suites pass on v50; unit 49/49.

## 2026-12-11 · Claude · `claude/nearby-count`: v49, Nearby shows the true number of mosques

- Owner (22:56): "Nearest 25 mosques within 19 km" and "within 47 km" — the same number at both distances. Cause: the list stops at the nearest 25 (v35) and the status showed the number listed, not the number within the distance.
- **Fix (app v49, rollback `release/index-v48.ts`):** `closestAllMosques` returns every mapped mosque within the distance; the list still shows 25 at a time. Status: "Nearest 25 of 82 mosques within 47 km" when there are more, "12 mosques within 3 km" when all are listed; a "Show 25 more" button lists the next 25; moving the slider starts again at 25. EN/TA/SI.
- **Tests:** new `test-browser-v49.py` 11/11 (true totals computed from the bundled directory with the app's distance formula: Nawalapitiya 27 within 19 km, 82 within 47 km); v35/v36 tests accept the new wording; v36, v43, v47, v48 suites pass on v49; unit 49/49.

## 2026-12-11 · Claude · fix: the server dropped News and the newer categories (`claude/live-news-fix`)

- Owner's phone (22:29): News empty. Cause: `liveClean` in `server/index.template.ts` still had the v44 category list, so since v46 every item in laws, utilities, health, transport, welfare, tax, trade, consumer, civic and news was dropped before reaching phones, and the v46-v48 fields (`sc`, `ad`, `of`, `si`, `x`) were stripped. The app's tests fed the app directly and never ran the server filter.
- Fix: server category list matches the database (checked by a new test), the newer fields pass through with checks, the server keeps 400 rows (300 announcements + 60 news). New `tests/unit/test-live-server.mjs` (6) runs the real server code on the database's row format. Server-only: phones need no update.

## 2026-12-11 · Claude · v48 deployed

- Merged #71 (`0403bbb`, CI all 5 jobs). Closed #70 (same goal, earlier interrupted run; never deployed) with a note. Deployed the collector (19:3x), applied `live_feed_polish` as **20261211141903** (`CHECKSUMS.md5` 33, test expects 33), deployed stage and production (19:49).
- **Runs 20:00 and 20:15 Colombo:** Daily News back (9 stories, after the move to dailynews.lk), The Island 19 local stories (no sport or foreign news), universities re-collected under the new filters with vacancies under Jobs (Colombo 8, Jaffna 8, Rajarata 8, Sri Jayewardenepura 8, Uva Wellassa 4, Wayamba 4, Peradeniya 1, SLIATE 2).
- After: 32 sources collecting, none failing; public feed 144 items (jobs 35, education 12, official 12, tax 7, local 5, alerts 4, events 4, trade 3, transport 3, services 1, news 58).

## 2026-12-11 · Claude · `claude/live-feed`: v48, feed quality and filtering

- Owner: "utilize these sources and update the entire feed ... organize the feed in a nice way that people can select and filter".
- **First collection of the v47 sources (18:15-18:45):** universities 60 items, news 31, BOI 3, SLIATE 2; no errors except Daily News ("refused: off-site address": its feed moved from www.dailynews.lk to dailynews.lk). Checked every new title: The Island's "Latest News" mixed in sport, foreign and celebrity stories; universities sent press releases (MoUs, rankings, visits); job posts ("Post of ...") were filed under Education.
- **Migration `20261211141903_live_feed_polish.sql`:** public row carries the source id (`si`); Daily News at dailynews.lk; The Island's "News" category without Foreign News, Sports, Life style, Fashion, Sat Mag; a title filter on all news sources (foreign politics, sport, celebrity); a wider title filter for universities; university and Island items removed to be collected again under the new rules.
- **Collector:** "Post of", walk-in interviews, temporary lecturer, demonstrator and internal vacancy go under Jobs. Probe shows where a feed redirects.
- **App v48** (rollback `release/index-v47.ts`): Filter button beside search and areas: sort (most relevant, newest first, closing soon), "with a closing or event date", sources grouped (Muslim institutions, Government, Safety/health/utilities, Universities and education, Local councils, News outlets, Other) with counts; saved on the phone. Shortcut chips show counts; active filters appear as removable tags; newest-first and News are grouped by day (Today, Yesterday, This week, Earlier); picking a news outlet shows its stories in All. Sections (urgent, deadlines, latest news) show when no filter is set.
- **Also in this PR (from #70, an earlier interrupted run of this session with the same goal, closed in favour of this one):** the collector accepts a move between `www.` and the bare domain of the same site (Daily News); ranking varies the sources (each further item from a source already shown sinks, except alerts and pinned items); records `live_more` as applied (**20261211124335**, `CHECKSUMS.md5` 32, test expects 32); older browser tests click cards in the LIVE list (not the hidden Today preview) and the v45 test compares contents, not order.
- **Tests:** DB all suites + polish check; unit 48/48 (`test-v48.mjs` 9, incl. skip patterns as JavaScript, www redirects, ranking variety); browser `test-browser-v48.py` 23/23; v47, v46, v45 and v43 suites pass on v48 and on their own releases.

## 2026-12-11 · Claude · `claude/live-more`: v47, more sources and a News section

- Owner: as many authentic, useful sources as possible, a complete list with categories, and current news as small cards. Owner said LIVE changes need no further approval.
- **Probe of 196 candidates** (133 new: regulators, fuel and gas, all state universities, 24 municipal councils by the `*.mc.gov.lk` pattern, alternative provincial addresses, 21 news outlets): 28 WordPress APIs, 17 RSS feeds, 54 HTML-only, 80 unreachable, 13 refuse automated reads (403).
- **Registered** (`20261211124335_live_more.sql`): Public Utilities Commission (tariffs, outages), BOI tenders, National Blood Transfusion Service, SLIATE, Universities of Colombo, Jaffna, Sri Jayewardenepura, Rajarata, Wayamba, Peradeniya, Uva Wellassa (ceremonies, awards and sport skipped by title); News: Daily News, The Island (Latest News only), EconomyNext (Economy, Consumer Affairs), Newswire (News without International and sport).
- **News rules:** category `news`, never marked official, expires after 48 h, feed keeps 300 announcements plus at most 60 news items, teaser = outlet's own excerpt cut at 200 characters, always linked; collector gives news no title hints. Left out: Jaffna Muslim, Madawala News (community sites without verifiable editorial standards); Ada Derana, Thinakaran, Dinamina, Virakesari, Tamil Mirror (403 to automated reads); Newsfirst, Daily Mirror, Hiru, Lankadeepa (no feed); Vidivelli (timeout).
- **App v47** (rollback `release/index-v46.ts`): News chip; All shows "Latest news" (3 small cards, View all) between deadlines and official announcements; news only in the reader's language, else English; never in the ranked list or the Today preview; story sheet says it is a news report, not an official announcement, and links to the full story. Staff portal knows `news`.
- **Tests:** DB `live_more.test.sql` 10/10 and all earlier suites; unit 47/47 (`test-v47.mjs` 8); browser `test-browser-v47.py` 13/13; v46, v45, v45-sw, v43, qa and staff-live suites pass on the v47 page.

## 2026-12-11 · Claude · LIVE: everything automatic (owner: "For now make everything automatic, no need for my approval or review")

- Applied `live_all_automatic` as **20261211114523**: Police, Ministry of Health and NTC moved to level A like every other collected source; the 3 NTC items waiting for review published. After: 0 sources below A, 0 items in review, public feed 40 items. `CHECKSUMS.md5` 31 lines, test expects 31.
- Still held back by design (not a review step): an item whose place cannot be decided would wait as "unknown"; no current source can produce one (every regional source has districts).
- Owner also said future LIVE work needs no approval or review from them; agents still test, stage first, and record every change here.

## 2026-12-11 · Claude · page-source dates corrected (owner: "Yes, I approve everything", then "Go")

- Merged #66 (`e588864`), deployed the collector from it (15:36), applied `live_pages_dates` as **20261211101509** (15:45; the first attempt waited on a Supabase confirmation that went unanswered and applied nothing). File renamed, `CHECKSUMS.md5` 30 lines, test expects 30.
- **Run 16:00 Colombo:** Inland Revenue 7 items, each with its own date (gaming levy 7 Dec, income-tax returns 29 Nov, filing 20 Nov, October payments 16 Nov); Colombo MC 5 items with the date from the end of the title (QR food-safety system 6 Nov, title without the date). No errors.

## 2026-12-11 · Claude · page sources deployed; date fix (`claude/live-pages-dates`, not deployed)

- Owner approved ("Yes i approve"): merged #65 (`fe4d133`), applied `live_pages` as **20261211093350** (file renamed, `CHECKSUMS.md5` 29 lines, test expects 29), deployed the collector from `fe4d133`.
- **First run 15:15 Colombo:** all four answered, no errors. Inland Revenue 6 items, Colombo MC 4 (regional, Colombo), NTC 3 (review), Immigration 0 (nothing in 30 days).
- **Found:** Inland Revenue items carry the next row's date (a few days off); Colombo MC prints the item's own date at the end of the link text, and one item took its neighbour's date. Fix: `config.date` (`before` / `title`, title date cut from the title) with tests from those shapes; migration `20261211101509_live_pages_dates.sql` sets it and re-collects the 10 items (applied, see above).

## 2026-12-11 · Claude · `claude/live-html`: LIVE official pages without a feed (built and tested, not deployed)

- Owner: "Finish those as well". Merged #64 (records). **Mistake:** merged it before its CI finished; it added the 28th checksum and broke `test-supabase-v21.mjs` (expects 27) on main. Fixed here (28).
- **Tags v45/v46:** the session's GitHub connection refuses tag pushes (twice). Owner to add them in GitHub Releases (`v45` = `c7d60fd`, `v46` = `bbe2155`).
- **Probe `--dump`:** lists dated or news-like links on HTML-only pages (workflow input `dump`, automatic on `claude/live-html`). Used to read the layouts of 21 sites.
- **Collector:** new kind `html_links` (`parseHtmlLinks`): links matching the source's pattern on its own host, scripts and comments removed first, date taken only from text within 60 characters of the link (title dates are treated as deadlines), plus the usual language, places and stated closing dates.
- **Migration** `20261211093350_live_pages.sql` (applied, see above): kind `html_links`; sources Inland Revenue (tax, A), Colombo Municipal Council (local, Colombo district, A; first local council), NTC (transport, B), Immigration (services, A).
- **Tests:** unit `test-live-pages.mjs` 6 (page shapes from the probe), all 46 unit suites; DB `live_pages.test.sql` 8/8 and every earlier DB suite.
- **Still not possible here:** translated summaries (no translation service connected), push notifications (needs a push service and Play/Apple accounts), District Secretariat sites (no HTTPS).

## 2026-12-11 · Claude · v45 deployed to production (owner approved: "Yes go ahead") (recorded late; replaces #62)

- Owner's phone still showed v44 behaviour (no LIVE tab, "July 1, 1448 BC"). Cause: v45 was only on stage; the phone ran v44's offline worker, which serves the saved copy on slow connections. LIVE setting was `enabled: true` since 06:49 UTC.
- CI on #61 passed. Merged #61 (`c7d60fd`), pushed it to `claude/deploy-production` → success; `muslim-lanka-web` version 43, 13:09 Colombo.
- Phones with v44's worker may need the app closed and reopened twice (or site data cleared once) to pick up v45; later updates arrive through the fixed worker.

## 2026-12-11 · Claude · v46 deployed (owner approved: "Yes, I approve")

- Merged #63 (`bbe2155`; CI passed all 5 jobs).
- **Database:** `live_official` applied through the connector as **20261211085205** (file renamed; `CHECKSUMS.md5` 28 lines). After: 14 sources (12 with a verification note), feed 22 items, all marked official.
- **Deployed from `bbe2155`:** `claude/deploy-live-sync` (collector version 2), `claude/deploy-production` (`muslim-lanka-web` version 44), `claude/deploy-staff` (version 9). All three workflows succeeded.
- **First collection, 14:30 Colombo:** all six new sources answered from Supabase with no errors: Department of Labour 2 items, Northern Provincial Council 1 (regional, its 5 districts), Customs, Water Board, Police, Health 0 new (nothing within their age windows). Earlier sources unchanged.
- Stage already ran v46 (`44334df`).

## 2026-12-11 · Claude · `claude/live-official`: v46, LIVE official sources and localization (built and tested, not deployed)

- **Owner request (11 Dec):** "Muslim Lanka LIVE: official information and localized announcement system" (24 categories, source registry, localization, Important Dates, laws, ranking). This branch is the first part: audit, verified sources, localization, dates, ranking.
- **Audit:** 8 sources, 6 collecting; 31 items published (ACJU 15, DMC 10, SLBFE 6); MRCA has posted nothing since 7 Aug.
- **Source probe:** `data/live-source-candidates.json` (88 official candidates: national, Muslim, emergency, education, welfare, 9 provinces, 25 District Secretariats, 2 councils) and `scripts/live-sync/probe-sources.mjs`, run by `.github/workflows/live-probe.yml` (read-only). Result: 9 WordPress APIs, 5 RSS feeds, 26 HTML-only, 48 unreachable from GitHub (all `*.dist.gov.lk` have no HTTPS). Details in `docs/LIVE-SOURCES.md`.
- **Database** (`20261211085205_live_official.sql`, applied as recorded above): 9 more categories; source scope, default districts, official flag, verification note, kind `rss`; item scope national/regional/unknown (never national by default for a regional source; unknown always reviewed), `auto_dates`; ingest takes districts and stated closing dates; utilities and transport notices expire after 7 days; `live_admin_sources_v2` (totals, coverage by district and category). Six new sources: Customs, Labour, Northern Provincial Council, Water Board interruptions (A), Police, Health (B).
- **Collector:** RSS/Atom parser; language from the script (`lang: auto`); WordPress category filters and category map; districts from ~90 place names in three languages; closing dates only from explicit wording with a full date. Generated function rebuilt.
- **App v46** (rollback `release/index-v45.ts`): header "Official information. Relevant to you."; follow several areas by district or province (phone only; the v45 district carries over); shortcuts All, Alerts, Dates, Laws & rules, Local, Jobs, Education, Muslim affairs, More; All starts with urgent alerts and upcoming deadlines; ranking by urgency, your areas, closing date and recency; cards show the place, official-source mark and "Closes in…"; item sheet adds countdown, "date taken from the notice", Add to calendar (.ics with a reminder the day before); search covers district names in all three languages. Staff portal knows the new categories.
- **Tests:** DB `live_official.test.sql` 25/25 (all earlier suites pass: 28, 39, 59, 28, 27, 69); unit 45/45 incl. new `test-v46.mjs` (15); browser `test-browser-v46.py` 33/33; v45, v45-sw, v43, v42, qa, v29 and staff-live suites pass on the v46 page. The v44 suite still runs on its own release (v46 changes the order on purpose).
- **Owner to check:** Tamil and Sinhala wording added in `12-live.js`.

## 2026-12-11 · Claude · `claude/live-lang`: v45, LIVE in the reader's language (owner approved: "Yes")

- `liveForLang` in `app/src/js/12-live.js`: per source, if any item has a title in the reader's language, items without one are hidden; sources with nothing in that language keep everything. Used by the LIVE list and the Today preview. Release v45 (rollback `release/index-v44.ts`); `test-v44.mjs` now reads the rollback copy, like earlier releases.
- Owner's phone (12:22) showed the old version and "July 1, 1448 BC". **Hijri:** `hijriLabel` used `Intl` with `calendar:'islamic-civil'`; that browser lacks the calendar. Now `hijriCivil` (tabular civil algorithm, Sri Lanka date) with the same month names; matches `Intl` islamic-civil every 8 h for 25 years. **Old version:** the service worker aborted the network after 6 s including the body download and then served the saved copy, so a slow connection never got the new page. Now the download continues in the background (`event.waitUntil`), the saved copy is shown after 10 s, and the next open is new. New `test-browser-v45-sw.py` (5, with a 14 s slow server).
- Tests: new `test-v45.mjs` (6) and `test-browser-v45.py` (7: EN/TA/SI list and preview, search); v44, v43, qa and v29 suites run on live-v45; unit 44/44; staff-live 28/28; mobile www 5/5.

## 2026-12-11 · Claude · LIVE automatic publishing (owner approved: "For now make all approvals automatic", then "Yes")

- Applied **20261211064440** (`live_auto_publish.sql`) through the connector: every collected source at level A (new items publish on arrival; `manual` stays B), the 29 review items published, and a trigger giving `alerts` items without an end time `expires_at` = source time + 24 h (also set on existing alerts). Tested first on the scratch DB (publish, expiry, feed).
- After: 29 published, public feed 20 items (older DMC warnings already expired). LIVE switch still off; the owner turns it on in the staff portal.
- To go back to review: `update public.live_sources set level = 'B' where id <> 'manual';` or per source in the staff portal.
## 2026-12-11 · Claude · v44 and staff portal deployed (owner approved: "completely deploy", "make it live")

- Owner made the repo public at 11:54 Colombo, which lifted the GitHub Actions billing block. CI on main (`e0164b0`, includes #58) passed every job.
- Pushed `e0164b0` to `claude/stage-deploy` → Deploy stage success; stage `?api=live` 200 (empty feed, 60 s cache), `?api=settings` shows `live: {enabled:false}`.
- Pushed `e0164b0` to `claude/deploy-production` and `claude/deploy-staff` → both success. Checked through the Vercel link: page is v44 (has the LIVE nav, hidden), `?api=live` 200 and empty; staff portal serves the LIVE tab.
- LIVE switch still off; 29 collected items wait in review. Owner reviews them in the staff portal, then turns LIVE on in App settings.

## 2026-12-11 · Claude · LIVE collection started (owner approved: "Yes go ahead and do until completion")

- **DMC flood filter** applied through the connector as **20261211060353** (`live_dmc_flood_filter.sql`, data only: `dmc-flood` config keeps warnings/alerts/minor/major/critical/Red/Amber, skips "Water level (& Rainfall)"). Checked against the real titles on the DMC page (all ten routine bulletins). Dry run afterwards: ok, 0 items. New unit test with those titles (14 tests).
- **Schedule** applied as **20261211060430** (`live_sync_schedule.sql`, renamed from `20261211030100`). `CHECKSUMS.md5` 26 lines.
- **First run, 06:15 UTC (11:45 Colombo):** cron succeeded; every source ok, no failures. Into review: ACJU 15, SLBFE 6, DMC landslide 6, DMC weather 2 (Red cyclone warning, lightning advisory). DMC flood 0, MRCA 0, HAC 0 (no new HAC changes). Published 0; public feed empty; LIVE switch still off.
- Local: unit 43/43, database suites incl. LIVE 69/69 (scratch DB now also applies the flood filter; the schedule needs pg_cron, not available there).
- **Still waiting for GitHub Actions:** staff portal (to review the 29 items) and v44.

## 2026-12-11 · Claude · LIVE collector deployed through the Supabase connector (owner's written exception)

- GitHub Actions still blocked (billing). Owner approved, in writing, deploying **only** `muslim-lanka-live-sync` through the Supabase connector as an exception to "function code goes through GitHub".
- First attempt failed to bundle (nothing deployed): the connector turned the `\u200b`/`\u2028`/`\u2029` escapes into raw characters. Fixed in source (`CONTROL_CHARS` built from code points), 13 tests pass, then deployed as **version 1** (verify_jwt off, like the other sync functions). Read back and compared by eye with the generated file (no checksum available through the connector).
- **Dry runs against the real sites (nothing written):** `acju` ok, 15 items in EN/TA/SI, fatwa categories excluded; ACJU's `date_gmt` equals `date` (site clock on UTC), so times are true UTC. `slbfe` ok, 6 items. `dmc-weather` ok, only the Red cyclone warning (routine forecasts skipped). `dmc-landslide` ok, 6 warnings. `dmc-flood` ok but 10 routine 3-hourly "Water level & Rainfall" bulletins: needs a warnings-only filter before scheduling. `mrca` ok, 0 items: its newest posts are from 7 Aug 2026 (it posts on Facebook).
- **Not done:** schedule (not applied), staff portal and v44 (need GitHub Actions). LIVE still switched off.

## 2026-12-11 · Claude · LIVE release, part 1 (owner approved: "Yes I approve")

- Merged #56 (`1d10db9`). GitHub Actions still refuses to start jobs ("recent account payments have failed or your spending limit needs to be increased"), so CI did not run; every unit, browser and database suite passed locally on the same commit.
- **Database:** `live` applied through the Supabase connector as **20261210214419** (file renamed; `CHECKSUMS.md5` 24 lines, md5 = file). Schema fingerprint (every LIVE function, column, constraint and source row) identical to a scratch database built from the file. Checked: LIVE switch off, feed empty, anon can run only `live_feed_public`/`live_item_public`, tables not readable, RLS on.
- **Waiting for GitHub Actions:** collector deploy and dry runs, schedule (`20261211030100_live_sync_schedule.sql`), staff portal, v44 stage and production. Nothing users see has changed.

## 2026-12-11 · Claude · `claude/live-plan`: Muslim Lanka LIVE phase 1, v44 (built, not deployed)

- **Owner decisions (11 Dec):** fifth LIVE tab plus a Today preview; all categories at the start, including other useful information; no international news for now; build Phase 1 on a branch, stage first.
- **Database** (`20261211030000_live.sql`, additive, not applied): `live_sources` (8 seeded), `live_items` (three languages, category, districts, dates, level A/B/C, status, pin, priority, source_changed, version), `live_reports`, `private.live_audit`; app setting `live` (off); `settings_save` re-created with the same rules plus `live`. Anon: `live_feed_public()` (published, unexpired, max 300) and `live_item_public(id)`. Service role: `live_sources_due`, `live_ingest` (review unless level A; changed published items only flagged; backoff on failure), `live_hac_digest` (one item per Colombo day from `hac_changes`, skipped for bulk days), `live_report` (5 a day per device, one per item). Administrator + aal2: `live_admin_list/save/create/merge/sources/source_set`, all audited. Schedule (`20261211030100_live_sync_schedule.sql`): every 15 min.
- **Sources** (checked live 11 Dec): ACJU WordPress REST with separate EN/TA/SI media-release and news categories (fatwa excluded); MRCA WordPress REST (RSS also works); SLBFE `wp/v2/slbfe-announcement` (its RSS is empty); DMC report tables (weather warnings only, landslide, flood; PDFs, Sri Lanka time); HAC changes from our mirror. The Met Department publishes PDFs only: not in phase 1.
- **Collector** `muslim-lanka-live-sync` generated from `scripts/live-sync/` (https on the source's own host only, same-host redirects, 2 MB cap, ETag/Last-Modified, 14-day window, `?dry=1&source=`); workflow `deploy-live-sync.yml`.
- **App v44** (`12-live.js`; rollback `release/index-v43.ts`): LIVE tab (search, chips, district, cards), Today preview under the Fajr card, item sheet, Share (share sheet or WhatsApp + copy), Save, Report; shared links `?live=<id>&lang=` open the item for anyone; server routes `?api=live` (cached 60 s at the edge), `?api=live&id=`, `?api=live-report` (device id hashed), Open Graph tags for shared links. Everything hidden while the switch is off. Phone build reads both routes from the production API.
- **Staff portal**: LIVE tab (Waiting, Published, Reported, All, Sources, + New announcement; edit in three languages; publish, reject, pin, withdraw, merge, mark checked; source health and settings; level A asks first) and a LIVE switch in App settings.
- **Tests:** DB `live.test.sql` 69 (plus all existing DB suites); `test-live-sync.mjs` 13; `test-v44.mjs` 9; `test-browser-v44.py` 35; `test-browser-staff-live.py` 28; `test-v23.mjs` learns the `live` setting; earlier browser suites re-run on the v44 page. 43 unit suites pass.
- **Owner to check:** Tamil and Sinhala wording written by Claude (`12-live.js`, HAC digest titles).

## 2026-12-11 · Claude · `claude/live-plan`: Muslim Lanka LIVE plan (no code)

- **Owner request (11 Dec):** master prompt for "Muslim Lanka LIVE". Per its own instructions, inspected first and wrote a plan for approval: `docs/LIVE-PLAN.md`, ROADMAP section.
- **Inspected (read-only):** repo, staff portal, sync functions, Supabase project (free plan, 30 MB, cron jobs `hac-directory-sync` and `qa-index-sync`, extensions incl. pg_cron, pg_net, PostGIS). No push or app links exist; no AI key.
- **Sources checked 11 Dec:** ACJU WordPress REST API works with separate EN/SI/TA media-release categories; DMC warnings RSS exists but is empty; Met advisories are PDFs; MRCA, SLBFE have no feeds; Sailan Muslim RSS works but is low volume; Ceylon Muslim's latest item is June 2026; ugc.ac.lk, documents.gov.lk, news.lk, slmmf.lk did not load or redirected.
- Nothing built, deployed or changed in the database.

## 2026-12-11 · Claude · release v43

- Owner approved in writing ("Yes I approve all", 11 Dec): merged #52 (`7e84c4c`), #53 (`e41952b`, after merging main to resolve the changelog) and #54 (`a796c9e`, after merging main). CI passed on main.
- **Stage:** `Deploy stage` run 48628557212 from `a796c9e`; `?api=qa&q=tawhid` answered normally. Stage HTML redirects to the Vercel host, so the page itself was checked by the browser suites.
- **Production:** `Deploy production` run 48631713494 from `a796c9e`. Attempt 1 failed before deploying (GitHub rate limit while installing the Supabase CLI); attempt 2 succeeded. Live check on muslim-lanka-live.vercel.app: Discover shows the Your space cards two per row, Ask a Scholar as one wide card, the HAC links as three cards. Rollback: `release/index-v42.ts`.
- #53's database change and staff portal were already in production from the earlier session; nothing more was deployed for it.

## 2026-12-11 · Claude · `claude/discover-cards`: v43 Discover links as compact cards

- **Owner request (11 Dec, with phone screenshots):** show the Discover entries as compact cards people can press.
- **CSS only** (`app/src/styles.css`, markup and JS unchanged): *Your space* is a two-column grid of cards (icon, title, two-line subtitle, small chevron); *Ask a Scholar* is one wide card; the three HAC links are three small cards in a row (✓ certified, ✕ cancelled). Cards shrink slightly when pressed. v42 was already live, so this is **v43** (`build.py --release 43`; rollback `release/index-v42.ts`, identical to the live v42).
- **Tests:** new `test-browser-v43.py` 40 (390 and 360 px × English/Tamil/Sinhala: two cards per row, inside the screen, HAC row, Ask a Scholar wide; every card still opens its sheet or tab; HAC links unchanged); v42, v41, v29 also run on the v43 page. Fixed `test-browser-v33.py`: "0 of 11 days" contained "1 days", so it failed on the 11th, 21st and 31st.

## 2026-12-11 · Claude · `claude/facility-review`: owner review page for masjid facility suggestions

- **Owner request (11 Dec):** a simple owner-only page to approve or reject facility suggestions instead of the Supabase Table Editor; owner approved deploying it completely ("Go ahead and deploy it completely").
- **Database** (`20261210184310_masjid_facility_review.sql`, additive): `facility_review_queue()` groups pending suggestions per masjid + facility with Yes/No counts and the current published value; `facility_review(osm_key, facility, 'yes'|'no'|'reject')` publishes an answer through the existing review triggers (or as `owner` if nobody reported that answer), rejects the other answer, and writes `private.masjid_facility_review_audit`. Both need an active administrator with an MFA (aal2) session, like `settings_save`.
- **Staff portal** (`muslim-lanka-staff`): new **Masjid facilities** tab, administrators only, opened first after sign-in; Publish Yes / Publish No / Reject with confirmation, map link. Setup note: one administrator account is enough for this tab.
- **Tests:** DB `masjid_facility_review.test.sql` 27 (anon, reviewer, no-MFA and no-user refused; counts; validation; yes/no/reject; owner answer; audit; no double review) plus all existing DB suites; `test-browser-facility-review.py` 17 (390 px and 360 px, cancel sends nothing, errors, reviewer can't see the tab, no JS errors); `test-supabase-v21.mjs`.
- The public app (`release/index.ts`) is unchanged.
- **Production (owner approved, 11 Dec):** migration applied as **20261210184310** (server md5 = file, `CHECKSUMS.md5` 23 lines); staff portal deployed by `Deploy staff portal` from `claude/deploy-staff`.
- **Owner account (owner request, 11 Dec):** the owner created their Auth user in the dashboard; Claude added it to `staff_members` as the only active `administrator`. The owner enrolls their own authenticator at first sign-in.

## 2026-12-10 · Claude · release v41

- Owner approved ("go ahead and don't wait for my approval", 10 Dec). Merged #49 (`5d281cb`) after CI passed, CI passed again on main, then `Deploy production` run 48508160234. Live check: `?api=qa&q=tawheed meening` → fuzzy results led by "What Is the Meaning of Tawhid?". Rollback: `release/index-v40.ts`.

## 2026-12-10 · Claude · `claude/v41-search-hac-dropdown`: v41 forgiving search, HAC list dropdown

- **Owner request (10 Dec, with phone screenshots):** the all-HAC list should be a dropdown; search should show near matches and survive misspellings.
- **Ask a Scholar search** (`server/index.template.ts`): `?api=qa&q=` now searches all question titles in memory (loaded from `qa_index_public`, kept 6 h). Per query word, a vocabulary word scores: exact 0, prefix 0.2, plural/stem or sound-alike key 0.3 (ee/i, oo/u, aa/a, c/k/q, ph/f, consonant+h, doubled letters), 1–2 letter edits 0.6 each (Damerau, 1 edit from 4 letters, 2 from 8). Small words are ignored unless the query is only small words. Titles need every word (one or two words) or 60% of them (three or more); full matches rank first. Numbers still use `qa_search_public`; if the index can't load, the old search answers. About 50–100 ms on 16,000 titles; answers cached 10 min.
- **HAC search** (`08-discover.js`): `mlNear` adds typo and sound-alike matches after the existing exact/prefix/contains tiers. Both searches run 350 ms after typing stops; tapping Scan, Restaurants, Alternatives or Search cancels a pending search (a bug the v29 suite caught).
- **HAC list:** `hacBrowse` is a `<details>` closed by default ("All HAC brands (N) ⌄"); rows are drawn when first opened, and the open state is kept while you search.
- **Ask a Scholar sheet:** the search box stays in place (its own element), so typing keeps focus while results update.
- **Tests:** `test-v41.mjs` 12 (misspellings, sound-alikes, stems, prefixes, near matches, speed, server route, page), `test-browser-v41.py` 11; `test-v29.py` opens the dropdown before counting rows; `test-v40.mjs` reads its rollback copy. 39 unit suites, 4 database suites, browser qa/v29/v36/v38/v39/v40/v41 pass.
- **Not done (owner asked, 10 Dec):** copying and translating IslamQA's full answers into the app without showing the source. IslamQA's content is "All Rights Reserved" with no reuse permission, so the app keeps linking to it with credit; see the reply in chat for options.

## 2026-12-07 · Claude · release: v38, v39, v40 and the phone in-app browser

- **Owner approved in writing ("merge and release all four").** Merged #43 (v38), #44 (v39, retargeted to main), #45 (v40, retargeted), then #47 (phone app; rebased on v40, conflicts in the logs and `build-www.mjs` resolved by keeping both).
- **Database:** `masjid_facilities` applied as **20261207153102** (file renamed, `CHECKSUMS.md5` 21 lines). Anon can read approved facilities; the suggestion queue and the suggest function stay private.
- **Stage:** `Deploy stage` from `bb9e4be` (v40): `?api=facilities` → `{"format":1,"items":[]}`, `?api=qa&cat=34` → 114 questions.
- **Production:** `Deploy production` run 47860802882 from `1bfceca` → `muslim-lanka-web` version 38 (release v40, rollback `release/index-v39.ts`). Live `?api=facilities` answers; `?api=qa&cat=258` → 275 questions.
- **Phone app:** `@capacitor/browser` is in `mobile/package.json`; the Android CI build compiled with it. Users get it with the next store build.

## 2026-12-07 · Claude · `claude/in-app-browser`: IslamQA answers open in an in-app browser (phone app only)

- **Owner request:** answers should open inside the app, not in the system browser.
- **Change:** `mobile/package.json` adds `@capacitor/browser` (^7). `mobile/scripts/build-www.mjs` adds `nativeOpenLink` to the phone build: a click on an `https://islamqa.info/` link calls `Capacitor.Plugins.Browser.open` (Chrome Custom Tabs / Safari View Controller, toolbar #194c3e). Other links, the web build and a missing plugin keep the normal link; if opening fails, it falls back to the system browser. No web release, so no version number.
- **Tests:** `mobile/scripts/test-www.mjs` 12 (new: opens islamqa.info in the plugin, leaves other sites alone, no listener on the web, no plugin = normal link, fallback). The plugin could not be installed here (no package network); the Android CI build installs it, runs `cap sync` and compiles the APK.

## 2026-12-07 · Claude · `claude/masjid-facilities`: v40 masjid facility icons with community suggestions

- **Owner request (screenshot of ChatGPT's "Option B" icons):** show facility icons under each masjid (ladies' prayer area, parking, wheelchair access, ladies' washroom); the community can suggest which facilities a masjid has.
- **Supersedes ChatGPT's PR #37**, which was built on the old layout (before the source build), conflicts with `main`, and used v39 (now the radius slider). Its icon drawings were reused; its branch was not touched. The owner decides whether to close #37.
- **v40:**
  - Approved facilities show as small icons under the mosque name, in a fixed order; tap shows the label and approval date ("Please confirm locally"). No icon means not confirmed.
  - **Suggest facilities** on every row (a small ＋ once icons exist): Yes / No / Not sure per facility; only Yes/No answers are sent, with no account, name or location. A random phone token, stored only as a hash, is used for limits.
  - Owner review in the Supabase Table Editor: set a suggestion's status to approved/rejected; approval publishes it. Guide: `docs/MASJID-FACILITIES.md`.
  - Ladies' washroom icon: woman figure + WC instead of hijab + WC, so it isn't confused with the ladies' prayer icon at 21 px.
  - Server: `GET ?api=facilities` (anon read, 2-minute cache), `POST ?api=facility-suggest` (validated, service role RPC). Mobile build reads both from the production API.
  - Migration `20261207153102_masjid_facilities.sql` (additive: 2 tables, 1 view, 1 function, 2 triggers). **Not applied** (needs owner approval).
- `test-v32/33/36.mjs` "server unchanged" checks now compare against `release/index-v39.ts`, since v40 adds server routes.
- **Tests:** `test-v40.mjs` 16; `test-browser-v40.py` 25 (icons, detail sheet, suggest flow, nothing sent without an answer, no location, TA/SI, 320/360/412 px, no JS errors); DB `masjid_facilities.test.sql` 28 plus the existing 28 + 39; all 34 unit suites; browser v39, v34, v29 against v40; mobile build 11.
- **Rebuilt as v40 (2026-12-07, owner request):** first built as v37; re-applied on top of v39 (#44) after v37 (Ask a Scholar) went live. `build.py --release 40`, rollback `release/index-v39.ts`. Migration renamed to `20261207153102_masjid_facilities.sql` so it sorts after the applied Ask a Scholar migrations (still not applied). Server: the facilities routes sit next to the `?api=qa` routes. `11-masjid-facilities.js` keeps its name and its place after `06-nearby.js`.

## 2026-12-07 · Claude · `claude/fajr-tab-next-to-today`: v39 Rijal Al-Fajr tab next to Today

- **Owner request:** put Fajr next to Today in the bottom bar and call the tab "Rijal Al-Fajr", because it is trending.
- **v39** (first release started with `build.py --release 37`; rollback `release/index-v38.ts`):
  - Bottom bar order is now Today · Rijal Al-Fajr · Nearby · Discover. Same button, icon and `aria-label`; it is only moved.
  - Tab label `fjNav` is the full name: "Rijal Al-Fajr" / "ரிஜாலுல் ஃபஜ்ர்" / "රිජාලුල් ෆජ්ර්". One CSS rule (`.nav-fajr`, 9.5px, may wrap to two lines) keeps it inside the button at 320px.
  - The owner switch still hides the tab. No server, data or database change.
- `test-v38.mjs` now checks against `release/index-v38.ts`; `test-browser-v29.py` accepts the new order. Deploy workflows run `test-v39.mjs`.
- **Tests:** `test-v39.mjs` 6 (order; button only moved; labels EN/TA/SI; nothing else in the page changed; server identical to v38), `test-browser-v39.py` 16 (order, opens tracker, selection, labels fit at 320/360/412 in EN/TA/SI, no JS errors); v38, v34 and v29 browser suites re-run on the v39 snapshot. All unit (34) and browser (33) suites pass. Not deployed.
- **Rebuilt as v39 (2026-12-07, owner request):** first built as v37; re-applied on top of v38 (language with one tap, #43) after v37 (Ask a Scholar) went live. `build.py --release 39`, rollback `release/index-v38.ts`. `test-v38.mjs` now reads its own rollback copy.

## 2026-12-07 · Claude · `claude/v37-language-tap`: v38 (first built as v37), language changes with one tap

- **Owner request (with screenshots):** picking a language and then pressing "Save language" is one step too many. A tap on the language should change it straight away, with English, Tamil and Sinhala each shown in their own language.
- **Change:** `openLanguage` in `app/src/js/00-core.js` now shows a radio group of three buttons (English / தமிழ் / සිංහල, with "EN", "Tamil · TA" and "Sinhala · SI" under them). A tap saves, repaints and closes, just as the Save button did. New `.lang-*` rules go at the end of `app/src/styles.css`. Nothing else in the page or server changed. This is the first release made with `tools/build/build.py --release 37`.
- **Tests:** new `test-v38.mjs` 6 (server identical to v37 apart from the page; no dropdown or Save; three options in their own scripts; only `openLanguage` and its styles changed; header EN/TA/SI kept) and `test-browser-v38.py` 18 (one tap applies Sinhala, English and Tamil; current option marked; remembered after reload; X changes nothing; Enter works; More > Language uses the same list; all visible at 320x568; no errors). The v36, v34 and v29 browser suites also run against v37. Fixes to older tests: `test-v36.mjs` reads `release/index-v36.ts` once it exists, like `test-v35`, and `test-browser-v29.py` taps the new option when there's no dropdown. All unit and browser suites pass. Nothing deployed.
- **Rebuilt as v38 (2026-12-07, owner request):** v37 went live with Ask a Scholar (#46), so this change was re-applied on the new main and built with `build.py --release 38` (rollback `release/index-v37.ts`). The `.lang-*` rules still go at the very end of `styles.css`, after the Ask a Scholar rules. `test-browser-qa.py` now picks a language with one tap too.
## 2026-12-07 · Claude · `claude/ask-a-scholar`: v37 Ask a Scholar (IslamQA index)

- **Owner request:** an "Ask a Scholar" Q&A section built from islamqa.info: questions by category, searchable, answers opening on IslamQA, new questions sent to IslamQA. Owner chose the links-only version (IslamQA is "All Rights Reserved"; a permission email was drafted separately) and placed it in Discover.
- **Database** (`20261207020910_qa_index.sql`, not applied): `qa_categories` (with owner-only `display_name` and `hidden`), `qa_questions`, `qa_question_categories`, `qa_sync_runs`, `qa_sync_stage`, lock; `qa_ingest` (service role, refuses a complete snapshot that drops >20%); `qa_index_public` (anon, compact). Schedule in a separate migration (`20261207065735_qa_sync_schedule.sql`), to apply only after a dry run.
- **Sync:** `scripts/qa-sync/` parser and batched walk of `/en/categories/topics` (topic pages only, 2 s apart, weekly); generated function `muslim-lanka-qa-sync` with `?dry=1`. Parents are inferred from answer sets. See `docs/QA-SYNC.md`.
- **App:** `?api=qa` (read-only, cached 1 h); `app/src/js/11-qa.js` sheet from a Discover entry: topic grid, sub-topic chips, word and number search, device-only saved list, IslamQA ask/open buttons, credit line; EN/TA/SI interface. Answers open in a new tab or the system browser (no frames: CSP; no in-app browser plugin in `mobile/` yet).
- **Release:** `build.py --release 37` (rollback `release/index-v36.ts`). PRs #43 and #44 also claim v37: whichever merges second rebases and rebuilds as v38. `test-v32/33/36` now read their own rollback copy, as the server changed for the first time since v31.
- **Going live (2026-12-07, owner approved in writing):** migrations `qa_index` (20261207020910), `qa_ingest_where_fix` (20261207045145), `qa_per_topic` (20261207065708) and `qa_sync_schedule` (20261207065735) applied; `muslim-lanka-qa-sync` deployed through `claude/deploy-qa-sync` (new workflow `deploy-qa-sync.yml`). The dry run and first runs found five real-world problems, all fixed with tests: relative `?page=` links, "Answers : N" after names, parents don't repeat sub-topic answers (parent = linking page), PostgREST's 1000-row limit (stalled at 1035 pages), and pg-safeupdate refusing an UPDATE without WHERE (the first full crawl was lost because pages were cleared before the save; now kept until saved). First sync saved: 268 topics, 15,757 questions (incomplete flag: a few pages failed, so nothing is removed). App changed to load one topic at a time (owner decision): topics, then a topic's own questions with sub-topic tiles, server-side search. v37 on stage.
- **Tests:** `test-qa-sync.mjs` 11 (synthetic HTML in islamqa.info's link patterns; the shell can't reach islamqa.info), `test-qa-api.mjs` 5, database 33 (`db-test.sh`), browser `test-browser-qa.py` 25 (EN/TA/SI, saved, search, unavailable). All unit suites (35), database suites, and browser v27/v29/v34/v36 against the v37 page pass. Nothing applied or deployed. Tamil and Sinhala strings need a native-speaker check.

## 2026-12-07 · Claude · `claude/source-build`: build the release from source (no app change)

- **Owner request:** continue the restructure: replace the patch-the-previous-release build with real source files.
- **Problem:** each `build-vNN.py` edited the previous `release/index.ts` with string replacements, so the only full copy of the app was a 780 KB generated file. Sources had already drifted: `v34/fajr.js` no longer matched what v35/v36 shipped.
- **Now:** v36 is split, byte for byte, into `app/src/page.html`, `app/src/styles.css` and 11 script parts in `app/src/js/` (order and version in `app/src/build.json`), plus `server/index.template.ts` (56 KB, the Edge Function without the page). ACJU monthly and Ramadan times and the mosque snapshot are no longer pasted copies: the build reads them from `data/` (the ACJU times are packed as before).
- **`tools/build/build.py`:** builds `release/index.ts` and `app/snapshots/live-vNN.*`; `--check` fails if they don't match the sources; `--release NN` keeps the current release as `release/index-v(NN-1).ts` and starts version NN. `npm run build` / `npm run build:check`.
- **Safety:** `build.py --check` runs first in `scripts/test-unit.sh` (CI) and in both deploy workflows before anything deploys. The mobile build and `scripts/regression.sh` now read the version from `app/src/build.json`; `mobile.yml` triggers on `app/src/**` and `app/snapshots/**`.
- **Moved:** `app/features/fajr/` → `tools/build/v34-input/` (it is only the v34 build's input). Old `build-vNN.py` scripts stay as history; README and CLAUDE.md say not to add new ones.
- **Tests:** new `tests/unit/test-build.mjs` 7 (repo in step; parts listed; data not pasted into source; a source change without rebuild is caught; a data change reaches page and server; missing/doubled markers stop the build; `--release`). The rebuilt `release/index.ts` is byte-identical to v36 on `main` (same sha256). All unit and browser suites pass. Nothing deployed.

## 2026-12-06 · Claude · `claude/repo-structure-v2`: tidy the repository layout (no app change)

- **Owner request:** review the repo structure as a senior full-stack developer and reorganise it; owner approved merging in chat.
- **What moved** (`git mv`, history kept): app snapshots → `app/snapshots/`; tracker source `v34/` → `app/features/fajr/`; service workers, Android bridge JS and nearby module → `app/…`; build scripts → `tools/build/`; Android projects → `native/android-v21|v22/`; ACJU and mosque data → `data/acju|mosques/`; their generators → `pipelines/`; tests → `tests/unit|browser/` (old saved results → `tests/results/`); release notes and the HAC handoff → `docs/`.
- **Not moved:** `release/` (deploy workflows and rollback steps use it), `bridge-v20/` (Vercel deploys from it), `mobile/`, `supabase/`, `scripts/`.
- **Path references rewritten** in build scripts, tests, workflows, `mobile/scripts/build-www.mjs`, `scripts/regression.sh` and current docs. Strings that end up inside the release were not touched. History (this log, CHANGELOG, audits, old release notes) keeps the old names.
- **One test list:** `scripts/test-unit.sh` and `scripts/test-browser.sh`; CI and the new root `package.json` (`npm test`, `npm run test:browser`, `npm run build`) call them. README layout and test sections rewritten, plus a checklist for starting the next release.
- **For every agent from now on:** new build scripts go in `tools/build/`, snapshots in `app/snapshots/`, tests in `tests/unit|browser/`, and new suites are listed in `scripts/test-*.sh` (not in `ci.yml`).
- **Tests:** all CI suites pass through the new scripts; `npm run build` regenerates `release/index.ts` and the newest snapshot byte-identical to `main`. Nothing deployed.

## 2026-12-06 · Claude · `claude/record-v35`: v36 deployed to production

- **Owner approved in chat** ("I approve merging PR #40 and deploying v36 to production"). CI on PR #40 was all green; PR #40 merged (`447e697`).
- `Deploy production` run 47681930788 (v29–v36 checks) → `muslim-lanka-web` **version 36**, byte-identical to `release/index.ts` (sha256 `09c27381…`).
- Not checked in the live browser: the slider only shows with location, and the test browser has none. The slider is covered by `test-browser-v36.py` (20).
- Rollback: `release/index-v35.ts`.

## 2026-12-06 · Claude · `claude/radius-slider`: v36 Nearby radius slider

- **Owner request (screenshot of v35):** use a slider for the radius instead of the 5/10/25/50 km buttons, which wrapped onto two lines on the owner's phone.
- **v36** (`build-v36.py` over `release/index-v35.ts`):
  - One range input from 1 to 50 km in 1 km steps, with "Within {r} km" beside it on one line. The list and status update as it moves.
  - The choice is saved as `ml.mosqueRadius`, the same key as v35, so a saved 5/10/25/50 carries over. The default is 10.
  - The slider is built once per language, so dragging never loses the thumb. It has an `aria-valuetext` of "{r} km".
  - EN/TA/SI. Nothing else changed; no server or database change.
- `test-v35.mjs` now checks against `release/index-v35.ts`. CI, regression, mobile build and deploy checks use v36.
- **Tests:** `test-v36.mjs` 8, `test-browser-v36.py` 20 (one slider, 1–50 step 1; label and slider on one line, 36px+ tall; at one glance; drag to 1 and 50 km; keyboard; screen-reader text; remembered; a v35 25 km choice carries over; hidden without location and while searching; TA/SI; 320/360/412 widths; no data sent; no JS errors). All web CI steps run locally; browser v35/v34/v29 and mobile 5. Not deployed.

## 2026-12-06 · Claude · `claude/record-v35`: v35 deployed to production

- **Owner approved in chat** ("I approve merging PR #36 and deploying v35 to production").
- First CI run on PR #36 failed: `test-v34.mjs` required the mobile build to read `live-v34.html`, and v35 moved it to `live-v35.html`. The check now accepts any later build; every web CI step was re-run locally, and the second CI run was all green.
- PR #36 merged (`acd4466`). `Deploy production` run 47679027856 (v29–v35 checks) → `muslim-lanka-web` **version 35**, byte-identical to `release/index.ts` (sha256 `fe3dcdb8…`).
- **Live check** (500×900, no location in the test browser): the three small tiles sit in one row; the status reads "Turn on location to see mosques near you, or search by name."; the search hint is "Search mosques by name"; there is no update button; the credit line ends "mapped places, not the official register". With location, the radius buttons and "{n} mosques within {r} km" were checked in `test-browser-v35.py`.
- Stage was not deployed for v35 (owner approved production directly). Rollback: `release/index-v34.ts`.

## 2026-12-06 · Claude · `claude/compact-nearby`: v35 compact Nearby tab

- **Owner request (screenshots):** the Nearby mosques / Qibla bearing / Halal places cards should be small so everything shows at one glance; remove "Update map directory"; replace the long "Saved island-wide map directory · 535 · 2026-12-04 … within 25 km" text with something simple; have a radius.
- **v35** (`build-v35.py` over `release/index-v34.ts`):
  - Nearby header tightened; the three cards are one row of small tiles (icon + name; the subtitles and arrows are hidden).
  - The "Update map directory" button is removed. The directory still refreshes quietly through the existing `loadMosques()`, as before.
  - The status is one line: "{n} mosques within {r} km" (or "Nearest 25…"), "Turn on location to see mosques near you, or search by name.", or "No mosque found with that name."
  - Radius buttons 5/10/25/50 km, default 10, saved on the phone as `ml.mosqueRadius`; up to the nearest 25 are listed.
  - "Mapped places, not the official register" moved into the small OpenStreetMap credit line. The search hint is now "Search mosques by name". EN/TA/SI.
  - No server or database change.
- `test-live-v22.cjs` now sets the 25 km radius its old check expects. `test-nearby-v22.cjs` checks v22's status wording, which the owner asked to remove, so it now runs only on `live-v22.mjs` and not in the regression run against the newest build; `test-v35.mjs` covers the same behaviour. `test-v34.mjs` checks against `release/index-v34.ts`. CI, regression, mobile build and deploy checks use v35.
- **Tests:** `test-v35.mjs` 11, `test-browser-v35.py` 24 (one row of tiles under 80px; tiles, status, search, radius and the first mosques above the bottom bar at 390×844; no update button; short status; radius filters and is remembered; capped at 25; search message; no location; TA/SI; 320×568, 360×640, 412×915; no data sent; no JS errors). Browser v34 (78), v29 (60) and the zone picker on v35, regression, unit v22/v30–v35, mobile 11 + 5. Not deployed.

## 2026-12-06 · Claude · `claude/record-v34`: v34 deployed to stage and production

- **Stage:** `claude/stage-deploy` → `Deploy stage` run 47673134149 → `muslim-lanka-combined-stage` **version 32**, byte-identical to `release/index.ts` (sha256 `2ca8decc…`). Stage redirects browsers to live, so screens were checked in headless Chrome (`test-browser-v34.py` 78).
- **Owner approved in chat** ("approve merging PR #34 and deploying v34 to production"). CI on PR #34 all green (web, DB, Android, APK, headless Chrome). PR #34 merged (`ede3166`).
- **Production:** `claude/deploy-production` → `Deploy production` run 47673674396 (v29–v34 checks ran first) → `muslim-lanka-web` **version 34**, byte-identical to the repo's `release/index.ts`.
- **Live check** (muslim-lanka-live.vercel.app, 500×900, 22:05 Colombo):
  - The Today card shows "Choose ACJU zone" until a zone is confirmed.
  - After confirming zone 07 it shows "Prepare for Fajr · Tomorrow · Fajr 4:45 AM · Sunrise 6:08 AM · Fajr in 6 h 39 min".
  - The Fajr tab shows the tagline, the night state with "Record today" and the reminder summary, the week strip (today outlined), stats, all eight journeys (40 pre-selected), the collapsed calendar, milestones 1–1000 ("Next: First Fajr"), reminders, privacy/backup and the footer.
- Rollback: push `release/index-v33.ts` as `release/index.ts` to `claude/deploy-production`.

## 2026-12-06 · Claude · `claude/rijal-al-fajr-2`: v34 Rijal Al-Fajr 2.0

- **Owner brief:** "MUSLIM LANKA — RIJAL AL-FAJR 2.0" (premium redesign, time-aware states, journeys, statistics, calendar, milestones, reminders, privacy/backup, EN/TA/SI, staging only).
- **Audit findings (v33):**
  - The tracker allowed recording today at any time, including before Fajr.
  - A future challenge was described as "started {date}" in the picker.
  - The calendar toggled a day on a single tap, which made accidental changes easy while scrolling.
  - There was no backup.
  - Bedtime and follow-up reminders did not exist.
  - Older releases' `fjClean` drops unknown fields on write, so new data had to live outside `ml.fajr.v1`.
- **v34** (`build-v34.py` over `release/index-v33.ts`):
  - The tracker is rewritten in `v34/fajr.js`, `v34/fajr.css` and `v34/strings.json`, and swapped in for the v31–v33 block.
  - The new Today card is compact (~88px vs ~135px).
  - Storage is split: `ml.fajr.v1` keeps the v2 shape; `ml.fajr.x1` holds timing, journeys (pauses), history, tracking start and reminders, so a rollback to v33 loses nothing.
  - Daily states A/B/C/D/E/Z use `activeEntry` (ACJU, confirmed zone) and Asia/Colombo.
  - Journeys are date windows with pause/extend/end/restart and history.
  - Consistency counts from the later of the period start and the first day of tracking.
  - The calendar is collapsed, and a tap opens an editor.
  - Milestones go up to 1000.
  - Wake-up and at-Fajr reminders reuse `state.preferences.fajr`. Night-before, bedtime and follow-up reminders are new: on the web they use a foreground scheduler, and on Android they go through `fjNativeEvents` (`mobile/scripts/build-www.mjs` now adds them to `nativePlan`, with their own discreet title and body).
  - Backup export/import is validated, plus delete all and a privacy page.
  - No server, database or Supabase change. Masjid platform untouched.
- **Not done, documented in `docs/RIJAL-AL-FAJR.md`:**
  - No biometric/PIN lock: it is not possible from a web page, and a PIN in the same storage would be false security.
  - No dark theme in the app: the tracker uses `--fj-*` variables ready for one.
  - Reminders are best effort.
- **Tests:**
  - `test-v34.mjs` 22: server unchanged; nothing outside the tracker changed; no network or other storage in tracker code; strings in 3 languages with matching placeholders; no religious claims; states A–E/Z at boundary minutes; no premature or future records; v2 compatibility both ways; rollback adoption; corrupt storage; journey maths incl. pauses, future starts and lifetime; stats definitions; backup validation; reminder events.
  - `test-browser-v34.py` 78: real Chrome with a fixed clock through B→C→D→E→A, Z, v33 data, week strip, calendar colours and Monday start, editor, journeys incl. custom/finished/restart, milestones, reminders saved into the app's settings, export/import/delete, privacy page, hide, owner switch, midnight, TA/SI, 320×568 and 412×915, no data in requests, no JS errors.
  - Also run: browser v29 and zone picker on v34; v32/v33 suites on their own pages; test-v30…v33, zone picker; regression; mobile 11 + 5.

## 2026-12-06 · Claude · `claude/fajr-first-milestone`: v33 first-milestone wording + restaurant directions

- **Owner request:** fix the Rijal Al-Fajr milestone line, which read "Next: 1 days (1 to go)" with nothing recorded.
- **v33** (`build-v33.py` over `release/index-v32.ts`, the v32 on main including PR #30's compact zone picker): when the next milestone is the first one, the line says "Next: First Fajr" / "அடுத்தது: முதல் ஃபஜ்ர்" / "ඊළඟ: පළමු ෆජ්ර්". Nothing else changes; server and storage untouched.
- **Owner report: restaurant directions "not accurate".** Checked the HAC data: distances are correct straight-line distances from the phone to HAC's pins (e.g. about 12 km Nawalapitiya→Gampola; road is longer), but some of **HAC's own pins are wrong**: "Caravan Fresh - Thihariya" is pinned near Kadugannawa (7.2529, 80.4974), about 50 km from Thihariya (Gampaha district); outlet pairs in Horana, Negombo, Chilaw, Kochchikade and Piliyandala sit 20–40 km apart (one of each pair is misplaced); 84 outlets are alone in their town and cannot be cross-checked. Fix in v33: Directions send Google Maps the outlet's **name and address** ("Caravan Fresh - Thihariya, NO 126 E, Kandy Road, Thihariya, Sri Lanka") instead of HAC's pin, and the restaurants list says distances are approximate straight-line. Mosque directions (OpenStreetMap pins) unchanged. Sorting still uses HAC's pins, so a wrongly pinned outlet can still appear in the wrong place in the list until HAC corrects it.
- `test-zone-picker.mjs` now checks against `release/index-v32.ts` once v33 exists, and `test-browser-zone-picker.py` accepts `APP_HTML`. CI, regression, mobile build and deploy checks use v33.
- **Tests:** `test-v33.mjs` 6 (server unchanged, only these changes differ from v32, directions URL from name+address without pin or user location, strings in 3 languages, the milestone rule for 0/1/29/365), `test-browser-v33.py` 12 (milestone EN/TA/SI; restaurants from Nawalapitiya with the real HAC entries: nearest first, straight-line note, Thihariya directions by name and address, no location in links or requests), `test-browser-v32.py` 82 and the zone picker suites on v33, browser v29/v27 on v33, regression, all CI unit suites, mobile 11 + 5.
- **Production (owner approved in chat):** PR #32 merged (`7796fa9`). `Deploy production` run 47669536373 (v30–v33 tests ran first) → `muslim-lanka-web` (= app v33), release sha256 `44ebd505…` identical to the repo. Live checks: Fajr tab shows "Next: First Fajr" with nothing recorded; Discover search for Caravan Fresh shows Directions links that search Google Maps by name and address (e.g. "Caravan Fresh - Alexandra Place, No.59/A, C.W.W.Kannangara Mw., Colombo 07, Sri Lanka"), with no pin or location in them. Stage not updated. Rollback: `release/index-v32.ts`.

## 2026-12-06 · ChatGPT · `chatgpt/compact-acju-zone-picker`: compact ACJU zone picker

- Owner requested only the ACJU zone dropdown, without the explanatory wording. The picker shows one localized title, an accessible dropdown containing all 13 unchanged zones, and the existing explicit confirmation button. No GPS prompt, reference-city text, extra paragraphs or repeated label in this sheet. Location remains available elsewhere; selection and prayer-confirmation rules unchanged.
- Updated the v32 build and synchronized extracted HTML/JS plus `release/index.ts`. Server code and storage format unchanged. The previous exact v32 remains at `b4d1646e` for rollback. Separate security-hardening PR #29 must be rebased/combined before release if it lands first.
- Tests: Node syntax check, release HTML/JS consistency, three localized picker/confirmation/persistence tests passed locally. Added browser regression to CI; local Chromium executable missing, so full real-browser and suite checks are pending. No stage or production deployment.

## 2026-12-06 · Claude · `claude/fajr-tab-compact-hero`: v32 Fajr tab and compact Today

- **Owner request:** Rijal Al-Fajr as its own bottom tab; a much smaller next-prayer card so all prayer times show at a glance; a smoother feel.
- **v32** (`build-v32.py` over `release/index-v31.ts`): bottom bar Today · Nearby · Discover · **Fajr**. The v31 tracker sheet now renders inside the Fajr tab (`fjRenderTab`), with the day's Mark / Alhamdulillah / optional where at the top; "Open tracker" and Discover > Rijal Al-Fajr open the tab; the owner switch hides the tab button too. Next-prayer card on Today: about 225px → 95px (prayer, time, countdown and the zone/status line; the ring and its Qibla button removed because the sticky bar shows the same and opens Qibla), hidden at 690px height or less; tighter topline/table spacing; one-line Hijri date. "Prayer page saved for offline use" floats for 4 s when online instead of a permanent line (stays while offline). Tab fade, press feedback and progress animation, all off with reduced motion. Card chips fixed (even row under their label). Prayer-time markup unchanged; server and storage unchanged.
- Measured (headless, no offline line): last prayer row above the bottom bar at 360×640, 375×667, 390×680, 390×707 (owner's phone), 412×780, 430×860. Not at 360×560 (about 20px short).
- `test-browser-v29.py` accepts the extra fajr tab; `test-v31.mjs` checks against `release/index-v31.ts`. CI, regression, mobile build and deploy checks use v32.
- **Tests:** `test-v32.mjs` 10, `test-browser-v32.py` 82 (v31 paths in the tab, four tabs, compact card, all six times visible at 6 phone sizes, card shown only with room, tab ↔ card sync, owner switch hides the tab, EN/TA/SI tab labels, offline note disappears, reduced motion, midnight, small screen, no data sent), browser v29/v27/v26/v25 on v32, v29 and v31 suites on their own pages, regression, all CI unit suites, mobile 11 + 5.
- **Production (owner approved in chat, directly without stage):** PR #27 merged (`b4d1646`). `Deploy production` run 47661305592 (v30/v31/v32 tests ran first) → `muslim-lanka-web` **version 31** (= app v32), release sha256 `b217be16…` identical to the repo. Live check at 500×900: compact card, all six prayer times visible on opening, four tabs; the Fajr tab shows the mark button, totals, calendar, milestones, challenges, reminders, Show on Today, privacy note and Delete. Found (also in v31): with zero Fajrs the milestone line reads "Next: 1 days (1 to go)" instead of naming First Fajr; cosmetic, fix to follow. Rollback: `release/index-v31.ts`.
- **Later the same evening (observed by Claude while recording this):** `muslim-lanka-web` was redeployed as **version 32** and stage as **version 31**, both with entrypoint `source/index.ts`, i.e. not through `deploy-*.yml`. The live site shows ChatGPT's compact ACJU zone picker (PR #30) together with every v32 feature (Fajr tab, compact card, four tabs). PR #30's log entry says no deployment was made; whoever deployed should record the deployment IDs. Rollback for the picker alone: commit `b4d1646`.

## 2026-12-06 · Claude · `claude/rijal-al-fajr-tracker`: v31 private Rijal Al-Fajr tracker

- **Owner decision (revised scope):** shelve the masjid platform; build a private, device-only Fajr tracker. Principle: encourage worship without monitoring the worshipper. Plan: `docs/RIJAL-AL-FAJR.md` (rewritten).
- **Audit before building:** v30 (live) stores My Fajr on the phone only and sends nothing; the only server piece is the owner switch `fajr` (no prayer data). Phase 2 (My Masjid) was never finished, applied or deployed; the draft is parked on `claude/my-masjid-phase2` (migration not applied, no production tables).
- **v31** (`build-v31.py` over `release/index-v30.ts`): the v30 card is replaced in place (same position, under unchanged prayer times) by "Rijal Al-Fajr · رجال الفجر": one big Mark button, "Alhamdulillah! Fajr completed.", optional private At the masjid / Elsewhere, Undo, compact challenge bar, Open tracker. Tracker page: totals, current and longest streak, still to go, month calendar (tap past days to record or correct; future disabled), month progress, milestones 1/7/15/30/40/100/365, challenges 7/30/40 (suggested)/100/365/continuous starting today, tomorrow or a chosen date, reminders (existing settings), Show on Today, privacy note, Delete all tracker data. Discover > Your space entry. Same key `ml.fajr.v1`, v:2, v30 records kept. Server untouched (byte-identical apart from the page).
- Bug caught by the new tests and fixed before release: an impossible date in storage threw inside the sanitiser, which would have shown an empty tracker and let the next save wipe the history. Dates are now validated without throwing; a bad entry is dropped alone.
- **Android:** `mobile/scripts/setup-native.sh` turns off cloud backup and device transfer for the Capacitor app (`allowBackup="false"` + data extraction rules excluding everything). The older native build already had backup off.
- CI, `scripts/regression.sh`, the mobile build and the deploy checks now use v31 (`test-v31.mjs` added). `test-v30.mjs` compares its rollback check against `release/index-v30.ts`.
- **Tests:** `test-v31.mjs` 17 (no server change, v30 migration, cleaning incl. impossible dates, one entry per date, streaks across months and years, cumulative challenges, future start, continuous, wrong phone clock, milestone and length lists, no network/analytics/console in tracker code, v30 card fully replaced, prayer times unchanged, strings in 3 languages + Arabic title), `test-browser-v31.py` 54 (marking, optional where, undo, reload, v30 data, calendar mark/unmark/no future, month nav, milestones, every challenge length, future and chosen dates, completion despite misses, hide and Discover entry, delete, broken storage, reminders link, EN/TA/SI without overflow, owner switch, no request carries tracker data, no POSTs, midnight in Colombo with a UTC phone, 320×568), browser v29/v27/v26/v25 on v31, regression, all CI unit suites, mobile 11 + 5, setup script checked on a sample manifest. Not on a real phone.
- **Stage (owner's written instruction in the revised scope):** `Deploy stage` run 47656008532 from this branch (`a273af4`) → `muslim-lanka-combined-stage` **version 30**, release sha256 `ac0ca40c…` identical to the repo; v31 tests ran before the deploy. Production `muslim-lanka-web` unchanged (version 29 = app v30). The stage page redirects browsers to the live site, so visual checks use the Android debug APK from mobile run 47655727041 (artifact `muslim-lanka-android-debug`, built from live-v31.html) or the screenshots. Production waits for the owner's explicit approval.
- **Production (owner approved in chat):** PR #25 merged (`2a20fd7`). `Deploy production` run 47656859108 → `muslim-lanka-web` **version 30** (= app v31), release sha256 `ac0ca40c…`, identical to stage. Live checks on muslim-lanka-live.vercel.app: prayer times unchanged; the Rijal Al-Fajr · رجال الفجر card under them; Mark → "Alhamdulillah! Fajr completed.", "1 total", optional where; the tracker opens with totals, calendar (6 Dec completed, future days disabled), milestones, the challenge picker with 40 suggested, reminders, Show on Today, privacy note and Delete. Test mark removed with Undo. Rollback: `release/index-v30.ts`.

## 2026-12-06 · Claude · `claude/my-fajr-phase1`: v30 My Fajr (Rijal Al-Fajr phase 1)

- **Owner decision:** build Rijal Al-Fajr in phases, simplicity first (plan: `docs/RIJAL-AL-FAJR.md`). Phase 1 is personal and login-free.
- **v30** (`build-v30.py` over `release/index-v29.ts`, the rollback copy): a "My Fajr" card at the end of Today, under the prayer times (nothing above it moved). "Did you pray Fajr today?" At masjid / At home (one tap, Undo), streak and total, 7/30/40 day challenges counted as days prayed since the start (a missed day never erases progress), a gentle missed-day line, "Fajr reminder" opens the existing reminder settings. Saved on the phone only (`ml.fajr.v1`, sanitised on read); no fetch anywhere in the module. EN/TA/SI. An earlier draft put the card above the prayer table; it pushed prayer times below the fold, so it moved.
- **Owner switch:** client `mlRemote.fajr` (default on) and server `?api=settings` → `fajr:{enabled}` (missing row = on). Migration `20261206125023_app_settings_fajr_switch.sql` adds the key and validation (applied after owner approval; see "Released" below). v30 works without it.
- Version-pinned tests adjusted the way earlier releases did: `test-v23.mjs` ignores the new `fajr` block; `test-v29.mjs` compares its rollback check against `release/index-v29.ts` once v30 exists. CI, `scripts/regression.sh`, the mobile build and `mobile.yml` now default to v30.
- **Released (owner approved in chat, all four steps):** PR #23 merged (`9294a70`). Stage: `Deploy stage` run 47651351514 → `muslim-lanka-combined-stage` **version 29**; `?api=settings` returned `fajr:{enabled:true}`. Migration applied as `20261206125023_app_settings_fajr_switch` after checking the live `settings_save` matched the repo (md5 `289ad1cf…`); file renamed to that version, CHECKSUMS.md5 updated; checks: row `fajr={"enabled":true}`, constraint includes `fajr`, anon still cannot execute `settings_save`. Production: `Deploy production` run 47651538976 → `muslim-lanka-web` **version 29** (= app v30). Live checks on muslim-lanka-live.vercel.app: settings from the database with `fajr`, Today shows the card under unchanged prayer times, one tap records "✓ Fajr prayed today · at masjid" and "1 total", Undo restores the question (test record removed). Deploy workflows now also run `test-v30.mjs`. Rollback: `release/index-v29.ts`.
- **Tests:** `test-v30.mjs` 13 (switch, exact rollback diff, card position, no network in the module, strings, counting rules incl. leap days and a wrong phone clock), `test-browser-v30.py` 33 (one tap, undo, reload, challenges, missed day, completion, broken storage, reminder link, EN/TA/SI, no request carries Fajr data, owner switch, 320×568 screen, no JS errors), `test-browser-v29/27/26/25.py` on v30 (60/14/14/11), regression on v30, all CI unit suites, mobile 11 + browser 5, DB `scripts/db-test.sh` on Postgres 16 (28/28 incl. 4 new fajr checks, HAC 39/39). Tamil and Sinhala wording should be checked by a native speaker. Not deployed.

## 2026-12-06 · Claude · `claude/hac-full-list`: HAC full list, then production

- **Owner decision: mirror HAC's full list and deploy.** The listing (`POST /api/get-brand-search-data`) needs numeric `type`, `letter`, `key_word` and `status` (2 = cancelled) fields, found in HAC's own page script. One reply already carries name, status (1 certified, 3 cancelled), categories, excluded items, outlets with coordinates and company records, so no brand page is fetched. `listingItemToBrand` keeps company names only (no emails or phones).
- **Batched sync** (`runListingSync` in `hac-core.mjs`, progress kept in `hac_listing_stage`, lock `hac_sync_try_lock`): 35 requests per call, 2 s apart. Migrations `20261206082808_hac_listing_batches` (stage table, lock, pg_cron `*/5 21-22 * * *`) and `20261206084754_hac_listing_more_kinds`, both server md5 = file. Only complete full-list runs pause the job for 20 hours.
- **Finding:** HAC's totals count some brands twice (duplicate rows, even within one list). Reading the consumer and industrial lists as well found no extra brand. So completeness = every page and row arrived. First complete run (run 4): **625 brands (592 certified, 33 cancelled), 625 with company names, 16 restaurant brands, 477 outlets with pins**; public directory about 195 KB.
- **App (v29, rebuilt before release):** Discover home lists **all HAC brands** A–Z with a category filter (and "Cancelled by HAC"), 60 at a time, with a row that opens the full card. It re-renders only on a language change.
- `deploy-production.yml` (push to `claude/deploy-production`, production function only, owner approval required).
- **Production (owner approved):** main fast-forwarded to this commit; `Deploy production` run 47638112916 (re-run after a GitHub rate limit on CLI setup) succeeded. muslim-lanka-live.vercel.app shows Today / Nearby / Discover, with "All HAC brands (625)", 477 outlets. Rollback: `release/index-v27.ts`.
- **Tests:** `test-hac-sync.mjs` 20, `test-hac-edge.mjs` 7, `test-browser-v29.py` 60, `test-v29.mjs` 8, regression 9 suites, mobile 11, supabase files 22.

- **Sync moved into Supabase (owner approved):** the shared core is now `scripts/hac-sync/hac-core.mjs` (used by the GitHub job and by the generated function `supabase/functions/muslim-lanka-hac-sync`, which runs at most once every 20 hours and once an hour per instance). Deployed via `.github/workflows/deploy-hac-sync.yml` (sha256 `1cc9f9bf…`). First sync from Supabase accepted: run 1, 4 brands, 107 outlets (all with pins), Burger King exclusion "Soft Drinks". Migration `20261206080958_hac_sync_schedule` (pg_net + pg_cron job `hac-directory-sync`, `15 21 * * *`), server md5 = file. GitHub `hac-sync.yml` is now manual only. Stage `?api=hac` serves the real data.
- **Rule change (owner, in chat):** agents may merge to `main` and deploy once the owner approves that specific change in the current conversation (AGENTS.md rules 2 and 4, CLAUDE.md). The owner approved merging PR #22.
- Tests: `test-hac-edge.mjs` (7) added to CI; `test-hac-sync.mjs` (14), supabase files (20).
- **Stage deployed (owner approved):** `muslim-lanka-combined-stage` function **version 25** = v29 `release/index.ts` (sha256 `91fe228f…`), through the new `.github/workflows/deploy-stage.yml` (push to `claude/stage-deploy`; stage only; owner-created Supabase token limited to Edge Functions read/write and Project settings read on Muslim Lanka). Stage checks: `?api=hac` 200 (empty until the first sync), `?api=status` operational, `?api=settings` from the database, page serves the v29 markup. Production `muslim-lanka-web` unchanged at version 27.
- Owner request: merge More into Discover; make Scan a product, Find a restaurant and Find a local alternative work; list HAC-certified restaurants and their outlets, nearest first. Owner decision: the source is the public HAC website, mirrored daily.
- **Looked at hac.lk first:** brand pages are server-rendered and list outlets with map pins and excluded items. The A–Z, category and cancelled lists are filled in by `POST /api/get-brand-search-data`, and HAC's robots.txt disallows `/api/` for bots. So the nightly job reads only brand pages by default. Listing discovery is opt-in (`HAC_DISCOVERY=list`), the owner's call. HAC's raw pages were fetched through a temporary probe workflow (this sandbox can't reach hac.lk) that only printed pages into its log. The probe is removed.
- **Sync** (`scripts/hac-sync/`, `.github/workflows/hac-sync.yml`, nightly 02:45 Colombo): parser with no dependencies, polite fetching (2.5 s per request, contact UA), one snapshot per night to the `hac_ingest` RPC. It fails safe: more than 10% page failures means nothing is sent. Seed list: HAC's 4 restaurant brands. Real dry run against hac.lk: 4/4 brands, 107 outlets, all with pins.
- **Migration** `20261206071551_hac_directory.sql` (**applied 2026-12-06 with the owner's approval** as version `20261206071551`; server md5 `331fb903…` identical to the file; the file was renamed to match and added to CHECKSUMS.md5): `hac_brands`, `hac_outlets`, `hac_changes`, `hac_sync_runs` (private), `hac_ingest` (service role; validation, change log, refuses shrunken or mass-flip snapshots, delists on 404 or on a complete listing only), `hac_directory_public` (anon, compact JSON).
- **v29** (`build-v29.py` over `release/index-v28.ts`, the rollback copy): Discover tab rebuilt in the main app (no iframe). Search, scan (BarcodeDetector plus the existing `?api=lookup` / Open Food Facts), restaurants near me (nearest first, worked out on the device, location never sent), alternatives by HAC category, recent changes, source and date line with a stale warning, offline copy in localStorage. The More tab's buttons moved unchanged (same ids). The "discover" setting now hides only the directory. Server: `?api=hac` (anon RPC, 10-minute memory cache, last-good fallback, 503 before the migration). The `?view=discover` page code is untouched but no longer linked. Fixed during testing: tab content shrank and overlapped in the flex column (`flex-shrink:0`).
- Mobile build now uses v29 (rebased on the merged Android exact-alarm work; `mobile.yml` paths moved to live-v29.html) and reads `?api=hac` / `?api=lookup` from production. AGENTS.md HAC rule updated to the owner's decision. HAC links moved from `vn1.hac.lk` to `www.hac.lk`.
- **Tests:** `test-hac-sync.mjs` (14: real HAC fixtures and a fake site), `supabase/tests/hac_directory.test.sql` (39, Postgres 16, via `scripts/db-test.sh`; the existing 24 and places still pass), `test-v29.mjs` (8), `test-browser-v29.py` (55, EN/TA/SI, no JS errors, location never in any request), regression suites on v29 (all pass), `test-browser-v25/26/27.py` on v29 (pass), `test-v23..27.mjs`, supabase files (18), mobile (11 + browser 5). Expected on v29: `test-browser-v23.py` (the Discover button no longer hides) and `test-browser-v28.py` (the More tab is gone). Both stay pinned to their own versions in CI.

## 2026-12-06 · Claude · `claude/android-exact-alarms`

- Verified v28 from the other session: `build-v28.py` reproduces `release/index.ts` exactly, and every suite passes on v28 (regression, browser v23/v25/v27/v28).
- Phone build (`mobile/scripts/build-www.mjs`): on Android, after notification permission, the app calls `checkExactNotificationSetting()`. If exact alarms are denied, it still schedules (inexact) but the status line says reminders may be late and adds an **Allow exact alarms** button (`changeExactNotificationSetting()`). The plan is rescheduled when the setting changes. iOS is skipped.
- `mobile.yml` paths now point at live-v28.html.
- **Tests:** `mobile/scripts/test-www.mjs` 11 (3 new), new `mobile/scripts/test-www-browser.py` 5 (headless Chrome, fake Capacitor, real UI path), added to CI.

## 2026-12-06 · Claude · `claude/release-v27`: v27 live

- ChatGPT deployed v27: `muslim-lanka-web` is v27 and stage is v22, with new entrypoints. With the owner's approval, Claude deployed Vercel bridge v11 (files SHA-1 identical to the repo) and applied the photos-switch migration, recorded as `20261206060504`. The file was renamed to match and the checksums regenerated.
- Production checks: `?api=settings` returns `photos.enabled: true` from the database, the bridge header reads 11, and the home page is 200 with the new img-src. The photo endpoint returns 200 `{photo:null}` for sample mosques: there are no owner photos or Mapillary token yet, and those mosques have no Commons tags. The logs show no errors.
- Waiting on the owner: create the `mosque-photos` bucket and add `MAPILLARY_TOKEN`.
## 2026-12-06 · Claude · `claude/cleaner-ui`

- Owner request: remove explanatory notes that clutter the front end; keep the back end as is. Owner approved the change in chat.
- **v28** (`build-v28.py` over `release/index-v27.ts`, kept as the rollback copy): removed the Nearby source paragraph, the "Download mapped mosque data" link and the location privacy card; removed the HAC subtitle/intro and the "Your settings remain on this device…" card from More. `#nearbyMessage` stays as an empty status box, hidden while empty. HTML/CSS only; server, APIs (including `?api=mosque-snapshot`) and data unchanged.
- Kept: a small "© OpenStreetMap contributors · ODbL" credit linking to the OSM copyright page (ODbL, AGENTS.md §7); per-photo credits; the three official HAC links, the official mosque list link and "Stop using location".
- First built as v27 on top of v26; rebuilt as v28 after Codex/ChatGPT's v27 (free mosque photos) merged first.
- CI: adds `test-browser-v28.py` and runs `test-browser-v27.py` against v28; `scripts/regression.sh` and `mobile/scripts/build-www.mjs` default to v28.
- **Tests:** `test-browser-v28.py` (25, EN/TA/SI, no JS errors), `test-browser-v27.py` and `test-browser-v26.py` against v28 (14 + 14), `test-v27.mjs` (10), `test-v26.mjs` (9), `scripts/regression.sh` on v28 (all pass), bridge (5), mobile www build OK.

## 2026-12-06 · Claude · `claude/v27-free-photos`

- The owner has no card for Google billing and chose free photo sources: own photos, Wikimedia and Mapillary.
- **v27** (`build-v27.py` over `release/index-v26.ts`): the photo endpoint tries, in order, owner storage (HEAD on the public `mosque-photos/<type>-<id>.jpg`, with `?v=` cache-busting from last-modified), Google (unchanged, only with a key), Wikimedia (OSM API tags → `wikimedia_commons` / `image` / Wikidata P18 → Commons thumbnail with author and licence) and Mapillary (nearest image ≤90 m, token sent as an OAuth header and never in the URL). The result is cached in memory for an hour. Each source has its own host allow-list on the server and the client. CSP img-src gains three hosts. `photos.enabled` is now on by default, and app_settings `photos={"enabled":false}` turns it off.
- Migration `20261206054500_app_settings_photos_switch.sql` (adds the `photos` key and validates it in settings_save). Tested on Postgres 16, 24/24. **Not applied yet; needs owner approval.** The endpoint works without it.
- Housekeeping: the mosque-places migration file was renamed to its applied version `20261206043754`, and CHECKSUMS.md5 now has 11 entries.
- Verified that v26 is deployed: `muslim-lanka-web` is v26 and stage is v20, with new entrypoints.
- **Tests:** `test-v27.mjs` (10), `test-browser-v27.py` (14), `test-browser-v26.py` on v27 (14), regression (all suites), browser v23/v25, mobile (8), bridge (5), supabase files (16), DB (24 + places).

## 2026-12-06 · Claude · `claude/v26-mosque-photos`

- Owner chose Google Places for real mosque photos.
- **v26** (`build-v26.py` over `release/index-v25.ts`): a `?api=mosque-photo&osm=…` endpoint (directory mosques only; Text Search within 250 m, run once per mosque → place ID stored; Place Details photos + Place Photo media with `skipHttpRedirect`; upstream URLs and names validated; credits normalised; `max-age=3600`); `photos.enabled` in settings (never the key); a client lazy loader (IntersectionObserver rooted at the Nearby scroll panel) with photo, credit and "Google Maps" label; CSP `img-src` adds `*.googleusercontent.com`.
- Migration `20261206100000_mosque_place_matches.sql`: `private.mosque_place_matches` (place ID or a 30-day "no match"), service-role-only RPCs. Tested on Postgres 16 (`scripts/db-test.sh`). **Not applied.**
- Fixed during testing: a Postgres regex repeat limit (255); the lazy loader originally used a viewport root, so its margin was ignored inside the scrolling tab.
- **Tests:** `test-v26.mjs` (9, fake Google + fake DB), `test-browser-v26.py` (14), all earlier unit/browser/mobile suites on v26, bridge (5), DB (20 + place matches).

## 2026-12-06 · Claude · `claude/release-v25`: v25 live with maps

- Claude deployed Vercel bridge v9 (CSP allows MapTiler images); the deployed files are SHA-1 identical to the repo. The owner created a MapTiler key (origins: `muslim-lanka-live.vercel.app`, `localhost`) and set the `MAPTILER_KEY` secret in the dashboard (the MCP secure prompt was paused by Supabase). ChatGPT deployed stage v25 (function v18/19) and then production (function v25).
- Production checks: `?api=settings` returns `maps.enabled: true`; status operational; no Vercel runtime errors. The map key is public by design (it loads images in the browser) and is restricted by allowed origins.
- Note: saving a secret bumps every function's version number without changing its source. Check `updated_at`/entrypoint, not only the version.

## 2026-12-06 · Claude · `claude/v25-mosque-maps`

- Owner request: mosque thumbnails, direct navigation and a map; owner chose MapTiler.
- **v25** (`build-v25.py` over `release/index-v24.ts`): a tiny built-in Web Mercator tile renderer (no external script, no CSP script changes) for thumbnails and a pannable/zoomable map with pins and a navigation card; `navigateUrl()` with `dir_action=navigate`; a `maps` block in `?api=settings`, built server-side from the `MAPTILER_KEY` secret and validated client-side (https MapTiler templates only); CSP `img-src` adds `https://api.maptiler.com` (Edge Function + bridge v9). Status text fixed in EN/TA/SI.
- Bugs caught by tests: pointer capture swallowed taps on map pins (fixed: drag starts after 6 px); a build loop replaced the wrong language's status text (fixed: exact replacements).
- **Tests:** `test-v25.mjs` (7), `test-browser-v25.py` (11, headless Chrome with intercepted tiles), v23 browser suite on v25 (17), regression of v22–v24 suites on v25, bridge (5), mobile build on v25 (8).

## 2026-12-06 · Claude · `claude/vercel-region-icn1`

- Audit **M5** (owner approved): set the Vercel project function region to `icn1` (Seoul, same region as Supabase `ap-northeast-2`) and redeployed the unchanged production bridge (`dpl_6Lic…` → `dpl_2e4sytBFqN1xrvFNFDnHVydMrMAB`). Checked live: settings, status and manifest return 200, `x-vercel-id` shows `icn1`. Added `"regions":["icn1"]` to `bridge-v20/vercel.json` so CLI deploys keep it.
- Rollback: set the region back to `iad1` and redeploy, or roll back to `dpl_6LicGoEWMh2fjsQyHdu3FsS5gB6y`.
- Not done yet: caching the 415 KB page. A per-request CSP nonce prevents CDN caching. Next step: a stale-while-revalidate service worker, so repeat visits open instantly.

## 2026-12-06 · Claude · `claude/release-v24`: v24 live

- ChatGPT deployed stage v17, Claude verified it (healthy, no errors), and ChatGPT deployed production `muslim-lanka-web` function v23 (app v24). Production checks: status operational, no Vercel runtime errors, no edge 5xx.
- iOS simulator and Android Capacitor builds both pass in CI (manual run `47600313497`).

## 2026-12-06 · Claude · `claude/v24-acju-auto`

- Owner decisions: free public app with no user accounts (admin = the owner editing `app_settings` in the Supabase dashboard); one shared Capacitor app for both stores; ACJU times automatic.
- **v24** (`build-v24.py` over `release/index-v23.ts`): `userEntry()` keeps the v23 rules; the new `activeEntry()` falls back to the ACJU reference when a zone is chosen. Display labels and the month review use `userEntry()`.
- **Mobile** (`mobile/`): `build-www.mjs` builds the phone bundle from `live-v24.html` with a LocalNotifications scheduler, API URLs, Discover hidden and no service worker. `test-www.mjs` (8 checks with a fake plugin). CI workflow `mobile.yml` builds the Android debug APK on each change, and the iOS simulator build on demand.
- **Tests:** `test-v24.mjs` (7), browser suite on v24 (17), regression of the v22 and v23 suites against v24 (48), mobile scheduler (8).

## 2026-12-06 · Claude · `claude/release-v23`: v23 live

- With owner approval: Claude applied migration `20261206020848_app_settings_admin_controls` (server md5 identical to the repo file). ChatGPT deployed stage v16 and staff v5, Claude verified them, then ChatGPT deployed production `muslim-lanka-web` function v22 (app v23).
- **Post-deploy checks (production):** `?api=settings` returns 200 with `source: database`; `?api=status` operational; service worker served and recognises the v23 page; staff portal has the App settings tab and a clean nonce; no Vercel runtime errors and no edge 5xx since the deploy; security headers unchanged.
- Renamed the repo migration file to its recorded version and added it to `CHECKSUMS.md5` (9 migrations).

## 2026-12-06 · ChatGPT · `chatgpt/v23-stage-staff-deployment`

- Deployed v23 from `main` at commit `6250627ede3b85722076467a77d9dcbf26e52739`, following `docs/RELEASE-v23.md` and the owner's instructions. No changes to either release source file; both were transferred directly from GitHub.
- Supabase project `tkcgbjttebqqgwdmzzhm`: `muslim-lanka-combined-stage` version 15 → **16**, function ID `9681a87e-8b98-40e6-a797-b48024e26639`; `muslim-lanka-staff` version 4 → **5**, function ID `27a8ab87-6603-40c3-9e75-a703a197b505`. Both ACTIVE, JWT verification off (unchanged).
- Stage: https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-combined-stage/
- Staff: https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-staff/
- **Verification:** re-listed function metadata and retrieved deployed source for both functions; confirmed source matches the pinned GitHub content. HTTP preview/settings/status and staff portal probes could not be completed because network/DNS access was unavailable in this environment. Claude's browser/API and administrator MFA checks remain pending; no settings values were changed.
- Migration was not applied or rerun by ChatGPT (owner reports Claude already applied it). `muslim-lanka-web` remains at version 21, unchanged. No production deployment, tag, or release announcement; production is explicitly gated on Claude's stage review and owner confirmation.

## 2026-12-06 · Claude · `claude/hardening-report`

- Production hardening test of the v23 candidate: [`docs/HARDENING-v23.md`](docs/HARDENING-v23.md). All CI layers pass; live v21 probes all correct (404/400/405, HSTS preload, nosniff, CSP); no Vercel runtime errors in 7 days; Supabase advisors INFO only.
- Local load test of the real handler: 2,000 mixed requests at 50 concurrency, 0 errors, ~1,500 req/s, p50 23 ms, p95 68 ms (no network).
- **Verdict:** ready for staging; production needs the owner-approved steps in `docs/RELEASE-v23.md`, plus real-phone and real-network checks.

## 2026-12-06 · Claude · `claude/v23-admin-settings`

- Integrated ChatGPT's v22 (PR #2) through PR #6, at the owner's request.
- **v23 candidate** (`build-v23.py`, a patch over `release/index-v22.ts`): admin-controlled settings (announcement, Hijri offset and visibility, Discover switch) served by a new sanitized, cached `?api=settings` endpoint; a user App settings sheet (Hijri on/off and offset, 24-hour clock); offline mode on any HTTPS host (M6); User-Agent update (M8).
- Staff portal: App settings tab (administrators only) and the L1 nonce fix.
- Migration `20261206020848_app_settings_admin_controls.sql`: public read-only table, private audit table, and a `SECURITY DEFINER` save function (admin + MFA, a reason, version locking, strict per-key validation). **Not applied.**
- Android (`native-v22`): `DeliveryPolicy` (M1) with unit tests.
- Bugs found and fixed by the new tests: (1) the build spliced the HTML at the wrong offset after an earlier patch above it, which corrupted `index.ts`; (2) `hidden` buttons stayed visible because of `display:flex` CSS; (3) prayer rows ignored the 24-hour setting.
- Found: ChatGPT's `test-browser-v22.py` fails on v22 itself (`live is not defined`, because the module scope isn't global). It had never been run.
- **Tests:** `test-v23.mjs` (18, including a backend hardening battery), `test-browser-v23.py` (17, headless Chrome at phone size, no JS errors), `scripts/db-test.sh` (20, Postgres 16), v22 suites re-run against v23 (30), Supabase checks (15). All wired into CI.

## 2026-12-06 · ChatGPT · `chatgpt/salah-v22-gps`

- Preserved the v21 baseline and Claude's collaboration/CI setup. This branch is rebased on the owner-approved collaboration merge.
- Added v22 strict GPS timestamp/range/accuracy validation; clear stale or background fixes, reject invalid alignment, throttle browser orientation redraws; suggest a changed ACJU zone without overwriting a confirmed choice. Added equivalent Android behavior and v22 alarm-plan revision.
- Tests: 54 automated checks passed for the v22 candidate (47 JS/bridge + 7 native JUnit); all six v21 JS suites also passed. Android direct debug APK built and v2/v3 signature verified. v21 standard Gradle CI green; v22 standard Gradle CI pending. Playwright local browser unavailable; staged web browser smoke test covered English, Tamil, Sinhala prayer/time navigation, mosque search, no-sensor Qibla, sticky scroll. Inherited minor localization defect: offline-ready label can retain previous language when switching; track separately.
- Supabase stage v15 plus existing Vercel preview passed 6 endpoint smoke checks. The production consumer remains v21; no production database, project transfer, permissions, billing, or live feed changes. Await owner review/merge and explicit production approval.

## 2026-12-06 · Claude · `claude/export-supabase-sources`

- Exported production Supabase sources into `supabase/` with read-only queries (audit H4):
  - all 8 migrations, each **md5-identical** to `supabase_migrations.schema_migrations`
  - a schema reference snapshot (tables, indexes, view, RLS, policies, functions, triggers, grants), each section **md5-identical** to the server's own output
  - the `muslim-lanka-staff` (v4) and `muslim-lanka-sources` (v2) Edge Functions, copied by hand from the deployed source; the staff page was compared with the live page
- Finding: the base catalog schema was created **outside** the migration history, so the migrations can't rebuild the database alone. The owner should run `supabase db dump` for a replayable baseline.
- Confirmed live: audit L1 (the staff-page nonce contains `undefined`).
- Checked as the `anon` role in a rolled-back read-only transaction: public search, nearby, coverage and the view all work.
- Added `test-supabase-v21.mjs` (15 checks) to CI.
- **Tests:** all JS suites, plus the new Supabase test, pass locally.

## 2026-12-06 · Claude · `claude/v21-audit`

- Full technical audit of v21: [`docs/AUDIT-v21.md`](docs/AUDIT-v21.md). It found 6 high, 9 medium and 6 low findings, and lists the completed work to preserve.
- Main risks: reminders barely reach users (web only while the app is open; Android not released; monthly confirmation), a fragile string-patch build, deployed functions and migrations missing from the repo (stage is at v15), and timetable data ending 2027-12-31.
- Rewrote `ROADMAP.md` into three phases tied to the finding codes.
- **Read-only checks:** Supabase advisors, RLS policies, function privileges, row counts, function logs, and the staff function's source; Vercel runtime errors and `/?api=status`. Nothing in production was changed.
- **Tests:** no code changes. CI covers the docs PR.

## 2026-12-06 · Claude · `claude/collaboration-setup`

- Created the private repo `projectrippleconnect-tech/muslim-lanka-salah`.
- Committed the v21 release package from ChatGPT/Codex to `main` **without changes**, as the baseline (52 files).
- Added the shared collaboration docs (README, AGENTS, CLAUDE, DEVELOPMENT_LOG, ROADMAP, CHANGELOG), a `.gitignore`, and a GitHub Actions workflow that runs the existing test suites on every PR.
- Checked the connections: Vercel `muslim-lanka-live` (production `dpl_6LicGoEWMh2fjsQyHdu3FsS5gB6y`; not linked to Git), Supabase `Muslim Lanka` (`tkcgbjttebqqgwdmzzhm`, ACTIVE_HEALTHY, 9 public tables, all with RLS on and all empty), GitHub. Nothing in production was changed.
- **Tests:** all 6 JS suites pass locally on Node 22 (41 checks). In GitHub Actions, both the JS suites and the standard Gradle Android unit tests (`testDebugUnitTest`) pass. This is the first verified standard Gradle build.

## 2026-12-06 · ChatGPT/Codex · direct commits to `main` (`73d8223`, `9996acc`)

- Added a `README.md` (identical to `README-v21.md`) and a `.gitignore`. Both were pushed directly to `main`, before the branch rules in `AGENTS.md` existed.
- Merged in `claude/collaboration-setup`: the new overview `README.md` replaces the copy (the original stays in `README-v21.md`), and the two `.gitignore` files are combined.

## 2026-12-06 · ChatGPT/Codex · v21 release (before the repo existed)

See [`README-v21.md`](README-v21.md) and [`v21-test-results.txt`](v21-test-results.txt). Summary: ACJU 2027 and Ramadan 1448 references, a 535-place OSM mosque directory, offline service worker v4, live Qibla, and the Android v21 debug candidate with exact-alarm reminders and an optional recorded Adhan.
