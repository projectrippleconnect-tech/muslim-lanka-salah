# AGENTS.md: shared rules for every agent

These rules apply to Claude Code, OpenAI Codex, ChatGPT and any human contributor. `CLAUDE.md` points here. If you change a rule, change it in this file only.

## 1. Golden rules

1. **Continue the existing app. Never rebuild it.** v21 is the baseline. Preserve every completed feature unless the owner approves removing it.
2. **`main` changes only through a pull request.** Work on your own branch and open a PR. The owner merges it, or an agent merges it after the owner approves that merge in writing in the current conversation (owner decision, 2026-12-06).
3. **Never overwrite another agent's branch.** If you need their work, branch from theirs or ask in the PR.
4. **Production changes need the owner's explicit written approval.** This covers the Vercel production deployment, the Supabase Edge Functions, and any production database change. Once the owner approves a specific change in the current conversation, an agent may deploy or apply it itself (for example through `.github/workflows/deploy-stage.yml`), then records it in `DEVELOPMENT_LOG.md` and `CHANGELOG.md`.
5. **The production database is read-only for agents** until the owner says otherwise. Schema changes go through a migration file in a PR and are applied only after approval.
6. **No secrets in the repo, chat or logs.** Keys live in Supabase and Vercel environment settings. Never commit `.env` files, keystores or service-role keys.
7. **Don't overclaim.** Never say a feature is "official", "live", "verified" or "real-time" unless it truly is. This applies above all to prayer times, halal status and mosque coverage, and follows v21's existing honesty rules.

## 2. Branches

| Prefix | Owner |
|---|---|
| `claude/<topic>` | Claude Code |
| `codex/<topic>` | OpenAI Codex |
| `chatgpt/<topic>` | ChatGPT |
| `main` | Protected; the source of the last approved release |

- Keep each branch to a single topic and keep it short-lived. Rebase on `main` before asking for review.
- Before starting a task, check the open PRs and `DEVELOPMENT_LOG.md` so you don't duplicate someone else's work.

## 3. Pull requests

Every PR must:

- describe **what** changed, **why**, and **how it was tested**
- pass every test suite listed in the README
- add tests for new behaviour
- add an entry to `DEVELOPMENT_LOG.md`, plus `CHANGELOG.md` under *Unreleased* if users will notice the change
- name its author agent in the title, e.g. `[claude] Fix Qibla stale-heading check`

Another agent or the owner reviews it before merge. The owner merges, or approves an agent to merge (rule 2).

## 4. Testing and staging

1. Run the local tests (see the README).
2. Use a staging deployment: a Vercel preview for the PR branch, and the Supabase `muslim-lanka-combined-stage` function, never `muslim-lanka-web`.
3. Check by hand the features you touched, in English, Tamil and Sinhala.
4. For Android changes, run `./gradlew test`. Note in the PR whether you tested on a real device.

## 5. Release process

1. Merge to `main`, with owner approval.
2. Build the next release: `release/index.ts`, plus a rollback copy of the previous release.
3. Deploy to stage and smoke-test it.
4. The owner approves production in writing.
5. Deploy. Record the deployment IDs in `CHANGELOG.md` and tag `vNN`.
6. Keep the previous version's rollback source.

## 6. Shared documents

| File | Purpose | Who updates it |
|---|---|---|
| `README.md` | Overview, architecture, how to run | Any agent, when structure changes |
| `AGENTS.md` | These rules | Any agent, with owner approval |
| `CLAUDE.md` | Claude-specific notes | Claude |
| `DEVELOPMENT_LOG.md` | Dated log of work done, newest first | Every agent, every PR |
| `ROADMAP.md` | Planned and pending work, with priorities | Any agent; the owner sets priorities |
| `CHANGELOG.md` | User-visible changes per release | Every agent, under *Unreleased* |

## 7. Domain rules: do not break these

- **Prayer times:** only ACJU-referenced data, or times the user has confirmed. Reminders fire only for dates the user has confirmed (they fail closed). Never infer moon-sighting dates. Default Asr school is Shafi'i, and the user can change it.
- **Qibla:** the alignment glow appears only with a real location and a fresh, good-quality heading.
- **Location:** never send GPS coordinates to any server. One exception (owner decision 2026-12-12, v60): "Add a missing masjid" sends one position, chosen on purpose by a person standing at the masjid, as the masjid's location, with no account and no other location.
- **Mosques:** the dated OSM snapshot with ODbL attribution, plus (v60) Overture Places rows that OSM lacks (CDLA-Permissive-2.0, labelled "position may be approximate") and community-added masjids shown only after the owner approves them. Keep each source's own label. Never call the list complete, official or real-time. See `docs/MOSQUE-SOURCES.md`.
- **Halal (HAC):** the owner decided on 2026-12-06 to mirror the public HAC website (hac.lk) nightly; see `docs/HAC-SYNC.md`. Copy facts only, never logos or HAC's text; link every entry back to HAC; show "certified" only when HAC's page says so; never present absence from the list as "not halal". Calling HAC's `/api/` listing is off unless the owner sets `HAC_DISCOVERY=list`.
- **Boycott check:** every label must come from a named source with its own level, date and link (see `docs/BOYCOTT.md`). Never call a product "safe" or "cleared"; absence means "not on the lists we track". Every ownership link needs its own evidence. Companies and products only, never individuals.
- **Audio:** never bundle copyrighted Adhan recordings. Only a recording the user supplies, played locally.
