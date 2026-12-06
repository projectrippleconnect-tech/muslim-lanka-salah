# Muslim Lanka – Salah v21: technical audit

**Date:** 6 December 2026 · **Auditor:** Claude (Claude Code) · **Baseline:** `main` at v21 (`9bbbd7a`)
**Scope:** web frontend, Edge Function backend, Supabase database, Vercel bridge, Android app, prayer timetable, Qibla, GPS, mosque directory, offline mode, Adhan reminders.
**Method:** I read the code in this repo and the source of the deployed staff function. On Supabase I made read-only checks (Edge Function list, security and performance advisors, RLS policies, function privileges, row counts, last 24 h of function logs). On Vercel I read the project metadata, the last 7 days of runtime errors, and the live `/?api=status` endpoint. I ran all test suites. **Nothing in production was changed.**

---

## 1. Summary

v21 is a careful, privacy-respecting app with good security fundamentals: a nonce-based CSP, a fixed-origin proxy, RLS on every table, MFA required for staff, and no secrets in the source. The prayer-time logic deliberately fails closed. All 48 automated tests pass (41 web/data checks and 7 Android unit tests).

The main risks are not security bugs. There are four:

1. **Reminders barely reach users.** On the web, reminders only fire while the app is open. The Android app, which can deliver real alarms, has never been released or tested on a phone. On both, reminders need the user to confirm the timetable every month.
2. **The way releases are built** (patching a 640 KB JSON string inside the previous release) will get harder and riskier with every version, especially now that three agents work in parallel.
3. **The repo isn't yet the full source of truth.** Three of the four deployed Edge Functions and all eight database migrations exist only in Supabase.
4. **The bundled timetable data ends on 31 December 2027.**

---

## 2. Completed work that must be preserved

| Area | What works in v21 |
|---|---|
| Prayer timetable | ACJU references for all 13 zones: December 2026 and every 2027 date (5,148 day/zone rows, all checked for chronological order), plus Ramadan 1448 dated times (8 Feb – 17 Mar 2027). Fails closed at midnight boundaries and when no reference exists. If an official source changes, the earlier confirmation is set aside. |
| Qibla | Correct great-circle bearing (Kaaba at 21.4225, 39.8262). Live compass with sensor-quality, tilt, staleness and portrait checks. The alignment glow appears only with a real fix and heading. Android corrects for magnetic declination. |
| GPS and privacy | Location is requested only with OS permission and kept on the device. Users can pause it. Choosing a zone is never automatic. |
| Mosque directory | 535 OSM places (Geofabrik extract, 2026-12-04) with ODbL attribution. Local search and distance sorting. A dated snapshot that can't be downgraded. Honest coverage wording. |
| Offline | Service worker v4 caches only the public Salah page and verifies it is the real page before caching. Staff pages, the API and POST requests are never cached. |
| Languages | English, Tamil and Sinhala for the core interface. |
| Android (debug) | Locked-down WebView (bundled page only, no internet permission, no remote JS bridge). Exact-alarm reminders rebuilt after reboot, time or timezone changes and upgrades. Optional Adhan recording that the user supplies, played locally through a stoppable foreground service that respects silent mode and DND. |
| Backend and database | RLS on every table. Anonymous users see only published or approved rows. Staff writes need an MFA session (`aal2`), an active staff record, version locking and an audit log. `SECURITY DEFINER` functions have a pinned `search_path` and aren't callable by `anon`. |
| Bridge | Fixed upstream (no open proxy), HTML refused unless it carries exactly one valid nonce, a 10 KB POST limit, and redirects blocked. |

---

## 3. Findings

Severity: 🔴 high · 🟠 medium · 🟡 low. **Area** codes: WEB frontend, BE backend, DB database, AND Android, OPS process.

### 🔴 High

