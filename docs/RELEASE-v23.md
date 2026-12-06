# Releasing v23: runbook

v23 is built on v22. Production is still **v21**. Nothing below has been run against production. Each step needs the owner's go-ahead, and they must happen in this order.

## What ships

| Piece | Source | Deploy target |
|---|---|---|
| Web app + API (`?api=settings`) | `release/index.ts` (built by `python3 build-v23.py`) | Supabase Edge Function `muslim-lanka-combined-stage` first, then `muslim-lanka-web` |
| Staff portal (App settings tab, L1 fix) | `supabase/functions/muslim-lanka-staff/index.ts` | Edge Function `muslim-lanka-staff` |
| Settings table + audited save function | `supabase/migrations/20261206020848_app_settings_admin_controls.sql` | Production database |
| Android | `native-v22/` (M1 delivery policy) | Debug candidate only; no store release |

Rollback sources: `release/index-v22.ts` (v22) and `release/v21-rollback.ts` (v21, currently live).

## Steps

1. **Stage the web app.** Deploy `release/index.ts` to `muslim-lanka-combined-stage`. Open the stage preview, then check `/?api=settings` returns `"source":"defaults"` and that the app still works. This is safe before the migration, because the app falls back to the built-in defaults.
2. **Apply the migration** (database change). It is additive (one new public read-only table, one private audit table, one function). Afterwards `/?api=settings` on stage returns `"source":"database"`.
3. **Deploy the staff portal.** An administrator signs in with MFA, opens **App settings**, and changes a value (for example turns the announcement on). Check that stage shows it within about a minute (the settings response is cached for 60 s).
4. **Owner approves production.** Deploy `release/index.ts` to `muslim-lanka-web`. The Vercel bridge needs no change.
5. **Verify production.** `/?api=status` returns 200, `/?api=settings` returns 200, the app loads, and Discover, Qibla, mosques and offline mode all work. Record the deployment IDs in `CHANGELOG.md` and tag `v23`.

**Rollback:** redeploy `release/index-v22.ts` (or `release/v21-rollback.ts`). The migration can stay: older versions ignore the table.

## Before announcing
- A native speaker should review the new Tamil and Sinhala strings in `build-v23.py` (section 6).
- Staff admin features need at least one administrator in `staff_members` (see the setup guide in the staff portal).
