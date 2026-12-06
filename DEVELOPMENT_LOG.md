# Development log

Newest entries first. Every agent adds an entry for each PR: the date (Asia/Colombo), the agent, the branch, what was done, and how it was tested.

---

## 2026-12-06 · ChatGPT · `chatgpt/salah-v22-gps`

- Preserved the v21 baseline and Claude's collaboration/CI setup. This branch is rebased on the owner-approved collaboration merge.
- Added v22 strict GPS timestamp/range/accuracy validation; clear stale or background fixes, reject invalid alignment, throttle browser orientation redraws; suggest a changed ACJU zone without overwriting a confirmed choice. Added equivalent Android behavior and v22 alarm-plan revision.
- Tests: 54 automated checks passed for the v22 candidate (47 JS/bridge + 7 native JUnit); all six v21 JS suites also passed. Android direct debug APK built and v2/v3 signature verified. v21 standard Gradle CI green; v22 standard Gradle CI pending. Playwright local browser unavailable; staged web browser smoke test covered English, Tamil, Sinhala prayer/time navigation, mosque search, no-sensor Qibla, sticky scroll. Inherited minor localization defect: offline-ready label can retain previous language when switching; track separately.
- Supabase stage v15 plus existing Vercel preview passed 6 endpoint smoke checks. The production consumer remains v21; no production database, project transfer, permissions, billing, or live feed changes. Await owner review/merge and explicit production approval.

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
