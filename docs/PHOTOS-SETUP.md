# Turning on real mosque photos (Google Places), about 10 minutes

Until this is done, the app shows map thumbnails. Nothing breaks without it.

1. Go to **console.cloud.google.com**, create a project ("Muslim Lanka") and attach a **billing account**.
2. Open **APIs & Services → Library** and enable **Places API (New)**.
3. Open **APIs & Services → Credentials → Create credentials → API key**. Edit the key: under **API restrictions**, choose **Restrict key** and tick only **Places API (New)**. Leave application restrictions as **None**, because the key is used only by the Supabase server.
4. **Protect against surprise bills.** Under **APIs & Services → Places API (New) → Quotas**, set per-day limits, for example:
   - Text Search: **200** per day (each mosque is searched only once, then remembered)
   - Place Details: **3,000** per day
   - Place Photo: **3,000** per day

   Also add a **budget alert** under **Billing → Budgets & alerts**.
5. In **Supabase → Edge Functions → Secrets**, add:
   - Name: `GOOGLE_PLACES_KEY`
   - Value: the key

   **Never paste it in chat or commit it.** Unlike the map key, this one must stay secret.
6. Within about a minute, mosques that have photos on Google show them in the Nearby list, with the photographer credit and a "Google Maps" label, as Google requires.

**How it works:** the server matches each mosque to its Google place once (within 250 m of the OpenStreetMap point) and stores only the Google place ID. The photo is fetched fresh from Google each time (browsers cache it for an hour); Google photos are never stored. Only mosques in the app's own directory can be looked up.

**To turn photos off,** delete the secret.
