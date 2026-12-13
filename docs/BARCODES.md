# Identifying a scanned product (v62)

A scan finds out what the product is before checking it against HAC (halal) and the BDS lists (boycott).

## Order

1. **Our catalog, then Open Food Facts** (`?api=lookup`, as before). An Open Food Facts hit is also saved to `barcode_products`
   with its brand owner, so it can name the company of other barcodes later.
2. **Our barcode table** (`?api=identify`, barcode only). `barcode_products` holds Open Food Facts hits, label reads and the
   owner's corrections. Shown with where it came from: "Read from the pack by AI in an earlier scan", "Checked by Muslim Lanka".
3. **Company from the barcode prefix.** The first 7 to 10 digits of a barcode are the GS1 company prefix. If a barcode we know
   shares 9 or more digits, it is the same company; 7 or 8 shared digits count only when 3 or more known barcodes agree and
   none disagrees. Shown as "Likely made by X … Check the label", never as certain.
4. **The label.** When the camera scanned the barcode, that frame is sent by itself; otherwise "📷 Read the label" asks for a
   photo. The server sends it to an AI model (Vercel AI Gateway, `google/gemini-2.5-flash-lite`) that reads only what is
   printed: barcode digits, product name, brand, maker. **The photo is never stored.** The answer is kept for everyone only if
   the model read the same barcode digits on the pack; otherwise it is shown to that person only.
5. **Named by people who scan it** (v62b, no account or key needed). A barcode we still don't know asks for the brand on the pack. That answer is a vote (`barcode_votes`, one per device, 20 a day). The next person who scans it sees "Someone who scanned this said it is X. Is that what the pack says?" with Yes / No. When two different phones name the same brand, it is saved for everyone as source `reader` ("Named by people who scanned it. Check the pack."). Readers never replace Open Food Facts or the owner's rows.
6. The photo button and the automatic frame reading show only when the server has an AI key (`GEMINI_API_KEY` or `AI_GATEWAY_API_KEY`).

## Checks on an identified product

- Halal: a HAC brand match on the brand or product name shows HAC's status. If only the company matches HAC's records, the tile
  says "Check the brand" and lists that company's HAC-certified brands as a hint. Absence is never "not halal".
- Boycott: the brand is matched as before; the company name is matched like a product name (long aliases only), so a bottler
  such as "Coca-Cola Beverages Sri Lanka" is found.

## Limits and cost

- 30 label reads per device per day, 1000 in all (`barcode_ai_quota`). A read costs about $0.0002, so the cap is about $6 a
  month at most. Set a matching budget on the AI Gateway key.
- Requests go through the Vercel bridge, which allows 64 KB: photos are cut to at most 1280 px and under 60 KB.

## Owner tasks

- Correct a barcode: Supabase Table Editor → `barcode_products` → edit the row and set `source` to `staff` (never overwritten).
- Which AI: if the secret `GEMINI_API_KEY` (Google AI Studio, free tier, no card) is set it is used first. Otherwise the Vercel AI Gateway, which needs a card on the Vercel team (it answered `customer_verification_required` without one).
- How the AI Gateway call is paid: the Vercel bridge passes the project's own short-lived OIDC token for this one route, so no key is stored. A key in the secret `AI_GATEWAY_API_KEY` takes its place if set. Spend shows in Vercel → AI Gateway → Usage; set a team budget there.
- Switch label reading off: remove the `x-ml-ai-token` line from `bridge-v20/api/bridge.js` (and any `AI_GATEWAY_API_KEY`). Steps 1–3 and 5 keep working.
- Better data: GS1 Lanka (Ceylon Chamber of Commerce) runs the official registry for 479 barcodes; access to it would make
  step 3 exact.
