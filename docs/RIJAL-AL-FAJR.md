# Rijal Al-Fajr · رجال الفجر

**Guiding principle: encourage worship without monitoring the worshipper.**

## Current scope (owner decision, 6 December 2026)

Rijal Al-Fajr is a private Fajr habit tracker inside Salah. Every record stays on the user's phone.

- No login, no accounts, no identity checks
- No GPS attendance, no QR codes, no masjid-managed attendance
- No cloud sync, no central attendance database, no new tables for prayer records
- No leaderboards, no prizes, no sharing of anyone's attendance
- Nothing about a user's Fajr is sent in any request, analytics or log

The broader masjid platform (Models E/F, phases 2 and later) is **shelved**. See "Shelved work" below.

## The simplicity rules (still apply)

One main action per screen. Big buttons, plain words. No login. Tamil, Sinhala and English. Core Salah (prayer times, Qibla, Nearby, Discover) never changes or slows down. If in doubt, leave it out.

## What users get (v34, Rijal Al-Fajr 2.0)

Tagline: "Every dawn. A new beginning." Footer: "Private. Personal. Purposeful." Emerald, gold and cream.

**Today card** (compact, under the prayer times, which never move; can be hidden)
- Title in English and Arabic, the day's status, the upcoming Fajr time, one quick action and (optionally) the streak.

**Fajr tab**, in this order: daily card, this week, stats, journey, calendar, milestones, reminders, privacy and backup.

- **Daily card states** (ACJU times for the chosen zone, Asia/Colombo):
  - A, after Isha until midnight: "Prepare for Fajr" with tomorrow's Fajr and sunrise, a countdown, today's status and the reminder summary.
  - B, midnight until Fajr: "Fajr has not started yet", today's times and a countdown. Nothing can be recorded for today yet.
  - C, Fajr until sunrise: "It is Fajr time" until sunrise, with "I have prayed Fajr". The record notes "before sunrise", which can be changed.
  - D, recorded: "Alhamdulillah! Fajr completed." with optional details and Undo.
  - E, after sunrise with no record: "Have you prayed Fajr today?" and "Yes, record it", with no time assumed and no guilt wording.
  - Z, no zone chosen: "Choose ACJU zone". Recording is still possible, but never before 04:00.
