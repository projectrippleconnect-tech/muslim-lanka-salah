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

## How the owner reviews (Supabase dashboard)

1. Open the project's **Table Editor** → table **`masjid_facility_pending`** (a view) to see the queue: one line per mosque, facility and answer, with the number of reports.
2. Open table **`masjid_facility_suggestions`**. Filter `status = pending`.
3. Change a row's **status** to `approved` or `rejected` and save.
   - **Approved** publishes it in `masjid_facilities` (shown in the app within a few minutes) and approves the other pending reports with the same answer for the same mosque and facility.
   - An approved **No** answer turns an existing icon off.
   - **Rejected** publishes nothing. A reviewed row can't be set back to pending.
4. To add or correct a facility yourself, add or edit a row in **`masjid_facilities`** (`source` = `owner`, `available` true/false).

The mosque is identified by its OpenStreetMap key, for example `way/123456`, plus the mapped name to make review easier. `https://www.openstreetmap.org/way/123456` opens it on the map.

## Technical summary

- Migration `supabase/migrations/20261207200000_masjid_facilities.sql` (additive only). Tests: `supabase/tests/masjid_facilities.test.sql` (28), run by `scripts/db-test.sh`.
- Server (`server/index.template.ts`): `GET ?api=facilities` reads approved rows with the anon key (cached 2 minutes); `POST ?api=facility-suggest` validates the mosque against the bundled snapshot and calls `masjid_facility_suggest` with the service role. Before the migration is applied, the first returns 503 and the app shows no icons.
- App: `app/src/js/11-masjid-facilities.js`; the row is added in `renderNearby()` in `06-nearby.js`. Facilities are cached on the phone (`ml.facilities.v1`).
- Adding a facility later means changing the check constraints in a new migration, `FACILITY_IDS` in the server and `MASJID_FACILITIES` in the app.
