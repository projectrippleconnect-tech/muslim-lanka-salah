# Muslim Lanka / Salah v22 — 6 December 2026

## What changed since v21
- Automatic device position is validated using its original measurement timestamp. Stale, impossible, negative-accuracy and future-dated fixes are rejected; stale positions cannot illuminate Qibla or sort nearby locations. The foreground requests a fresh fix after returning from the background.
- The Qibla indicator distinguishes weak GPS accuracy and poor compass readings. Alignment illumination still requires valid recent position and heading. Browser orientation updates are throttled to avoid excessive redraws, while quality/tilt changes are processed.
- A reliable location fix in Sri Lanka can suggest a different representative ACJU zone, including after the user travels. The manual selection sheet preselects the suggestion, but the app never silently overwrites a confirmed timetable.
- Offline cache v5 validates the new public landing-page marker; the fixed-origin Vercel bridge and staff/Discover access remain unchanged.
- Android v22 includes the same changes, updated version/revision, and the local declination bridge receives only validated coordinates. The APK uses the same disposable debug-signing certificate as v21, not a production key.
- ACJU data, source audit, 535 mosque records, permissions, table schema, authentication, source-registry and staff implementation unchanged. No HAC/HSE feed is falsely marked live.

## Tests / staging
- 10 core web, 5 prayer reference, 9 mosque, 6 offline-worker, 6 native bridge, 5 fixed-origin bridge, 6 fresh-location tests, 7 Kotlin tests: 54 automated checks passed. Signed v22 debug APK verified with APK signature v2/v3. The direct build completed; standard Gradle dependency build not yet verified.
- Stage function v15 and Vercel preview returned the expected prayer landing page, status, 535 mosques, service worker, manifest, and Discover. Browser UI: sticky prayer countdown visible while scrolling nearby tab, mosque name search, Qibla fallback with no GPS/heading, offline-ready indication. Browser sensor/geolocation permission not granted; synthetic unit tests are not physical-device verification.
- The additional Playwright mobile-width test harness is provided but not executed successfully: the local Chromium executable was missing and browser installation failed. Cloud browser smoke tests were completed instead.
- No device or emulator was connected; hardware test and signed store release remain pending.

## Maintain reproducible source
Build v22: `python build-v22.py` (uses retained v21 rollback), `python build-native-v22.py`.
Tests: `node test-live-v22.cjs`, `node test-acju-v22.cjs`, `node test-nearby-v22.cjs`, `node test-sw-v22.mjs`, `node test-native-bridge-v22.cjs`, `node test-gps-v22.cjs`, `node bridge-v20/test.mjs`.
APK test build: `build-android-debug-v22.sh` with verified JDK17, SDK36, Gradle 8.13 paths. Never commit signing keys, tokens, .env, local build products or client secrets.
Before editing, check Git main for another agent's changes, create a branch, run tests, stage and review the diff before deploying. Vercel's fixed-origin bridge reads the live Supabase consumer function. Git commits are not automatic production deployments. Check the production function version before redeploying and retain exact rollback source. Do not change unrelated Supabase projects or account billing.

## On-device acceptance
1. Install the test APK on an Android phone. Grant location while using the app only. Confirm the sticky next prayer and GPS zone suggestion, compare the suggested zone with ACJU's linked timetable. Confirm the correct zone and date / adjustments.
2. Place the phone flat in portrait, orient by a trusted compass, rotate through the Qibla. Check the dot illuminates only near the real Qibla with good readings, goes out when rotated or tilted, and clears when location is denied or stale. Pause app and return; verify a fresh location.
3. Open Nearby, compare distances, test offline search and Maps links. Test permission denial and re-enable. Test all three languages.
4. In reminder settings, enable notifications and precise alarms. Confirm actual prayer dates and set 10-minute-before and on-time reminders; test foreground, screen locked, reboot, Android battery policies, permission revoke and re-enable. Check duplicate/stale alarm avoidance. Optional adhan uses a local authorized recording: verify sound, stop action, silent/DND behavior, no recording fallback.
5. Verify release-signing account, production keys, privacy documentation and Android/iOS store acceptance before publication. Do not upload debug APK to a store.

## External dependencies
- HSE/HAC source: explicit provider identity, authorized feed/API credentials and data terms required. Existing official lookups are linked. No reviewed product or restaurant certifications presently published. See HAC_FEED_HANDOFF.md.
- Physical Android location, real heading/alignment, exact-reminder delivery and recorded adhan need an actual device; iOS and store release need respective environments/account approvals.
