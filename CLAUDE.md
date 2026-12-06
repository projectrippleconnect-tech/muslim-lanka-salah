# CLAUDE.md

Read and follow **[AGENTS.md](AGENTS.md)**. It holds the shared rules for every agent on this repo. This file only adds notes specific to Claude Code.

## Claude specifics

- Branch prefix: `claude/`. Start PR titles with `[claude]`.
- Connected services: GitHub (projectrippleconnect-tech), Vercel (team projectrippleconnect-1242, project `muslim-lanka-live`), Supabase (org cosmosventures, project `tkcgbjttebqqgwdmzzhm`).
- **The Supabase connector has full rights, but treat it as read-only.** Use only list, get, logs, advisors and `SELECT`. Never call `apply_migration`, `deploy_edge_function`, write SQL, or create, pause or delete a project or branch without the owner's written approval in the current conversation. With that approval Claude does it itself.
- **Deploying functions:** large files go through GitHub, never retyped: push the commit to `claude/stage-deploy` (stage app) or `claude/deploy-hac-sync` (HAC sync function). Both use the owner's scoped `SUPABASE_ACCESS_TOKEN` secret (Edge Functions read/write and Project settings read, Muslim Lanka only).
- **Merging:** only when the owner approves that merge in the current conversation (AGENTS.md rule 2).
- **Vercel:** read-only, apart from preview deployments of PR branches. Never promote to production, roll back or change environment variables without approval.
- Don't create duplicate Supabase or Vercel projects.

## Working notes

- Since v36 the release is **built from source**. Edit `app/src/` (page, `styles.css`, `js/` parts), `server/index.template.ts` or `data/`, then run `npm run build`. `release/index.ts` and `app/snapshots/` are generated: never edit them or the JSON string inside `release/index.ts` by hand. CI fails if they don't match the sources (`npm run build:check`).
- A new version starts with `python3 tools/build/build.py --release NN`. It keeps the current release as `release/index-v(NN-1).ts` for rollback. Don't write new `build-vNN.py` patch scripts; the old ones in `tools/build/` are history.
