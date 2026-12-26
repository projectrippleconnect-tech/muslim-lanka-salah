# Changelog

All user-visible changes are listed here, newest first. Add to **Unreleased** in every PR that users will notice.

## v62 — Scans identify the product by themselves (2026-12-14)
- After Open Food Facts, a scan checks our own barcode table, then works out the company from the barcode prefix ("Likely made by …"), then reads the label: the frame the camera scanned is sent automatically, or "📷 Read the label" takes a photo. An AI model reads the brand and maker; the photo is never stored.
- A label read is shared with everyone only when the barcode digits on the pack match; Open Food Facts hits are kept too, so each scan helps the next person.
- When only the company is known, the halal tile says "Check the brand" and lists that company's HAC-certified brands. The boycott check also looks at the company (e.g. a Coca-Cola bottler).
- No key needed for the main path: a brand someone types for an unknown barcode is offered to the next person who scans it ("Is that what the pack says?"); once two people agree it is shown to everyone. Label reading by photo switches on only if an AI key is added later (GEMINI_API_KEY).
- Migrations 20261213174817_barcode_identify and 20261213191901_barcode_votes.
- Production (owner approved in chat): PR #92 merged (`756999a`), `Deploy production` run 49155702911 (second attempt; the first stopped on a Supabase CLI download rate limit) → `muslim-lanka-web`, release sha256 `241fcb7f…`. Vercel bridge stays 13 in production (bridge 14 only matters with a paid AI Gateway). Rollback: release/index-v61.ts.

## v61 — Barcode scan fix (2026-12-13)
- Scanning a product now always ends in a result. Before, a barcode missing from Open Food Facts (most Sri Lankan products) gave a dead end, and a slow lookup could leave "Loading the HAC directory…" on screen.
- Unknown barcode: both tiles say "Product not identified" (no more "Not on BDS lists" / "Not in HAC list" for a product we could not identify), and the app asks for the brand name on the pack. The halal (HAC) and boycott (BDS) checks then run on that brand.
- The phone remembers that brand for that barcode, so the next scan is instant. "Change brand" corrects it. "Add this barcode for everyone" sends the barcode and brand to the owner's review queue (bc_reports); nothing is published without a check.
- 479 barcodes show "Barcode issued by GS1 Sri Lanka", worded as the issuer, not the country of origin.
- Every scan request has a time limit (lookup 15 s, boycott data 9 s, directory loads 20 s); the status reads "Looking up this barcode…"; an older slow lookup can never replace a newer result.
- Misspelt brands show HAC names only as "similar names", never as a match. Rollback: release/index-v59.ts.
- Production (owner approved in chat): PR #90 merged (`4d8c43c`), `Deploy production` run 49140437779 → `muslim-lanka-web`, release sha256 `c1911131…`.

## v59 — Production hardening (2026-12-12)
- Fix: planner photo attachments could not open on the live site (the security policy blocked blob: images). img-src now allows blob:.
- Fix: a reminder that fired while a sheet was open (e.g. an unsaved task) replaced it. It now shows a toast instead.
- Fix: the alarm check scanned 20 days every 20 seconds; it now looks only at the window it needs.
- Fix (migration 20261212170000_v59_hardening): the daily "HAC halal list update" LIVE item was dated 8 pm on the day of the change, so it sat in the future at the top of LIVE. It now takes the time of the last change; future-dated items are moved back. Two missing boycott indexes added.
- Checked: database advisors (no unguarded staff function; deny-all tables by design), 24 h of server and database logs (no errors), all 5 scheduled jobs (no failures), push queue (nothing overdue), every live API endpoint, 53 unit suites, 12 database test groups, 99 browser suites.

