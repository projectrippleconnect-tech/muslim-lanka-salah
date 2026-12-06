# Mosque photos (v27): free sources, no card needed

The Nearby list shows a real photo beside a mosque when one is available. Otherwise it shows the map thumbnail. The app checks these sources in order and uses the first photo it finds:

| # | Source | Needs | Credit shown |
|---|--------|-------|--------------|
| 1 | **Your own photos** (Supabase Storage) | One-time bucket setup (below) | none |
| 2 | Google Places | Optional `GOOGLE_PLACES_KEY` secret (needs Google billing; not used for now) | photographer · Google Maps |
| 3 | **Wikimedia Commons** | Nothing. Uses the mosque's OpenStreetMap tags | author (licence) · Wikimedia Commons |
| 4 | **Mapillary** street-level photos | Free `MAPILLARY_TOKEN` secret (below) | contributor (CC BY-SA) · Mapillary |

Results are cached for an hour, so a new photo can take up to an hour to appear.

## 1. Your own photos (best quality)

**One-time setup:** in Supabase, go to **Storage → New bucket**.

- Name: `mosque-photos`
- **Public bucket:** on
- Optionally, under *Additional configuration*, limit uploads to `image/jpeg` and 2 MB.

**Adding a photo:**

1. Find the mosque in [`mosque-photo-names.csv`](mosque-photo-names.csv). It lists every mosque in the app with its exact **file name**, for example `way-450927535.jpg`.
2. Prepare a **JPEG**, ideally square and around 400 × 400 px, under 300 KB.
3. Rename it to exactly that file name and upload it into the `mosque-photos` bucket.

Only upload photos you took yourself or have permission to use. To replace a photo, upload a new file with the same name. To remove one, delete the file.

## 2. Wikimedia Commons (automatic)

Nothing to set up. A mosque gets a Commons photo when its OpenStreetMap entry has a `wikimedia_commons`, `image` or `wikidata` tag. To add more photos for everyone, upload a photo to commons.wikimedia.org and add the `wikimedia_commons=File:…` tag to the mosque on openstreetmap.org.

## 3. Mapillary (free account, no card)

1. Sign up at **mapillary.com** with an email address.
2. Go to **mapillary.com/dashboard/developers → Register application**. Use any name (for example "Muslim Lanka") and any website, and tick **Read**.
3. Copy the **Client Token**. It starts with `MLY|`.
4. In **Supabase → Edge Functions → Secrets**, add `MAPILLARY_TOKEN` with that token as the value. Don't paste it in chat.

The app then uses the nearest street-level photo taken within about 90 m of the mosque.

## Turning photos off

In the Supabase table editor, add a row to **app_settings** with key `photos` and value `{"enabled": false}`. To turn them back on, delete that row or set the value to `true`.

## Safety

- Only mosques in the app's own directory can be looked up, so the endpoint can't be used as an open proxy.
- Each source may only return images from its own host, and the browser's content security policy blocks every other host.
- Tokens and keys stay on the server.
