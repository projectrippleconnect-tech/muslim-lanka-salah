# Mosque sources (v60)

Nearby lists mosques from three sources. Each row keeps its own label, and the list is never called complete or official.

| Source | Where it comes from | Label in the app | How it is updated |
|---|---|---|---|
| OpenStreetMap | `data/mosques/mosque-snapshot-v20.json` (Geofabrik extract, ODbL) | `OSM ↗` link | `pipelines/mosques/extract-mosques-v20.py` |
| Overture Places | `data/mosques/overture-mosques.json` (CDLA-Permissive-2.0) | "From public place listings · position may be approximate" | `.github/workflows/mosques-overture.yml` |
| Community | `public.masjid_community`, approved by the owner | "✓ Added at the masjid, checked by Muslim Lanka" | Staff portal → **New masjids** |

## Overture

Overture Places is open data that the Overture Maps Foundation builds partly from public business listings. It often has mosques that OSM does not. Its positions come from those listings, so some can be off by tens of metres. That is why rows are labelled as approximate.

To refresh, push a change to `pipelines/mosques/fetch_overture.py` or `overture_merge.py` on a `claude/` or `codex/` branch, or run the workflow by hand. It picks the newest release, keeps only mosques that OSM lacks (rules and tests in `tests/unit/test_overture_merge.py`), rebuilds the release and commits to the same branch. Check the commit's row count before merging.

## Community additions

1. Someone at an unlisted masjid opens Nearby and taps **+ Add a missing masjid**. They type the name, and their phone's position (accurate to 50 m or better) is sent as the masjid's location.
2. It waits in `masjid_additions`. Nothing is public yet.
3. In the staff portal (administrator with 2FA), open **New masjids**. Each entry has Google Maps and OSM links. Check satellite view, and the name if you can. Correct the name if needed, then **Approve** or **Reject**. Approving also closes other reports within 60 m.
4. Approved masjids appear for everyone within about 2 minutes.

To remove or move an approved masjid, edit or delete its row in `masjid_community` (Supabase Table Editor).

Privacy: only the name, that one position, its accuracy and a one-way hash of a random code on the phone are stored. There is no account, phone number or location history. This is the only place the app sends a position (AGENTS.md, Location rule).

## Not done yet

- Facility suggestions and photos for Overture and community masjids. Both are keyed by OSM id today.
- The Department of Muslim Religious and Cultural Affairs register (muslimaffairs.gov.lk). It lists registered mosques by district without coordinates, so it could help to check names, but it cannot place pins by itself.