## v58 — My Day planner (2026-12-12)
- My Day on the Today tab: your tasks on one timeline with the day's prayers, tick off as you go, Hijri date at the top.
- Tasks: title, notes, checklist, photo/file attachments (kept on the phone in IndexedDB, 10 MB each), a fixed time or a time around a prayer ("15 minutes after Fajr") that follows the ACJU zone each day; repeat daily, on chosen weekdays, monthly, or on Hijri days.
- Calendar: month view with Hijri day numbers, Jumuʻah, Ayyam al-Bid and Ramadan marked; tap a day to see and add tasks.
- Reminders: web push (kind 'task', needs migration 20261212160000_push_task_kind), Android local notifications, and an in-app alarm sound (chime/beep) with Done.
- Islamic routines, one tap each: morning and evening adhkar, Duha, Surah Al-Mulk, Tahajjud, Monday/Thursday and Ayyam al-Bid fasts, Surah Al-Kahf.
- Backup and restore (JSON, tasks only). Rollback: release/index-v57.ts.

## v57 — Boycott check, phases 2 and 3 (2026-12-12)
- Local alternatives: a brand on the BDS lists gets a "Local HAC-certified alternatives" button that opens HAC's own matching categories (soft drinks, snacks, restaurants…).
- Report a missing brand or a mistake, from every boycott card. Reports are private (hashed device id, 5 a day per device), and a person checks the sources before anything changes.
- Sri Lankan operators added with sources: KFC by Cargills (Ceylon) PLC; Pepsi, 7UP, Mirinda, Mountain Dew and Aquafina bottled by Varun Beverages Lanka.
- Status-change notice: the device remembers the brands it checked and says so on the Discover page when a source changes one.
- Monthly check of every source and evidence link (pg_cron, 1st of the month); results kept privately for staff in bc_link_checks.
- Migrations applied: 20261212071233_boycott_reports_linkcheck, 20261212071416_boycott_seed_2. Rollback: release/index-v56.ts.

## Unreleased

**Android app 1.0.0 (not released yet).** Ready for Google Play testing: Quran, Ask a Scholar, boycott check, scanning, sharing and backups work inside the app; privacy policy and About; proper icon; back button; Friday reminder.