- **Optional details:** before sunrise, after sunrise or prefer not to say; at the masjid or elsewhere.
- **This week:** a Mon–Sun strip. A tap opens the day editor; future days are disabled.
- **Stats row:** this week (recorded / days so far), current streak, total. "More statistics" adds this week, month and year as "n of m days · %", the longest streak, before-sunrise and masjid counts (only when used), and the definition: recorded days ÷ days in the period, from the later of the period start and the first day of tracking, up to today (never future days).
- **Journeys:**
  - The options are 7 First Step, 15 Building Consistency, 30 Building a Habit, 40 Commitment Journey (pre-selected), 100 Dedication Journey, 365 Year of Fajr, Lifetime Journey (no end) and Personal Goal (2–1000 days).
  - A journey starts today, tomorrow or on a chosen date, from 30 days back to 60 days ahead.
  - Each journey is a date window: it ends on start + N − 1 plus any paused days.
  - The card shows the dates, "Day x of N", duration, days so far, records, days to go, % (records ÷ N) and a progress bar.
  - A future journey reads "Starts tomorrow" or "Starts {date}", never "started".
  - Pause and resume (paused days don't count and move the end date), Extend (+7/15/30/40), End, and when finished: Restart, Extend or Close.
  - Ended and finished journeys go to a history list. Fajr records are never deleted by journey actions.
- **Calendar:** collapsed by default. Green is completed, light gold is not recorded, light grey is upcoming, and today has a gold outline. Weeks start on Monday; you can go back two years. A tap only opens the day editor, so scrolling never changes anything. No future records.
- **Milestones:** 1, 7, 15, 30, 40, 50, 100, 200, 365, 500 and 1000 recorded Fajrs (records, not streaks).
- **Reminders** (sheet):
  - Wake-up reminder 15/30/45/60/custom 1–120 minutes before Fajr, and at Fajr time. These are the app's existing Fajr reminder settings, so the web and Android schedulers use them unchanged.
  - Night-before reminder (time, shows tomorrow's Fajr), bedtime reminder (time), and a reminder 15 minutes before sunrise, only while today is unrecorded.
  - The sheet shows the permission status, has a test notification, and states plainly that reminders are not a guarantee.
  - Wording is discreet: the title is "Muslim Lanka" and texts like "Tomorrow's Fajr is at 4:48 AM." never say "missed".
  - Web: scheduled while the app is open. Android: added to the native schedule (`fjNativeEvents`) and refreshed each minute and on opening.
- **Privacy and backup:**
  - Show on the Today screen, and show the streak on the Today card.
  - Export a backup (a JSON file named with the date). Import a backup: the file is validated (app id, format, at most 5000 dates, valid values only, future dates dropped) and only replaces the data after confirmation.
  - "How privacy works" page, and Delete all tracker data.

The tracker lives in its own **Fajr** tab (since v32). The owner can switch the whole feature off with app_settings `fajr`.

## How it works

- Code (since v36 built from source, see README): `app/src/js/10-fajr.js` (tracker), `app/src/js/09-fajr-strings.js` (EN/TA/SI strings) and the `.fj-` rules in `app/src/styles.css`. The original v34 input is kept in `tools/build/v34-input/` for `tools/build/build-v34.py`.
- Storage on the phone only:
  - `ml.fajr.v1` keeps the v2 shape that v31–v33 read and rewrite: `{v:2, days:{"YYYY-MM-DD":"c"|"m"|"h"}, ch:{len,start}|null, hide}`. `ch` is written only for journeys older releases understand (7/30/40/100/365/lifetime, never paused).
  - `ml.fajr.x1` holds everything new: `{v:1, t:{date:"b"|"a"|"n"}, ch:{len,start,pz:[[from,to)],paused}, hist:[…], since, rem:{prep,prepAt,bed,bedAt,follow}, card, mirror}`.
  - Older releases never touch `ml.fajr.x1`, so a rollback loses nothing. If an older release starts or ends a journey, v34 notices (via `mirror`) and adopts it.
- Every read is sanitised: unknown values, impossible dates and timing without a record are dropped, never the whole history.
- Only the tracker reads these keys. It makes no network calls (checked by `tests/unit/test-v34.mjs`).
- Android store app: cloud backup and device-to-device transfer are switched off (`mobile/scripts/setup-native.sh`).
- No server change: `release/index.ts` differs from v33 only in the embedded page.

## Known limits

- Records are lost if app data is cleared, the app is uninstalled or the phone is lost, unless the user exported a backup. Backups are plain JSON (not encrypted); the privacy page says to store them carefully.
- **Device protection:** a web page cannot use the phone's fingerprint or face lock, and a PIN kept in the same storage would be false security. The tracker relies on the phone's screen lock and offers "Show on the Today screen" off. Biometric lock could be added to the Android app later with a native plugin.
- **Reminders** are best effort. In a browser they work only while the app is open. On Android they are scheduled locally, but battery saving, Do Not Disturb, exact-alarm permission or a restart can delay or stop them. They are rescheduled whenever the app opens.
- The app has no dark theme. The tracker's colours are CSS variables (`--fj-*`), so a future dark theme only needs to redefine them.
- iPhone: there is no iOS build. When there is one, WebView storage may be included in iCloud backups.
- On some phones Sinhala month and weekday names fall back to English (the browser's date support).
- Tamil and Sinhala wording should be checked by a native speaker.

## Shelved work (kept, not active)

- **Phase 1 (v30, live):** the original My Fajr card. v31 grows it in place, and existing users' records carry over.
- **Phase 2, My Masjid (unfinished):** parked on branch `claude/my-masjid-phase2`. Its migration was never applied, nothing was deployed, and no tables exist in production. Don't merge it without finishing and re-reviewing it.
- Later phases (masjid-confirmed attendance, rewards) are not started.
