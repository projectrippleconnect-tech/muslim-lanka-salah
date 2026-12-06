# Rijal Al-Fajr: simplicity-first plan

Owner decision, 6 December 2026: build Rijal Al-Fajr in phases, with simplicity as the top rule. The long-term vision is Model F (reviewed by ChatGPT and Claude). This file is the build plan. Each phase ships only after the one before it meets its "done when" line.

## The simplicity rules (every phase)

1. One main action per screen.
2. Any task done in 3 taps or less.
3. No login unless truly needed.
4. Big buttons, plain words, no jargon.
5. Tamil, Sinhala, English: chosen once, remembered.
6. Smart defaults: the app decides, the user doesn't have to.
7. No settings screens full of options.
8. Hide complexity inside the system, never on the screen.
9. If a feature needs explaining, simplify it or remove it.
10. The "elder test": a 60-year-old masjid volunteer can use it without help.
11. Core Salah (prayer times, Qibla, Nearby, Discover) never changes or slows down.
12. If in doubt, leave it out.

## Phase 0: foundations

- Rijal Al-Fajr is a separate module with an owner on/off switch (app_settings key `fajr`). ✅ v30 (the migration still needs owner approval)
- Google Play and Apple developer accounts. ⛔ owner (`docs/STORE-SUBMISSION.md`)
- Short privacy policy in three languages at a public URL. ⬜ (already on the roadmap)
- Early advice from scholars or ACJU on challenge design and future rewards. ⬜ owner
- A backup administrator. ⬜ owner

## Phase 1: My Fajr (personal, no login): ✅ built in v30

- A small "My Fajr" card at the end of Today, under the prayer times (which do not move).
- "Did you pray Fajr today?" **At masjid** / **At home**: one tap, with Undo.
- Streak and total, shown only once there is something to show.
- 7, 30 or 40 day challenges, counted as days prayed since the start. A missed day never erases progress. The only message about missing a day is a gentle one.
- "Fajr reminder" opens the existing reminder settings. There is no second reminder system.
- Saved on the phone only (`ml.fajr.v1`). Nothing is sent to any server. No accounts, GPS, masjids, prizes, rankings or sharing.

**Done when:** about 100 testers have used it for 30 days with no lost progress and no effect on the core app.

Known limit: progress lives in the phone's browser storage, so clearing app data or switching phones loses it. Cloud backup arrives with optional accounts in Phase 2.

## Phase 2: My Masjid (announcements)

- Users (no login): **Follow** a masjid, a "My Masjid" list of announcements and Jama'ah times, notifications on or off per masjid.
- Masjid admins (Google or email-link sign-in): three buttons only: **Post announcement**, **Update Jama'ah times**, **Volunteers**.
- Joining: sign in, find the masjid in the directory, send proof (committee letter), owner approves.
- Report button on announcements. The owner can hide posts.
- Optional account for users: backs up Phase 1 progress, imported once and still labelled self-reported.

**Done when:** about 10 masjids post regularly, and admins finish setup in under 5 minutes using only a phone.

## Phase 3: Masjid Fajr (pilot with 5–10 masjids)

- Volunteer: one **START FAJR** button, a 4-digit code that changes every 2 minutes, a tick list for people without phones, then **FINISH**.
- Participant: **I'm at the masjid**, enter the code, "Fajr recorded ✓".
- Parent: **Add child** (first name and age group). Parent marks the child, volunteer confirms.
- Accounts needed here, with account deletion in the app. All checks run on the server and every change is logged. Appeals go to the masjid admin first, then the owner.
- Statuses shown: Recorded ✓ / Pending ⏳ / Not accepted (tap to appeal).

**Done when:** one full 30 or 40 day challenge is completed, children without phones took part, and volunteers say it is easy.

## Phase 4: small rewards

Only after Phase 3 succeeds and scholars and legal advice approve. Small local rewards come first. Only masjid-confirmed attendance counts. Sponsors give rewards directly and Salah never handles money. Rules are shown before a challenge starts. A second person checks a random sample of confirmations. Umrah comes only after small rewards have worked.

## Later, only if people ask

GPS check-in for national challenges, all five daily prayers, Ramadan/Taraweeh, wider family and women's home-prayer tracks, Janazah notices, events, classes.

## Never build

Public leaderboards or rankings, continuous or background location tracking, face recognition or biometrics, payments or wallets inside Salah, separate apps for masjids.
