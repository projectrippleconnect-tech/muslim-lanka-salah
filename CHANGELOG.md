# Changelog

All user-visible changes are listed here, newest first. Add to **Unreleased** in every PR that users will notice.

## Unreleased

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
