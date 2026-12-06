# Muslim Lanka / Salah

Private shared development repository. The v21 release baseline is being imported from the verified source package. No credentials or signing keys are stored here.

# Muslim Lanka - Salah v21 (6 December 2026, Asia/Colombo)

**Production web:** https://muslim-lanka-live.vercel.app/
Supabase public consumer Edge Function version 21. Vercel fixed-origin bridge v8, production deployment dpl_6LicGoEWMh2fjsQyHdu3FsS5gB6y. Stage Edge Function v14. Staff credentials, catalog policies and database schema unchanged. Rollback source is provided for v20 and v19.
 
## Released
- Original Muslim Lanka green/gold Salah interface inspired by navigation/interaction patterns, not a copy of Nusuk.
- Persistent next-prayer countdown and Qibla on the consumer home/other tabs; live device compass when supported and authorized. Geographic bearing/distance fallback, quality/tilt/stale-data checks, alignment glow only on qualifying real location and heading.
- Automatic device location request subject to OS/browser permission; suggested ACJU zone is not silently confirmed. Manual zone and name search when denied. Device location stays local except when the user opens external navigation.
- 535 Muslim places of worship in the Geofabrik 2026-12-04 Sri Lanka OpenStreetMap extract, derived from 546 valid tagged OSM objects with 11 duplicate footprint overlaps removed. 433 named, 102 genuinely unnamed. 248 node positions and 287 representative mapped-area positions. No promise of full official coverage, access or worship arrangements. OSM ID, links, ODbL 1.0 attribution, and map snapshot download retained. Use the dated public snapshot instead of unreliable real-time Overpass requests. GPS sorting and name search are local; update button retrieves currently published dataset. OSM source extract page: https://download.geofabrik.de/asia/sri-lanka.html
- Offline public Salah landing page/service worker v4; staff, catalog API and authenticated content excluded. Browser verified offline-ready marker, sticky prayer, 535 directory and name search. API root, mosque, worker, status, Discover and manifest return HTTP 200.
- Current official ACJU monthly references: 156 PDFs, verified printed zone, district, month, day and chronological times. 4,745 date/zone records for 2027 plus 403 December 2026 references from the month-only December source. 31 existing rows changed from earlier data; 148 missing date/zone rows restored. 13 Ramadan 1448 PDFs, 494 dated rows covering 2027-02-08 to 2027-03-17 in all zones, used in that exact date range (does not assert lunar sighting dates). Original PDFs linked. Monthly sources are month-only; users confirm applicable year, zone, school (default Shafi'i Asr), and building height. Manual dated adjustments allowed. Previously confirmed monthly times that differ from updated references are no longer treated as active until user reconfirms; Feb/Mar require daily confirmation. Does not imply official endorsement.
- ACJU current source: https://www.acju.lk/prayer-times/ ; audit includes 169 source URLs and hashes; only factual extracted times, not copying PDF artwork or logos.

## Android test candidate
- Compiled with verified JDK 17, Android SDK platform & build tools 36, the bundled Kotlin 2.0.21 compiler from checksum-verified Gradle 8.13 (source Gradle project uses Kotlin 2.2.21 and AGP 8.13.2). Direct build script compiles Kotlin, runs JUnit, D8 dexes, AAPT2 links, zipalign aligns and apksigner verifies APK. Debug test package lk.muslimlanka.salah.dev, min Android 8, target Android 16, distinct from production package. APK signed with disposable debug key (NOT a production key). No private key included. The standard Gradle dependency build was not completed in this environment.
- Android-only rotation vector, true-north magnetic declination, Android location prompt; offline WebView restricted to bundled page. External Discover opens the live site in browser. No remote JS bridge.
- User opted-in per-prayer exact alarms with system permissions, local confirmed dated time plan; reinstallation on boot/time/timezone/permission change and cancel old revision on upgrade. Before-time and at-time system notifications.
- Optional local user-provided recording (licensed audio file, <=30 MiB and <=10 minutes), separate opt in, foreground service with Stop action, no uploads, silent mode and DND respected, audio focus respected, normal system notification fallback if no recording or service start is refused. No copyrighted audio embedded. User must enable system precise alarms and notifications and confirm dates.
- Native compilation, 7 Kotlin/JUnit tests, 6 JS bridge tests, signed APK v2/v3 verified. Physical location, rotation vector, sound, notification timing, alarm delivery/reboot and actual Android installation not verified because no real phone/emulator is connected. No iOS binary or store publication. Android debug APK is for controlled installation/testing; release signing, device tests, store policies, and review remain.
 
## Remaining external blockers
- HSE/HAC: interpreted as Sri Lanka Halal Assessment Council's certification data; official verification directory and source registry connected, no authorized external feed/API credentials or reviewed publication data (zero reviewed product/restaurants as observed). Do NOT claim a live certification feed. Obtain provider confirmation/access and data terms before automated feed ingestion; draft in HAC_FEED_HANDOFF.md. No message sent.
- Physical device acceptance of GPS, illuminated Qibla, reminders and recorded adhan. Debug build is not the app store release. Need release signing/account, iOS development environment if required, and store submission consent.
- Do not claim the map is real-time or exhaustive. Refresh Geofabrik extract on a defined schedule when operational owner approves; the current API serves the validated dated dataset.
 
## Reproduce and test
- python build-v20.py (requires v19 rollback); python build-v21.py (from v20 rollback); python build-native-v21.py.
- node test-live-v21.cjs; node test-acju-v21.cjs; node test-nearby-v21.cjs; node test-sw-v21.mjs; node bridge-v20/test.mjs; node test-native-bridge-v21.cjs.
- Native standard Gradle source in native-v21 (JDK17, SDK36); direct verified build script build-android-debug-v21.sh requires JDK/SDK/Gradle paths. Distribute only test APK, not the debug key.
- Extractor needs Python osmium 4.3.2 and shapely 2.2.0. Data audit files included, raw large map archive and SDK/third-party dependencies are not included. Re-download official dated extract and check MD5; PDF audit references original files.
