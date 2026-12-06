# Masjid directory: classification and facilities (v36)

The directory uses the existing dated OpenStreetMap snapshot, not an official register. A Jumu’ah Masjid or Taqiyah badge appears only when the mapped name explicitly indicates it or a reviewed record establishes that category. Tap the badge for the provenance. A mapped-name badge does not guarantee Jumu’ah or other services are currently held. Unclassified names remain unclassified.

There are exactly four custom facility icons: ladies’ prayer area (hijab silhouette), vehicle parking (car), wheelchair access (wheelchair), ladies’ washroom (hijab + WC). Icons appear only for an explicitly confirmed available facility. Tap an icon to see its label, review date and source. The small Facility icons link opens the legend; missing icons mean unknown, not unavailable.

## Reviewed metadata

The current 535-record snapshot does not include facility availability. The file `v36/masjid-facilities.json` is deliberately empty rather than filling in guesses. Future maintainers can add reviewed public information by the mosque's exact OSM source URL. For example, the following is **a schema illustration, not a real mosque or confirmation**:

```json
{
  "schema": 1,
  "records": {
    "https://www.openstreetmap.org/way/123": {
      "category": {"value": "jumuah", "checked_on": "2026-12-06", "source": "Reviewed public source or mosque confirmation"},
      "facilities": {
        "ladies_prayer": {"available": true, "checked_on": "2026-12-06", "source": "Reviewed public source or mosque confirmation"}
      }
    }
  }
}
```

Valid facility IDs: `ladies_prayer`, `vehicle_parking`, `wheelchair_access`, `ladies_washroom`. Each must have its own reviewed evidence. Confirm women-specific facilities separately from generic prayer or washroom availability. Do not infer wheelchair accessibility from a parking space, entrance photograph, or mosque size. A false, absent, invalid or ambiguous value is not displayed. Never put private personal information in this public file. Changes need normal PR review, then rebuild with `python build-v36.py`.

No database changes, GPS transmission, account requirements, or modifications to personal Fajr storage. Rollback: `release/index-v35.ts`.