**v56: boycott check.** Scan a barcode or type a brand in Discover to see, next to its HAC halal status, whether it is on the BDS boycott list: the BDS level in its own words (consumer boycott, grassroots boycott BDS supports, pressure target), why, the source and its date, and the connection (for example Sprite → owned by The Coca-Cola Company, with evidence). It also shows who runs the brand in Sri Lanka, related brands of the same owner (Pepsi → PepsiCo also owns SodaStream), and a note for barcodes starting with 729 (registered in Israel; check the label for where it was made). Not being listed is shown as "not on the lists we track", never "safe". Discover also has the full BDS list, grouped by level.
- Scan result in the No Thanks style: two tiles side by side, Boycott (always named as BDS's, with its level; grey "Not on BDS lists", never green) and Halal (HAC certified / cancelled / not in list).
- Sri Lanka first: each brand records whether it is sold in Sri Lanka, used online here, or not sold here. The BDS list opens with brands in Sri Lanka; the rest sit below, closed.
- Migrations applied to production as 20261212063626_boycott and 20261212063805_boycott_seed.

**v55: Indo-Pak pause marks.** Pause (waqf) signs in the Indo-Pak Quran text showed as stray letters (such as صحي) after some verses. They now show as the proper signs (ۙ ؕ ۚ ۖ ۗ …) on the last word, as in a printed Indo-Pak mushaf.

**v54: Quran audio fixed, Indo-Pak script, reciters, adhans.** Verse recitation now plays on the live site (the Vercel bridge was blocking the audio host). The Quran opens in the **Indo-Pak (Nastaleeq)** script, the King Fahd Complex text and font used by huffaz in South Asia; Madinah (Uthmani) is one tap away. Choose from **12 reciters** (Alafasy, Abdul Basit, Sudais, Shuraim, Husary, Husary Mujawwad, Maher Al-Muaiqly, Al-Ajamy, Ash-Shaatree, Al-Hudhaify, Muhammad Ayyoub, Basfar). Playback shows loading, tries a second address if the first fails, and says so if neither works. Reminder sounds gain **6 adhan recordings** from Islamic Network (AlAdhan.com), which allows apps to use them. The bridge now also accepts the full notification schedule (posts up to 64 KB). Rollback: `release/index-v53.ts`.

**v53: notifications while the app is closed.** In "Adhan & prayer reminders", turn on notifications once: prayer reminders (following your before / on-time settings), suhoor and iftar in Ramadan, and important official LIVE notices for your areas (moon sighting, Eid, warnings; optional topics such as jobs) arrive even when the app is closed. LIVE notices with a closing or event date get a "Remind me" button. Ordinary LIVE notices: at most 3 a day, none from 10 pm to 5:30 am; urgent warnings always. Works in Chrome, Edge and Firefox on Android and computers, and on iPhone after Add to Home Screen; the Android app keeps its own alarms. Rollback: `release/index-v52.ts`.

**v52: Islamic tools.** A new "Islamic tools" section on the Today tab, in English, Tamil and Sinhala. **Quran:** read all 114 surahs in Arabic with the English, Tamil or Sinhala translation, listen to recitation (Mishary Alafasy), keep your place, and surahs you have read open offline. **Quranic duas:** 39 supplications from the Quran by topic, with recitation. **Zakat calculator:** gold or silver nisab, worn jewellery (Shafi'i or Hanafi view), debts; kept only on your phone. **Hajj & Umrah:** step-by-step guide with the Talbiyah and the verses to recite. **AR Qibla:** point your camera and see the Kaaba on screen. **Ramadan mode:** a Today card with suhoor and iftar times and a countdown, the last ten nights, and a 30-day timetable. Rollback: `release/index-v51.ts`.

**v51: the Qibla compass turns by itself.** On Android it starts turning as soon as the app opens, with no tap, and keeps working while you hold the phone up to read it, not only when it lies flat. On iPhone, Apple still asks for one tap, and any tap on the screen now counts. Rollback: `release/index-v50.ts`.

**v50: the Nearby map follows your distance.** Every mosque within the distance you choose gets a pin, a ring shows the distance, and the map zooms in or out to fit it as you move the slider. Rollback: `release/index-v49.ts`.

**v49: Nearby shows the real number of mosques.** The status now says how many mapped mosques are within the distance you chose ("Nearest 25 of 82 mosques within 47 km"), and a Show more button lists the next 25. Before, it always said 25 once there were more. Rollback: `release/index-v48.ts`.

## v48 · deployed to production 11 Dec 2026, 19:49 Colombo (commit `0403bbb`)

**v48: organize and filter LIVE.** A Filter button: sort by most relevant, newest or closing soon; show only items with a date; pick the sources you want, grouped by kind, with how many items each has. Shortcuts show their counts, active filters show as tags you can remove, and lists sorted by newest are grouped by day. Cleaner feed: no foreign, sport or celebrity stories in News, no university press releases, and university vacancies now under Jobs. Daily News is back (its feed moved). Database migration `20261211141903_live_feed_polish.sql` (applied 11 Dec). Rollback: `release/index-v47.ts`.

**v47: LIVE News and more official sources.** A separate News section: the newest Sri Lankan stories from Daily News, The Island, EconomyNext and Newswire as small cards with the outlet's own short excerpt and a link to the full story, kept apart from official announcements and clearly labelled. Eleven more official sources: Public Utilities Commission (electricity tariffs, outages), BOI tenders, National Blood Transfusion Service, SLIATE and seven universities (vacancies, admissions, notices). Database migration `20261211124335_live_more.sql`. Rollback: `release/index-v46.ts`.

**LIVE: four more official sources read from their pages** (no app update needed): Inland Revenue tax notices and deadlines, Colombo Municipal Council notices (for people following Colombo), Immigration news, and National Transport Commission notices (after review). Database migration `20261211093350_live_pages.sql` (applied 11 Dec); date correction `20261211101509_live_pages_dates.sql` (applied 11 Dec).

## v46 · deployed to production 11 Dec 2026, 14:22 Colombo (`muslim-lanka-web` version 44, collector version 2, staff portal version 9, commit `bbe2155`)

**v46: LIVE, official information relevant to you.** Follow one or more areas (districts or a whole province, saved on your phone); LIVE shows announcements for all of Sri Lanka plus your areas. New shortcuts: Alerts, Dates, Laws & rules, Local, Jobs, Education, Muslim affairs. The list starts with urgent alerts and upcoming closing dates and ranks by relevance, not only by date. Cards show the area, an official-source mark and when an application closes; an announcement with a date can be added to your calendar with a reminder. Six more official sources (Sri Lanka Customs, Department of Labour, Northern Provincial Council, Water Board interruptions; Police traffic notices and Ministry of Health after review). Database migration `20261211085205_live_official.sql` (applied 11 Dec). Rollback: `release/index-v45.ts`.

## v45 · deployed to production 11 Dec 2026, 13:09 Colombo (`muslim-lanka-web` version 43, commit `c7d60fd`)

**v45: LIVE in the reader's language, Hijri date fix, updates on slow connections.** Hijri date now computed by the app (same as the islamic-civil calendar; some phones showed "July 1, 1448 BC"). The offline worker no longer gives up on the network after 6 s: it shows the saved copy after 10 s but keeps downloading, so the next open has the new version (phones on slow connections could stay on an old version). A source that publishes in the reader's language (ACJU posts English, Tamil and Sinhala separately) shows only those posts; a source with nothing in that language (DMC, SLBFE) still shows everything. List and Today preview. Rollback: `release/index-v44.ts`.

**v44: Muslim Lanka LIVE (phase 1).** Hidden until the owner turns it on. Database migration `20261210214419_live.sql` (applied 11 Dec, LIVE switched off) DMC flood filter `20261211060353_live_dmc_flood_filter.sql` and schedule `20261211060430_live_sync_schedule.sql` (both applied 11 Dec); new function `muslim-lanka-live-sync` (deployed 11 Dec through the connector, owner's exception); staff portal updated. Rollback: `release/index-v43.ts`.

- **LIVE tab**: announcements from ACJU (English, Tamil, Sinhala), the Department of Muslim Religious and Cultural Affairs, SLBFE, Disaster Management Centre warnings and HAC list changes, each reviewed before it appears. Search, categories, your district, Save, Share and Report a mistake.
- **Today** shows the 3 newest LIVE items under the Rijal Al-Fajr card.
- **Shared links** open the announcement for anyone, with the headline in WhatsApp's preview.
- Staff portal: a LIVE tab to review, edit in three languages, publish, pin, withdraw and merge items, write your own, and watch source health; a LIVE switch under App settings.

**v43 (live 11 Dec 2026): Discover as cards.** Production workflow run 48631713494 (attempt 2) from `a796c9e`. Page styling only; no database or server change. Rollback: `release/index-v42.ts`.

- **Discover is easier to tap:** *Your space* shows as cards two to a row, Ask a Scholar as one wide card, and the HAC links as three small cards.

**Owner review page for masjid facility suggestions.** The staff portal has a **Masjid facilities** tab (administrator with authenticator only): suggestions grouped by masjid with Yes/No counts, and Publish Yes / Publish No / Reject. Database migration `20261210184310_masjid_facility_review.sql` (additive); function `muslim-lanka-staff` updated. The public app is unchanged.

**v42 (live 10 Dec 2026): Ask a Scholar in Tamil and Sinhala.** Production workflow run 48602936099 from `13fcd7c`. Database migration `20261210170202_qa_tamil.sql` applied; sync function `muslim-lanka-qa-sync` updated, first Tamil run accepted (42 Tamil titles, 23 Tamil topic names). Rollback: `release/index-v41.ts`.

- **Topic names in Tamil and Sinhala.** In Tamil, topics use IslamQA's own Tamil names where their Tamil section has them.
- **Tamil:** questions that IslamQA has answered in Tamil show their Tamil title and open IslamQA's Tamil answer. Other answers open on islamqa.info translated into Tamil by Google.
- **Sinhala:** every answer opens on islamqa.info translated into Sinhala by Google. Question titles stay in English.
- Search also finds questions by their Tamil title. The weekly sync now also reads IslamQA's Tamil topic pages (links only, as before).
- Answers still open on IslamQA's own site: in a new tab on the web, in the in-app browser on the phone. IslamQA doesn't allow its pages to be shown inside other sites.

**v41 (live 10 Dec 2026): forgiving search and the HAC list as a dropdown.** Production workflow run 48508160234 from `5d281cb`. No database change. Rollback: `release/index-v40.ts`.

- **Search forgives spelling mistakes** in Ask a Scholar and the HAC directory: a letter or two off, swapped letters, other spellings (tawheed/tawhid, wudhu/wudu, zakah/zakat) and word forms (praying/prayers) still find the right questions and brands. Ask a Scholar shows close matches after exact ones.
- **Results appear while you type**; no need to press Search.
- **The full list of HAC brands is now a dropdown**, closed until you tap it, so Discover is shorter.

**Phone app (merged 7 Dec 2026, ships with the next store build): IslamQA answers open inside the app.** No web or database change.

- In the Android and iOS app, tapping a question in Ask a Scholar opens the IslamQA answer in an in-app browser instead of leaving the app. Close it to return to the list.

**v40 (live 7 Dec 2026): masjid facilities.** Production `muslim-lanka-web` function version 38 (workflow run 47860802882), with v38 and v39. Database migration `20261207153102_masjid_facilities.sql` applied. Rollback: `release/index-v39.ts`.

- **Facility icons under each masjid:** ladies' prayer area, vehicle parking, wheelchair access and ladies' washroom. Tap an icon to see what it means and when it was approved. Icons appear only after review; no icon means not confirmed yet.
- **Suggest facilities:** tap it on any masjid and answer Yes, No or Not sure. No name, account or location is sent. Suggestions show after they are checked.

**v39 (live 7 Dec 2026, inside v40): Rijal Al-Fajr tab next to Today.** No database change. Rollback: `release/index-v38.ts`.

- The Rijal Al-Fajr tab now sits second in the bottom bar, right after Today, and is labelled with its full name in English, Tamil and Sinhala.

**v38 (live 7 Dec 2026, inside v40): language changes with one tap.** No database change. Rollback: `release/index-v37.ts`.

- The language sheet (the EN / TA / SI button, or More > Language) now shows three large buttons: **English**, **தமிழ்** and **සිංහල**, each with its English name and code. Tapping one switches the app straight away and closes the sheet. There's no dropdown and no "Save language" button any more.

**v37 (live 7 Dec 2026): Ask a Scholar.** Production `muslim-lanka-web` function version 37 (workflow run 47784956019). Database: `qa_*` tables and functions; sync function `muslim-lanka-qa-sync` (weekly). Rollback: `release/index-v36.ts`.
- **Ask a Scholar** in Discover: browse IslamQA's English topics, search by words or by question number, and save questions on your phone. Every answer opens on islamqa.info, and "Ask on IslamQA" sends new questions to their scholars. The question list is refreshed from islamqa.info about once a week; no answer text is copied.

**v36 (live 6 Dec 2026): distance slider in Nearby.** Production `muslim-lanka-web` function version 36 (workflow run 47681930788). No database change. Rollback: `release/index-v35.ts`.

- The 5 / 10 / 25 / 50 km buttons are now one slider from 1 to 50 km. It shows "Within 10 km" next to it, the list updates as you slide, and your choice is remembered.

**v35 (live 6 Dec 2026): simpler Nearby tab.** Production `muslim-lanka-web` function version 35 (workflow run 47679027856). No database change. Rollback: `release/index-v34.ts`.

- **Everything at a glance.** Nearby mosques, Qibla bearing and Halal places are now three small tiles in one row, so the mosque list starts right below them.
- **Choose how far:** 5, 10, 25 or 50 km (10 km to start). Your choice is remembered.
- **Shorter text:** one line such as "12 mosques within 10 km". The "Update map directory" button is gone; the mosque list still updates quietly by itself.

**v34 (live 6 Dec 2026): Rijal Al-Fajr 2.0.** Production `muslim-lanka-web` function version 34, stage version 32. No database change. Rollback: `release/index-v33.ts`.

- **A daily card that follows the time of day.** Before Fajr it shows the time and a countdown, and you can't record yet. During Fajr it says "It is Fajr time" until sunrise. After sunrise it gently asks "Have you prayed Fajr today?" At night it helps you prepare for tomorrow's Fajr. All times come from your ACJU zone.
- **Optional details:** before or after sunrise (or prefer not to say), at the masjid or elsewhere.
- **This week at a glance**, plus this week, current streak and total. More statistics show your weekly, monthly and yearly consistency, with a plain definition.
- **Journeys:** First Step (7), Building Consistency (15), Building a Habit (30), Commitment Journey (40), Dedication Journey (100), Year of Fajr (365), Lifetime, or your own goal. You can pause, extend, end, restart and see past journeys. A journey that starts later now says "Starts tomorrow" instead of "started".
- **Calendar** (tap to open): a tap opens a small editor, so scrolling never changes a day by accident. Milestones go up to 1000.
- **More Fajr reminders:** wake-up 15/30/45/60 minutes or your own, at Fajr, the night before, bedtime, and one before sunrise if you haven't recorded. You can send a test notification. Reminders are a help, not a guarantee.
- **Backup:** export your records to a file and import them again. Everything still stays on your phone only.

**v33 (live 6 Dec 2026):** production `muslim-lanka-web` (workflow run 47669536373). No database change. Rollback: `release/index-v32.ts`.

- **Restaurant directions fixed.** Some of HAC's own map pins are wrong (for example Caravan Fresh Thihariya was pinned about 50 km away). Directions now search Google Maps by the restaurant's name and address, so they lead to the real place. The list also says the distances are approximate straight-line distances; the road is longer.
- Rijal Al-Fajr milestones now say "Next: First Fajr" before your first Fajr is recorded (it used to say "Next: 1 days (1 to go)").

- **Simpler ACJU zone picker:** only the localized title, district-zone dropdown and confirmation button. Removed the GPS prompt and explanatory paragraphs from this sheet; Qibla/nearby location features and explicit timetable confirmation are unchanged.

**v32 (live 6 Dec 2026):** production `muslim-lanka-web` function version 31 (Claude, workflow run 47661305592), then version 32 with the simpler ACJU zone picker above (deployed outside the workflow). No database change. Rollback: `release/index-v31.ts` (before both) or commit `b4d1646` (v32 without the picker).

- **Rijal Al-Fajr has its own tab** in the bottom bar (Today · Nearby · Discover · Fajr), with the day's "Mark Fajr as completed" at the top and the full tracker below.
- **All prayer times at a glance:** the next-prayer card on Today is much smaller, so all six times show as soon as the app opens. On short screens it hides, because the bar at the top already shows the next prayer.
- "Prayer page saved for offline use" now shows briefly and goes away (it still stays when you're offline).
- Smoother tabs and buttons (turned off if your phone asks for less motion). The "At the masjid / Elsewhere" buttons no longer wrap unevenly.

**v31 (live 6 Dec 2026): Rijal Al-Fajr · رجال الفجر.** Production `muslim-lanka-web` function version 30, stage version 30. No database change. Rollback: `release/index-v30.ts`.

- **My Fajr becomes Rijal Al-Fajr, a private Fajr tracker.** On Today: one big "Mark Fajr as completed" button, then "Alhamdulillah! Fajr completed." You can say where (at the masjid or elsewhere) if you like, or undo.
- **A tracker page** with your total, current and longest streak, a month calendar (tap a past day to add or correct it), monthly progress and private milestones (1, 7, 15, 30, 40, 100, 365).
- **Challenges** of 7, 30, 40 (suggested), 100 or 365 days, or continuous tracking, starting today, tomorrow or on a date you choose. Missing a day never wipes your progress.
- Fajr and wake-up reminders, "Show on the Today screen", and "Delete all tracker data". Also reachable from Discover > Your space.
- **Completely private:** everything stays on your phone and is never sent anywhere. Your existing My Fajr history carries over. The Android app no longer backs app data up to the cloud.

**v30 (live 6 Dec 2026):** production `muslim-lanka-web` function version 29, stage version 29, migration `20261206125023_app_settings_fajr_switch` applied. Rollback: `release/index-v29.ts`.


- **My Fajr.** A small card at the bottom of Today asks "Did you pray Fajr today?" One tap records **At masjid** or **At home**, and you can undo it. It shows your streak and total, and you can start a 7, 30 or 40 day challenge. Missing a day never wipes your progress. "Fajr reminder" opens the reminder settings. Everything stays on your phone: no account, no location, nothing sent. Prayer times and everything else on Today are unchanged. Tamil and Sinhala wording to be checked by a native speaker.

**v29 (live 6 Dec 2026) (on stage 2026-12-06 with the live HAC mirror; production pending owner approval):**

- **Three tabs instead of four.** More is merged into Discover. The bottom bar is now Today, Nearby and Discover. Discover shows the halal directory first and "Your space" (reminders, timetable, Friday, language, app settings, stop using location) below it.
- **Discover works.** It runs on a nightly copy of the public HAC website (hac.lk):
  - **Browse all HAC brands** (625: 592 certified, 33 cancelled), A–Z, filtered by category or cancelled.
  - Search by brand, company or barcode.
  - **Scan a product** with the camera, where the phone supports barcode reading. The product is identified with Open Food Facts and its brand is matched to HAC, clearly labelled as a brand-name match.
  - **Restaurants near me** lists outlets of HAC-certified restaurants, nearest first, with directions. Distances are worked out on the phone.
  - **Local alternative** lists other HAC-certified brands in the same HAC category.
  - Cancelled brands, excluded items (such as soft drinks at Burger King), recent HAC changes and the date of the last update are shown. Not being listed is never shown as "not halal".
- HAC links now point to www.hac.lk; HAC renamed its "suspended" pages to "cancelled".

**Phone app (next store build):**

- **Android 12 and later: on-time reminders.** If the phone blocks exact alarms (the default for new installs on Android 14+), the reminder card now says reminders may arrive a few minutes late and shows an **Allow exact alarms** button that opens the right system setting. Once allowed, reminders are rescheduled automatically. iOS is unaffected. The Tamil and Sinhala wording should be checked by a native speaker.

**v28 candidate:**

- **Cleaner Nearby and More tabs.** Removed the long source and privacy notes, the "Download mapped mosque data" link, the HAC disclaimer text and the "Your settings remain on this device" card. A small OpenStreetMap credit stays at the bottom of Nearby (the map data licence requires it). Nothing behind the scenes changed.

## v27 · 2026-12-06 (live)

Production: `muslim-lanka-web` **function version 27** (app v27, commit `6835ae1`), stage v22, Vercel bridge v11 (`dpl_4EbtHuTtr2tV1Beb9ZQkFrNdAYoa`, Seoul). Migration `20261206060504_app_settings_photos_switch` applied. Rollback: `release/index-v26.ts`.


- **Mosque photos without a paid key.** Photos come from free sources, in order: the owner's own photos (Supabase Storage bucket `mosque-photos`; file names in `docs/mosque-photo-names.csv`), Google Places only if a key is ever added, Wikimedia Commons (from OpenStreetMap tags, no account) and Mapillary street-level photos (free `MAPILLARY_TOKEN`). Each photo shows its credit and licence. Photos are on by default; the owner can turn them off with the app_settings key `photos`. Setup: `docs/PHOTOS-SETUP.md`.
- Vercel bridge v11: images may also come from the project's Supabase Storage, `upload.wikimedia.org` and `*.fbcdn.net` (Mapillary).

**v26 (deployed to production as function version 26; photos stayed off because no Google key was added):**

- **Real mosque photos** (Google Places) as thumbnails in Nearby. Photos load only for rows near the screen and show the photographer credit plus "Google Maps". They turn on when the owner adds the `GOOGLE_PLACES_KEY` secret (`docs/PHOTOS-SETUP.md`); until then the map thumbnails stay. The server stores only Google place IDs and accepts only mosques from the app's own directory.
- Vercel bridge v10: images may also come from `*.googleusercontent.com`.

## v25 · 2026-12-06 (live)

Production: `muslim-lanka-web` **function version 25** (app v25, commit `3306b93`), stage v19, Vercel bridge v9 (`dpl_3ksQ5yCtdqdFBwahojWpvBmUY5St`, Seoul). MapTiler enabled through the `MAPTILER_KEY` secret. Rollback: `release/index-v24.ts`.


- **Mosques: turn-by-turn navigation.** The arrow opens Google Maps straight into navigation (walking within 1.5 km, otherwise driving). Only the destination is sent.
- **Mosque map and thumbnails** (MapTiler): a small map preview beside each mosque, and a **Show map** view with drag, zoom and pins. Tap a pin for "Start navigation". Turns on when the owner adds the `MAPTILER_KEY` secret (`docs/MAPS-SETUP.md`); until then the app shows mosque icons.
- The top bar now reads "ACJU times · choose your zone" (it used to say "confirm zone and times").
- Vercel bridge v9: the security policy allows MapTiler images only.

- **Faster in Sri Lanka:** the Vercel proxy now runs in Seoul (`icn1`), next to the Supabase database, instead of Washington DC (`iad1`). Requests no longer cross the Pacific twice. Live since 2026-12-06 (deployment `dpl_2e4sytBFqN1xrvFNFDnHVydMrMAB`, a redeploy of the same bridge code).
- Mobile app (`mobile/`, Capacitor) builds in CI for Android and iOS; not yet in the stores (owner accounts pending).

## v24 · 2026-12-06 (live)

Production: `muslim-lanka-web` **function version 23** (app v24, commit `7a5b204`), stage v17. Deployed by ChatGPT, verified by Claude. Rollback: `release/index-v23.ts`.


- **Official ACJU times apply automatically** once a zone is chosen: no monthly confirmation needed for the timetable or reminders. A user's own adjusted times still win, and dates with no published ACJU timetable still show no times (owner decision, 2026-12-06).
- **Mobile app (`mobile/`, Capacitor):** one codebase for Google Play and the App Store. Prayer reminders use the phone's own notifications, so they work with the app closed (14-day rolling plan on Android, 6 days on iPhone within Apple's limit, plus a reminder to reopen the app). Live settings and the mosque list come from the server; Discover is hidden in the app.
- Store submission kit and privacy policy draft: `docs/STORE-SUBMISSION.md`.

## v23 · 2026-12-06 (live)

Production: Supabase Edge Function `muslim-lanka-web` **function version 22** (app v23, from commit `6250627`), staff portal `muslim-lanka-staff` v5, stage `muslim-lanka-combined-stage` v16, migration `20261206020848_app_settings_admin_controls`. Deployed by ChatGPT; verified by Claude. Includes v22 (fresh GPS, reliable Qibla, travel-zone prompts). Rollback: `release/index-v22.ts` or `release/v21-rollback.ts`.


- **Admin controls** (staff portal → App settings; administrators with MFA only, every change audited):
  - an announcement banner in English, Tamil and Sinhala, with an "important" style and an optional expiry date
  - a Hijri date on/off switch and a default day offset (−2 to +2) to match ACJU moon sighting
  - a switch to show or hide the Discover tab
- **New App settings screen** (More → App settings): show or hide the Hijri date, adjust it by up to two days, and use 24-hour time.
- Offline mode now works on any HTTPS host, including a future custom domain (audit M6).
- Android: alarms the phone delivers up to 10 minutes late now show as delayed instead of being dropped; recorded Adhan plays only for on-time alerts (audit M1).
- Fixed the staff portal nonce bug (audit L1); updated the Open Food Facts User-Agent (audit M8).
- Fixed a hidden-element bug: buttons with `hidden` could still show because of `display:flex` styling.

- v22 candidate: reject stale or invalid location fixes, re-request location when returning to the app, and prevent misleading Qibla illumination when GPS or compass quality is inadequate.
- Suggest a new ACJU prayer zone when the device moves, without silently changing a confirmed timetable.
- Offline worker v5 and updated Android debug candidate; production deployment pending owner approval.

## v21 · 2026-12-06

Production: Vercel `dpl_6LicGoEWMh2fjsQyHdu3FsS5gB6y`, Supabase Edge Function `muslim-lanka-web` v21, stage v14. Full notes: [`README-v21.md`](README-v21.md).

- ACJU 2027 monthly references for all 13 zones (4,745 rows), plus 403 references for December 2026.
- ACJU Ramadan 1448 dated timetable (8 Feb – 17 Mar 2027, 494 rows).
- An earlier month confirmation is set aside if the official times change. February and March need confirming day by day.
- Link to the source PDF for the selected date.
- Offline service worker v4.
- Android v21 debug candidate: exact-alarm reminders and an optional recorded Adhan you supply yourself.

## v20 and earlier

Rollback sources: `release/v20-rollback.ts`, `release/v19-rollback.ts`.
