# Boycott check (v56)

The Discover tab shows a boycott card for a scanned barcode or a typed brand, next to the HAC halal card.

## Rules

- **No verdict of our own.** Every label comes from a named source row (`bc_sources`), using that source's own level
  (`bds_consumer`, `bds_organic`, `bds_pressure`, `bds_campaign`; `un_database` and `research` are research listings, never
  boycott calls) and a short quote of its own words (20 words at most), with its date and a link.
- **Connections need evidence.** Each ownership, licence or "made by" link in `bc_links` has its own https evidence URL.
  A brand inherits a listing only through `owned_by`, `subsidiary_of`, `licensed_from` or `franchise_of`, never `made_by`,
  and the card says "via owner X" and "X itself is not on these lists".
- **Not found is not "safe".** The card says "Not on the boycott lists we track" and names the sources checked.
- **Unknown barcodes (v61)** show "Product not identified" on both tiles, never "not on the lists"; the reader types the brand on the pack and both checks run on it. The brand is kept on the phone for that barcode and sent to us only if the reader taps "Add this barcode for everyone" (to `bc_reports`, for review).
- **729 barcodes** are explained as "registered with GS1 Israel", not "made in Israel": the label decides the origin.
- **Companies and products only**, never people or shops owned by individuals.

## Updating the data

1. Edit `data/boycott/seed.json` (verify every new URL; quote at most a short sentence; set `checked_on`).
2. `python3 tools/boycott/seed_sql.py > supabase/migrations/<timestamp>_boycott_seed_update.sql`
   (the generator refuses unknown levels, missing evidence or long quotes; rows are upserts).
3. `node tests/unit/test-boycott-data.mjs` checks loops, alias clashes and that local brands are not caught by short aliases.
4. Apply the migration with the owner's approval. The app reads it through `?api=boycott` (cached 15 minutes).

To take a listing down, set its `status` to `withdrawn`; it leaves the public snapshot at once.

## Reports, alternatives and link checks (v57)

- **Reports** go to `public.bc_reports` (private). Staff read open ones with
  `select * from public.bc_reports where not handled order by created_at desc;` and mark them `handled = true`.
  A report never changes a listing by itself: check the named source, then edit `data/boycott/seed.json` and regenerate.
- **Alternatives** point to HAC's own categories (`BC_ALT` in `app/src/js/15-boycott.js`). They are not a claim about the brand.
- **Link checks** run monthly (`cron.job` name `bc-linkcheck`). Broken links:
  `select * from public.bc_link_checks where not ok;`
- **Status-change notices** are kept on the device only (`localStorage ml.bc.seen.v1`). Nothing about what a person checked is sent anywhere.
