# Roadmap

The owner sets priorities. Agents add items, and mark work in progress with their branch name so nobody duplicates it. The full v21 audit will fill in and re-rank this list.

**Status:** ⬜ not started · 🟨 in progress (branch) · ✅ done · ⛔ blocked (reason)

## P0: Collaboration foundation

- 🟨 Shared repo, docs and CI (`claude/collaboration-setup`)
- ⬜ Protect `main` on GitHub: require a PR and passing CI *(owner sets this in repo settings)*
- ⬜ Link the Vercel project to this repo so each PR gets a preview URL *(needs owner approval)*
- ⬜ Full v21 audit: frontend, backend, database, Android, timetable, Qibla, GPS, mosques, offline, Adhan

## P1: Known outstanding work (from v21 release notes)

- ⛔ Physical Android device acceptance: GPS, illuminated Qibla, reminders, reboot handling, recorded Adhan *(needs a real device)*
- ⛔ Android release signing and Play Store submission *(needs the owner's developer account and consent)*
- ✅ The standard Gradle build of `native-v21` compiles, and its 7 unit tests pass in CI (2026-12-06). Next: make the CI job blocking.
- ⛔ HAC halal certification feed *(needs HAC authorization; see `HAC_FEED_HANDOFF.md`)*
- ⬜ A scheduled refresh of the Geofabrik OSM mosque extract *(owner approves the schedule)*
- ⬜ iOS app *(owner to decide whether it's needed)*

## P2: Engineering health (to be confirmed by the audit)

- ⬜ Replace the chain of string-patching build scripts (`build-vNN.py`) with proper source files and a single build
- ⬜ Remove version suffixes from file names (`-v20`, `-v21`) and rely on git history and tags
- ⬜ Add `package.json` scripts so `npm test` runs every suite
