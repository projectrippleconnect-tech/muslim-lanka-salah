# Development log

Newest entries first. Every agent adds an entry for each PR: the date (Asia/Colombo), the agent, the branch, what was done, and how it was tested.

---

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
