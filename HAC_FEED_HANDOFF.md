# HAC data: status

> **Update 2026-12-06 (owner decision):** the source is the public HAC website itself, mirrored nightly. See [`docs/HAC-SYNC.md`](docs/HAC-SYNC.md). The authorization request below was never sent; it stays here in case the owner later wants an official feed (it would replace the mirror and lift the robots.txt question).
>
> HAC's addresses moved: use `https://www.hac.lk/en/...` (the old `vn1.hac.lk` "suspended" pages are now "cancelled-brands" and "cancelled-companies").

# HAC live feed – authorization and integration handoff
Assumption: user said HSE; we have interpreted that as the Halal Assessment Council (HAC) of Sri Lanka, because Muslim Lanka Discover already uses HAC's official certification directory. If HSE is a different provider, clarify its exact organization and feed.

The current public directory is https://www.vn1.hac.lk/en/company and the public suspension directory is https://www.vn1.hac.lk/en/suspended-companies. No authorized machine-readable data feed credentials or partner documentation were found. Public lookup links remain operational in the app. The source registry must remain not_connected until permission and a successful authorized data exchange are established. No private service probing, unauthorized scraping, or fabricated halal assertions.

## Proposed permission request (not sent)
To: info@hac.lk
Subject: Muslim Lanka – Request for authorized halal certification data integration

Dear HAC team,

We are developing Muslim Lanka, a Sri Lanka-focused Muslim community application. We would like to discuss an official integration with HAC's certification directory, enabling users to check current product, brand and outlet certification status and see a direct reference to the authoritative record.

Could you advise whether HAC offers an authorized API, webhook or periodic data export for approved partners? We would appreciate information on access approval, data redistribution terms, technical documentation, usage limits, update frequency and the process for handling expired, suspended or withdrawn certificates.

Our intended design includes exact product/outlet identity matching, certificate scope and dates, source attribution, last verification timestamps, and manual review prior to public certification claims. We will not label products or outlets certified without suitable evidence.

Thank you for your guidance.

Muslim Lanka team

## Partner integration acceptance
- Confirm legal permitted data use, authoritative endpoint/schema, authentication, status semantics and source attribution.
- Store credentials only server-side in environment secrets, never in client HTML or source archive.
- Agree on exact stable record IDs, certificate IDs, covered brands/products/outlets, manufacturing facility or address, dates, current status, evidence reference and update timestamp.
- Implement watermarked read-only ingestion into a private review queue; preserve source data, reject duplicate or malformed IDs and stale/replayed snapshots. Review identity/scope, expiry, suspensions and withdrawals before publication.
- No source inferred by brand name or manufacturer alone; never treat directory absence as non-halal. Fail closed to unknown if evidence expires or source not available.
- Verify sample against HAC directory and suspension records; test idempotent updates, expired/revoked evidence, staff review and RLS. Only then mark source connected.
