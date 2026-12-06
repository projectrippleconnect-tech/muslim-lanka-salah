# Production hardening test: v23 candidate

**Date:** 6 December 2026 · **By:** Claude · **Code:** `main` at `3a65a5e` (v23 candidate) · **Live production:** v21

## Verdict

**v23 is ready for staging.** Every automated layer passes, both locally and in GitHub Actions. The live v21 site responds correctly and safely to every probe. Production deployment waits on the owner-approved steps in [`RELEASE-v23.md`](RELEASE-v23.md). Real-phone and real-network checks are still needed (see "Not verified").

## Test layers (all automated and in CI)

| Layer | What it proves | Result |
|---|---|---|
| `test-v23.mjs` | New logic (settings sanitizers, announcement expiry and language fallback, Hijri offset precedence, 24-hour clock, translations) **plus a hardening battery against the real Edge Function**: hostile and oversized inputs, wrong methods and content types, bad barcodes, control characters, fail-closed status, per-request nonce bound to CSP, cache and framing headers | 18/18 ✅ |
| `test-browser-v23.py` | Headless Chrome at phone size (390×844): admin settings apply, App settings works and persists, Tamil and Sinhala render, offline worker registers, **zero JavaScript errors** | 17/17 ✅ |
| `scripts/db-test.sh` | Postgres 16: anonymous users read only; reviewers, admins without MFA and anonymous users can't write; every invalid value is rejected; stale versions refused; changes audited; audit is private | 20/20 ✅ |
| `scripts/regression-v23.sh` | All v22 unit suites re-run against v23 code | 30/30 ✅ |
| v21 and v22 suites, bridge, Supabase export checks | Existing behaviour and exported sources | all ✅ |
| Android unit tests (v21, v22 + `DeliveryPolicyTest`) | Native logic compiles and passes | ✅ |

## Live production probes (v21, read-only)

| Check | Result |
|---|---|
| `/?api=status` | 200, `operational: true` |
| Unknown path / bad format / wrong method | 404 / 400 / 405, with clear JSON errors |
| Security headers | HSTS (2 years, preload), `nosniff`, `default-src 'none'` CSP on data responses, nonce CSP on HTML |
| Vercel runtime errors (7 days) | none |
| Supabase security advisors | INFO only; RLS on every table; `SECURITY DEFINER` functions pinned and not callable by `anon` |
| Anonymous database access | search, nearby, coverage and directory view work (checked in a rolled-back read-only transaction) |

## Performance

| Measure | Result |
|---|---|
| Server render of the app page | **1.8 ms** median; 415 KB of HTML |
| Concurrency (one instance, 50 parallel users, 2,000 mixed requests) | **0 errors**, ~1,500 requests/s, p50 23 ms, p95 68 ms, 79 MB heap |
| Browser (local, no network) | DOM ready 70–200 ms, load 140–220 ms |

These numbers exclude network time. In production a Sri Lankan user's request goes Colombo → Vercel `iad1` (US) → Supabase Seoul, so real load times are dominated by that route and the 415 KB page (audit **M5**, still open).

## Bugs found by this testing (all fixed in v23)

1. The build spliced the app HTML at the wrong offset after an earlier patch above it, which would have shipped a corrupted `index.ts`.
2. Elements marked `hidden` (the Discover button, the Halal shortcut) stayed visible because `display:flex` CSS overrode them.
3. Prayer rows ignored the 24-hour setting (they used a different formatter).
4. Staff portal nonce contained the word `undefined` (audit L1).
5. Found, not fixed: ChatGPT's `test-browser-v22.py` fails on v22 itself (`live is not defined`) and had never been run. Superseded by `test-browser-v23.py`.

## Not verified (needs people, devices or approval)

- **Real phones:** GPS, compass and Qibla glow, exact alarms after reboot, recorded Adhan audio, battery-saver behaviour (audit H2).
- **Real network from Sri Lanka:** page load times on mobile data (M5).
- **v23 deployed behaviour:** nothing is deployed yet; stage first per the runbook.
- **Tamil and Sinhala wording** of the new strings: needs a native speaker.
- **Not built yet:** Web Push reminders (H1), rate limiting (M8), yearly ACJU pipeline (H6).
