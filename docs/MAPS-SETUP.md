# Turning on the mosque map (MapTiler), about 5 minutes

The app shows mosque icons and no map until this is done. Nothing breaks without it.

1. Go to **cloud.maptiler.com** and create a free account (the free tier covers about 100,000 map loads a month).
2. Open **API keys** → **Create key**, and name it `Muslim Lanka`.
3. Under **Allowed HTTP origins**, add:
   - `muslim-lanka-live.vercel.app`
   - `localhost` (used by the phone app)
4. Copy the key. **Don't paste it in chat or commit it.**
5. In **Supabase** → project *Muslim Lanka* → **Edge Functions** → **Secrets**, add:
   - Name: `MAPTILER_KEY`
   - Value: the key
6. Within about a minute, the Nearby tab shows map thumbnails and a **Show map** button.

To turn the map off again, delete the secret. Attribution ("© MapTiler © OpenStreetMap contributors") is shown on the map, as both providers require.
