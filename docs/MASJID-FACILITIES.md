# Masjid facilities (v40)

Each mosque in Nearby can show small icons for four facilities:

| Icon | Facility | Database id |
|---|---|---|
| Hijab | Ladies' prayer area | `ladies_prayer` |
| Car | Vehicle parking | `vehicle_parking` |
| Wheelchair | Wheelchair access | `wheelchair_access` |
| Woman + WC | Ladies' washroom | `ladies_washroom` |

An icon appears **only after the owner approves it**. No icon means "not confirmed yet", never "not available". Tapping an icon shows its name and the approval date, with "Please confirm locally". The icon drawings started from ChatGPT's PR #37; the ladies' washroom icon was changed to a woman figure with WC, so it can't be confused with the ladies' prayer area icon at small sizes.

## How people suggest

Every mosque row has **Suggest facilities** (or a small **＋** once it has icons). The sheet asks Yes / No / Not sure for each facility and sends only the Yes and No answers. Nothing about the person is sent: no account, name or location. The phone keeps a random token (`ml.device.v1`); the server stores only a one-way hash of it, used for limits (40 answers per phone per day, 60 pending per mosque, 3000 per day in all). A phone that answers again for the same mosque replaces its own pending answer.

## How the owner reviews (staff portal, recommended)

Open the staff portal (`/functions/v1/muslim-lanka-staff`) on the phone, sign in and enter the authenticator code. Administrators land on **Masjid facilities**: one line per mosque and facility, with how many phones said Yes and No, what the app shows now, and a map link. Each line has three buttons, each asking for confirmation:

- **Publish Yes**: the icon appears in the app (within a few minutes). The matching reports are approved, the No reports rejected.
- **Publish No**: records that the facility isn't there (no icon; turns an existing icon off). The Yes reports are rejected.
- **Reject**: discards all the pending reports for that line. Nothing changes in the app.

Only an active `administrator` in `staff_members` with an MFA session can see or use it (functions `facility_review_queue` and `facility_review`, migration `20261210184310_masjid_facility_review.sql`). Every decision is written to `private.masjid_facility_review_audit`.

**One-time setup (owner):** create your own user in Supabase → Authentication → Users, copy its user ID, then in the SQL Editor run `insert into public.staff_members(user_id, role, active) values ('YOUR-USER-ID', 'administrator', true);`. Sign in to the staff portal and tap **Enroll an authenticator** once. One administrator is enough for this tab.

## How the owner reviews (Supabase dashboard, still works)

1. Open the project's **Table Editor** → table **`masjid_facility_pending`** (a view) to see the queue: one line per mosque, facility and answer, with the number of reports.
2. Open table **`masjid_facility_suggestions`**. Filter `status = pending`.
3. Change a row's **status** to `approved` or `rejected` and save.
   - **Approved** publishes it in `masjid_facilities` (shown in the app within a few minutes) and approves the other pending reports with the same answer for the same mosque and facility.
   - An approved **No** answer turns an existing icon off.
   - **Rejected** publishes nothing. A reviewed row can't be set back to pending.
4. To add or correct a facility yourself, add or edit a row in **`masjid_facilities`** (`source` = `owner`, `available` true/false).

The mosque is identified by its OpenStreetMap key, for example `way/123456`, plus the mapped name to make review easier. `https://www.openstreetmap.org/way/123456` opens it on the map.

## Technical summary

- Owner review page (11 Dec 2026): staff portal tab, migration `20261210184310_masjid_facility_review.sql`, tests `supabase/tests/masjid_facility_review.test.sql` (27) and `tests/browser/test-browser-facility-review.py` (17).

- Migration `supabase/migrations/20261207153102_masjid_facilities.sql` (additive only). Tests: `supabase/tests/masjid_facilities.test.sql` (28), run by `scripts/db-test.sh`.
- Server (`server/index.template.ts`): `GET ?api=facilities` reads approved rows with the anon key (cached 2 minutes); `POST ?api=facility-suggest` validates the mosque against the bundled snapshot and calls `masjid_facility_suggest` with the service role. Before the migration is applied, the first returns 503 and the app shows no icons.
- App: `app/src/js/11-masjid-facilities.js`; the row is added in `renderNearby()` in `06-nearby.js`. Facilities are cached on the phone (`ml.facilities.v1`).
- Adding a facility later means changing the check constraints in a new migration, `FACILITY_IDS` in the server and `MASJID_FACILITIES` in the app.
