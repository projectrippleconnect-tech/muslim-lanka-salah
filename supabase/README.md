# Supabase sources (project `tkcgbjttebqqgwdmzzhm`, "Muslim Lanka")

Exported from production on **2026-12-06** with read-only access (audit finding H4). Nothing in production was changed.

## What's here

| Path | Contents | How it was checked |
|---|---|---|
| `migrations/` | All 8 entries in `supabase_migrations.schema_migrations`, plus `20261206090000_app_settings_admin_controls.sql` (**v23, not applied yet**; tested on Postgres 16 by `scripts/db-test.sh`) | Each file's md5 equals the server's `md5(statements)`. `CHECKSUMS.md5` holds the values. |
| `schema/snapshot-2026-12-06.sql` | Reference snapshot of the `public` and `private` schemas: 11 tables, 18 indexes, 1 view, RLS, 19 policies, 12 functions, 7 triggers, `anon`/`authenticated` grants | Each section's md5 equals the server-side value (shown in the file) |
| `functions/muslim-lanka-staff/index.ts` | Staff evidence-review portal. **Repo is ahead of production:** deployed v4, plus the v23 App settings tab and the L1 nonce fix (not deployed yet) | Copied from the deployed source. The served HTML was compared with the live page via the Vercel bridge. Syntax and behaviour checked by `test-supabase-v21.mjs`. |
| `functions/muslim-lanka-sources/index.ts` | Legacy public source library, deployed **v2** | Copied from the deployed source. Syntax and behaviour checked by `test-supabase-v21.mjs`. |

Not exported here:

- `muslim-lanka-web` (production, **v21**): its source is `release/index.ts`, the v21 baseline.
- `muslim-lanka-combined-stage` (**v15**): ChatGPT's v22 candidate. Its source is `release/index-v22.ts` in PR #2.

Both are about 600 KB and weren't downloaded again.

## Important limits

1. **The migrations can't rebuild the database by themselves.** The base catalog schema (`catalog_*`, `staff_members`, `submission_*`, `directory_entries`, `private.intake_keys`, `catalog_save`, triggers and so on) was created outside the migration history. The migrations assume it already exists. Use the schema snapshot as the reference.
2. **The snapshot is a reference, not a script to run.** It is grouped by object type, not by dependency order, and it leaves out extensions, sequences and grants to `PUBLIC`. For a replayable baseline, the owner can run `supabase db dump --schema public,private` with database credentials and commit the result as a new baseline migration.
3. **The two functions were copied by hand from the deployed source.** Before redeploying either one, compare it with `supabase functions download <name>` (owner credentials). The deployed staff function still has audit bug L1. The repo copy is fixed and ships with v23.

## Rules

- Change the database **only** through new migration files in a PR, applied after owner approval (`AGENTS.md`, rule 5).
- When a function or the schema changes in production, update the files here in the same PR.
- `node test-supabase-v21.mjs` runs in CI and fails if a migration file stops matching production or a function stops loading.
