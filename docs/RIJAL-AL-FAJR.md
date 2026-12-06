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

## What users get (v31, live 6 December 2026)

**Today card** (under the prayer times, which never move)
- "Rijal Al-Fajr · رجال الفجر", streak and total
- One big **Mark Fajr as completed** button, then "Alhamdulillah! Fajr completed."
- An optional, private "At the masjid / Elsewhere", plus Undo
- A compact challenge bar when a challenge is running, and **Open tracker**

**Tracker page**
- Total Fajr, current streak, longest streak, and what is still to go
- Month calendar showing completed, not marked and upcoming days. Tap a past day to record or correct it. Future days can't be marked.
- The month's progress, and private milestones at 1, 7, 15, 30, 40, 100 and 365
- Challenges of 7, 30, **40 (suggested)**, 100 or 365 days, or continuous tracking. Each can start today, tomorrow or on a chosen date (up to 60 days ahead).
- A challenge counts days prayed since its start, so a missed day never erases progress
- Fajr and wake-up reminders (the existing reminder settings: "before" is the wake-up alert)
- Show on the Today screen (on/off), a privacy note, and **Delete all tracker data**

Since v32 the tracker lives in its own **Fajr** tab in the bottom bar. "Open tracker" on the Today card and Discover > Your space > Rijal Al-Fajr also open it. The owner can still switch the whole feature off with app_settings `fajr`.

## How it works

- Storage: browser storage key `ml.fajr.v1` on the phone, `{v:2, days:{"YYYY-MM-DD":"c"|"m"|"h"}, ch:{len,start}|null, hide}`. One entry per Sri Lanka date (`localDateKey`, Asia/Colombo). v30 data is read as-is, and its "at home" entries now read as "elsewhere".
- Every read is sanitised: unknown values and impossible dates are dropped, never the whole history.
- Android store app: cloud backup and device-to-device transfer are switched off (`mobile/scripts/setup-native.sh`). The older native build already had `allowBackup="false"`.
- No server change: `release/index.ts` differs from v30 only in the embedded page.

## Known limits

- Progress is lost if app data is cleared, the app is uninstalled or the phone is lost. The tracker page says so. Optional export/import could come later.
- iPhone: there is no iOS build yet. When there is, Safari/WebView storage may be included in iCloud backups. Excluding it needs a small native change.
- Bedtime and "update your progress" reminders are not built. Fajr and wake-up reminders use the existing system. Extra reminder types would need changes to the reminder scheduler on web and Android.
- The app has no dark theme yet. The tracker follows the app's light design.
- On some phones Sinhala month and weekday names fall back to English (the browser's date support, not the app).
- Tamil and Sinhala wording should be checked by a native speaker.

## Shelved work (kept, not active)

- **Phase 1 (v30, live):** the original My Fajr card. v31 grows it in place, and existing users' records carry over.
- **Phase 2, My Masjid (unfinished):** parked on branch `claude/my-masjid-phase2`. Its migration was never applied, nothing was deployed, and no tables exist in production. Don't merge it without finishing and re-reviewing it.
- Later phases (masjid-confirmed attendance, rewards) are not started.
