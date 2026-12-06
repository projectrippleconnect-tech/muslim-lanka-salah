# Supabase sources (project `tkcgbjttebqqgwdmzzhm`, "Muslim Lanka")

Exported from production on **2026-12-06** with read-only access (audit finding H4). Nothing in production was changed.

## What's here

| Path | Contents | How it was checked |
|---|---|---|
| `migrations/` | All 8 entries in `supabase_migrations.schema_migrations`, plus `20261206020848_app_settings_admin_controls.sql` (v23, **applied** 2026-12-06; tested on Postgres 16 by `scripts/db-test.sh`) | Each file's md5 equals the server's `md5(statements)`. `CHECKSUMS.md5` holds the values. |
| `schema/snapshot-2026-12-06.sql` | Reference snapshot of the `public` and `private` schemas: 11 tables, 18 indexes, 1 view, RLS, 19 policies, 12 functions, 7 triggers, `anon`/`authenticated` grants | Each section's md5 equals the server-side value (shown in the file) |
| `functions/muslim-lanka-staff/index.ts` | Staff evidence-review portal. Deployed **v5** (2026-12-06): includes the App settings tab and the L1 nonce fix | Copied from the deployed source. The served HTML was compared with the live page via the Vercel bridge. Syntax and behaviour checked by `tests/unit/test-supabase-v21.mjs`. |
| `functions/muslim-lanka-sources/index.ts` | Legacy public source library, deployed **v2** | Copied from the deployed source. Syntax and behaviour checked by `tests/unit/test-supabase-v21.mjs`. |

Not exported here:

- `muslim-lanka-web` (production, function **v22** = app v23): its source is `release/index.ts`.
- `muslim-lanka-combined-stage` (**v16**): app v23, the same `release/index.ts`.

Both are about 600 KB and weren't downloaded again.

**Applied 2026-12-06 (owner approved):** `migrations/20261206071551_hac_directory.sql` (v29 HAC directory mirror; server md5 identical to the file; tested by `scripts/db-test.sh`). See `docs/HAC-SYNC.md`.

## Important limits

1. **The migrations can't rebuild the database by themselves.** The base catalog schema (`catalog_*`, `staff_members`, `submission_*`, `directory_entries`, `private.intake_keys`, `catalog_save`, triggers and so on) was created outside the migration history. The migrations assume it already exists. Use the schema snapshot as the reference.
2. **The snapshot is a reference, not a script to run.** It is grouped by object type, not by dependency order, and it leaves out extensions, sequences and grants to `PUBLIC`. For a replayable baseline, the owner can run `supabase db dump --schema public,private` with database credentials and commit the result as a new baseline migration.
3. **The two functions were copied by hand from the deployed source.** Before redeploying either one, compare it with `supabase functions download <name>` (owner credentials). Audit bug L1 is fixed in the deployed v5.

## Rules

- Change the database **only** through new migration files in a PR, applied after owner approval (`AGENTS.md`, rule 5).
- When a function or the schema changes in production, update the files here in the same PR.
- `node tests/unit/test-supabase-v21.mjs` runs in CI and fails if a migration file stops matching production or a function stops loading.