| # | Area | Finding | Impact | Recommendation |
|---|---|---|---|---|
| H1 | WEB | **Web reminders only fire while the app is open** (`webAlerts: "App-open reminders · not exact alarms"`). There is no Web Push. | Most web users get no Adhan notification. | Add Web Push for confirmed times, with VAPID keys kept server-side and no location sent. Until then, say this clearly on screen and point users to the Android app. |
| H2 | AND | **The Android app isn't released.** It has a debug key only, no release signing, no real-device testing (GPS, compass, alarm delivery, reboot, Adhan audio) and no Play listing. | The only channel for dependable reminders isn't available to users. | Set up release signing (owner's keystore, never committed), run a device test checklist on 2–3 popular Sri Lankan phone brands, then make an internal Play test release. |
| H3 | WEB/AND | **Reminders need the timetable confirmed every month** (daily in February and March 2027), and only confirmed dates are scheduled. | Many users will never confirm, so they never get reminders. | Keep the fail-closed principle but cut the friction: confirm once per zone and source, re-prompt only when the source changes, and show clearly why reminders are paused. Needs an owner decision on what counts as "confirmed". |
| H4 | OPS | **The repo is missing deployed source:** `muslim-lanka-staff` (v4), `muslim-lanka-sources` (v2) and `muslim-lanka-combined-stage` (v15) Edge Functions, plus all 8 database migrations. Stage is at **v15**, though the v21 notes say v14. *Update: this is ChatGPT's v22 candidate (PR #2).* *Update 2: migrations, schema snapshot and functions exported to `supabase/`. The base schema was found to have been created outside the migration history.* | Work could be lost or overwritten, and nobody can review or rebuild these pieces. | Export every function and migration into `supabase/` (read-only download), commit it, and record in the development log what is on stage whenever it changes. |
| H5 | OPS | **The build process is fragile.** Each `build-vNN.py` loads the previous release, applies exact-match string replacements to a 440 KB JSON-encoded HTML string, and writes the next release. Replaced code is left in place: `startQibla` and `openZones` are no longer called, and `paint`, `tick` and `scheduleForeground` are now one-line wrappers around their `…New` versions. | Every change is risky and hard to review, and parallel agents will constantly collide on one huge line. | Move to real source files (`src/`) and a single build that **reproduces v21 byte-for-byte** first, so the refactor is provably safe. Then remove the dead code. |
| H6 | DATA | **Bundled timetables run from December 2026 to December 2027 only.** | From 1 January 2028 the app shows "no timetable" and reminders stop, unless 2028 data ships in time. | Make the ACJU import (`v20-input/`, `parse-acju-v20.py`) a repeatable, tested yearly pipeline, and schedule the 2028 update for about Q4 2027. |

### 🟠 Medium

| # | Area | Finding | Recommendation |
|---|---|---|---|
| M1 | AND | **A reminder delivered more than 90 s late is silently dropped** (`consume`: `age in 0..90_000`). Battery savers on popular Android brands often delay exact alarms. | Show a late reminder, marked as late (e.g. up to 10 minutes), instead of dropping it. Record the drops for diagnosis. |
| M2 | AND | Alarms are planned **only 30 days ahead** and refreshed only when the app opens, the phone reboots or the time changes. If the app isn't opened for a month, reminders stop without warning. | Add a daily self-refresh alarm (or WorkManager job) that extends the plan from the stored confirmed data, and a notification when reminders are about to run out. |
| M3 | AND | Version numbers are hard-coded (`revision == 21`, `salah_native_plan_v19`, channel IDs `…_v19`). The next version's upgrade path depends on these. | Add an explicit migration step and an upgrade test (v21 to v22 keeps reminders). |
| M4 | WEB/AND | **Incomplete translation.** The timetable-entry, source and reminder settings sheets (`openSchedule`, `openSource`, `openReminders`), the v21 source and Ramadan notices, and **all Android notifications** ("It is time for Fajr") are English-only. | Move every string into the three-language dictionary and add a test that fails on missing keys. |
| M5 | WEB | **Performance.** The Vercel function runs in `iad1` (US East) and proxies to Supabase in Seoul (`ap-northeast-2`), so a user in Sri Lanka goes Colombo, US, Seoul, US, Colombo. Every visit re-downloads about 440 KB of HTML (`no-store`). *I couldn't time the page from this environment.* | Move the Vercel function to an Asian region, and send the large data separately with long-lived caching so it isn't re-sent on every load. Measure before and after from Sri Lanka. |
| M6 | WEB | The service worker registers only when `location.hostname.endsWith('vercel.app')`. | A custom domain (e.g. muslimlanka.lk) would silently lose offline mode. Use an allow-list of hosts. |
| M7 | DB/BE | **Discover has no content:** 0 published products, 0 restaurants, 0 staff, 0 auth users (2 submissions waiting). The staff portal can't be used until two staff accounts with MFA exist. | Owner decision: either onboard staff and populate the catalogue, or hide or soften Discover until there is content. |
| M8 | BE | The public search API and the Open Food Facts lookup have **no rate limit**. The OFF User-Agent still says `MuslimLanka/0.16`. | Add basic per-IP throttling and cache OFF results. Update the User-Agent and include contact details, as OFF asks. |
| M9 | WEB/BE | The halal "nearby" API accepts the user's coordinates, while the Salah side promises that location stays on the device. | Check that the Discover screen says clearly when coordinates are sent and why. Consider rounding them before sending. |

### 🟡 Low

| # | Area | Finding |
|---|---|---|
| L1 | BE | In the staff function, `crypto.randomUUID().replaceAll("-")` has no replacement argument, so every nonce contains the text `undefined`. It works, but it's a bug. Use `replaceAll("-", "")`. |
| L2 | DB | Advisors list only INFO items: 15 unused indexes (expected, since tables are empty) and 2 private tables with RLS but no policies (intended: only service code reaches them). No action yet. |
| L3 | WEB | When the stored zone is invalid it falls back to zone 7 (Colombo). That's harmless because nothing is used until confirmed, but it's worth showing "choose your zone" instead. |
| L4 | OPS | Version suffixes in file names (`-v20`, `-v21`) and separate rollback copies duplicate what git tags do. Retire them after H5. |
| L5 | OPS | Logs: 4 HTTP 503 responses from `muslim-lanka-web` and 2 from stage in the last 24 h (catalogue or status lookups). No Vercel runtime errors in 7 days. |
| L6 | AND | Notifications use the generic system alarm icon, and the launcher icon is a basic vector. Needs proper artwork before the store release. |

---

## 4. Unfinished features

| Feature | State | Blocked by |
|---|---|---|
| Android store release | Debug candidate only | Owner's signing key and Play account, device tests |
| Physical device acceptance (GPS, Qibla glow, alarms, reboot, Adhan audio) | Not done | A real phone (owner or tester) |
| Web Push reminders | Not started | Development (H1) |
| 2028 timetable | Not started | ACJU 2028 publication |
| HAC halal certification feed | Not connected (handoff drafted) | HAC authorization; email not sent |
| Staff onboarding and catalogue content | 0 staff, 0 entries | Owner: two staff accounts with MFA |
| Scheduled OSM mosque refresh | Manual | Owner to approve a schedule |
| iOS app | Not started | Owner decision |

---

## 5. Recommended plan

**Phase 1: foundations (no effect on users, no production changes)**
1. Export the missing Edge Function sources and migrations into `supabase/` and document stage v15 (H4).
2. Split the app into real source files with a build that reproduces v21 exactly, then remove dead code (H5, L4).
3. Complete the translations and add a missing-key test (M4).

**Phase 2: reliable reminders**
4. Android hardening: handle late delivery, refresh the plan daily, add the version migration (M1–M3).
5. Release signing, the device test checklist, and an internal Play test (H2), with the owner.
6. Reduce confirmation friction (H3), after the owner decides on the rule.

**Phase 3: reach and speed**
7. Web Push reminders (H1).
8. Region and caching fixes for performance (M5) and the custom-domain offline fix (M6).
9. The yearly ACJU data pipeline, ready before Q4 2027 (H6).

Production releases at the end of each phase need the owner's written approval (see `AGENTS.md`).
