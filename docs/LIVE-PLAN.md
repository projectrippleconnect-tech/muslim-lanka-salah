# Muslim Lanka LIVE: plan (draft for owner approval)

Status: **Phase 1 built, not deployed** (see [`LIVE.md`](LIVE.md)). Written 11 Dec 2026 by Claude from the owner's master prompt ("Muslim Lanka LIVE — Everything That Matters"). Owner decisions (11 Dec): a fifth LIVE tab plus the Today preview; all categories at the start, including other useful information; international Muslim news left out for now; build Phase 1 on a branch, stage first. Still open: permission emails (ACJU, MRCA, Sailan Muslim), AI key (Phase 2), own domain.

## 1. What we already have (checked, not assumed)

| Piece | What exists today | Reuse for LIVE |
|---|---|---|
| Public app | One Edge Function `muslim-lanka-web` (v43), served through the Vercel proxy `bridge-v20` | LIVE tab, home preview, item sheet live in the same page (`app/src/`) |
| Scheduled collection | `pg_cron` + `pg_net` call sync functions (`muslim-lanka-hac-sync` nightly, `muslim-lanka-qa-sync` weekly) | Same pattern for one `muslim-lanka-live-sync` function |
| Admin | Staff portal `muslim-lanka-staff`: Supabase Auth + authenticator (aal2), administrator role, audited RPCs, facility review tab | Add a **LIVE** tab: review queue, edit, publish, pin, withdraw, source health |
| Banner | `app_settings.announcement` (EN/TA/SI text, level, expiry) | Keep for emergencies until LIVE alerts are proven |
| HAC changes | Nightly mirror already lists "Recent HAC changes" | Feed into LIVE as *Halal updates* (copied facts + link to hac.lk) |
| Notifications | Only local prayer reminders (`@capacitor/local-notifications`, Android alarms). **No push of any kind** (ROADMAP H1 not started) | Push must be built new (Phase 3) |
| App links | None (no store accounts, no `assetlinks.json`) | Needs Play account first |
| AI | None; no AI key in any secret | Phase 2 needs one key |
| Database | Free plan, 30 MB used of 500 MB, PostGIS, RLS on, 2 cron jobs | Room for years of LIVE items |

## 2. Sources: what actually works (checked 11 Dec 2026)

Most listed sources have **no machine-readable feed**. Expect a modest flow (roughly 5–20 items a week at first), not a busy news site. That keeps the review load small, which suits one administrator.

| Source | Feed / API | Notes | Start |
|---|---|---|---|
| ACJU (acju.lk) | **WordPress REST API works** (`/wp-json/wp/v2/posts`), with separate English, Sinhala and Tamil *media release* categories; `/feed/` RSS also works | Best source. ACJU writes its own Tamil and Sinhala versions, so **no AI translation of religious text is needed**. Footer: "All rights reserved" → headline, our short summary and link until ACJU agrees to more | Phase 1 |
| HAC (our mirror) | Already in our database | Factual added/cancelled changes with link; never "not halal" | Phase 1 |
| Muslim Religious & Cultural Affairs (muslimaffairs.gov.lk) | No RSS; "Latest News" and circulars on the site, most news on **Facebook** | Website: HTML check. Facebook needs the department's cooperation (no scraping) | Phase 1 (website) |
| Disaster Management Centre (dmc.gov.lk) | Has an "Emergency Warnings" RSS, but it is **empty**; warnings are HTML report pages | HTML check of warning pages; review before publishing until proven | Phase 1 |
| Dept. of Meteorology (meteo.gov.lk) | No feed found; advisories are colour-coded PDFs (Red/Amber/White) | PDF check; keep colour, time and source exactly | Phase 1 |
| SLBFE (slbfe.lk) | No feed; announcements and job pages | HTML check, review required (jobs) | Phase 1 |
| Mahapola / UGC (ugc.ac.lk) | No feed found; ugc.ac.lk did not load in our test | Try again; HTML check | Phase 2 |
| news.lk | Redirected in our test, no feed found | Re-check | Phase 2 |
| Government Gazette (documents.gov.lk) | Listing did not load in our test | Re-check; daily | Phase 2 |
| Sailan Muslim | RSS works **with full text**, but only 6 items (latest 6 Nov 2026). "All rights reserved" | Needs permission; low volume | After permission |
| Ceylon Muslim | RSS works, full text, but **latest item June 2026** | Looks inactive | Not now |
| SLMMF (slmmf.lk) | Feed request failed | Re-check | Phase 2 |
| VTA, NAITA, CMSF, SLIC, embassies | Not checked yet | | Phase 2 |
| Janazah, masjid notices | No source; must come from masjids | Phase 5 (verified submissions), always human approval | Later |

**Permissions to request** (I can draft the emails): ACJU (summaries and the three-language releases), Sailan Muslim, MRCA (Facebook posts). Government pages are public notices, but each item still links to and credits the original; we never copy whole articles or images without permission.

**Firecrawl is not needed for Phase 1**: plain HTTPS with `If-Modified-Since`/ETag and content hashes covers the HTML pages above. Keep it as an option for a few JavaScript-only pages later.

## 3. Design in one picture

```
pg_cron (every 15 min) ─► muslim-lanka-live-sync ─► fetch due sources (conditional GET, hash)
                                                   ├─ new/changed → live_items (status: review)
                                                   └─ errors → live_sources.health, backoff
Staff portal ─ LIVE tab ─► approve / edit / pin / withdraw (audited RPCs, administrator + MFA)
Public: ?api=live (JSON, cached 60 s at Vercel) ─► LIVE tab, home preview, /live/<id> share page
```

- **One table of items** with the three languages in columns (`title_en/ta/si`, `summary_en/ta/si`), plus `category`, `districts[]`, `source_id`, `source_url`, `published_at`, `event_at`, `deadline_at`, `expires_at`, `level` (A/B/C), `status` (review, published, withdrawn, rejected), `pinned`, `priority`, `hash`. Small side tables: `live_sources`, `live_reports` (reader "this is wrong"), `live_audit`. Notification and submission tables wait for their phases.
- **RLS:** anon reads only published, unexpired rows through a view; everything else goes through `security definer` RPCs gated like `settings_save`.
- **External text is data:** stripped to plain text, length-capped, links only to the source's own domain, never rendered as HTML, never used as instructions.
- **No AI in Phase 1.** ACJU already gives three languages; for other items the administrator writes or edits the short summary. AI drafts arrive in Phase 2, and always land in review.

## 4. Publishing levels

| Level | Phase 1 rule |
|---|---|
| A: automatic | Nothing at first. After 4 weeks of clean runs, the owner can switch a source to A (candidates: ACJU media releases, HAC changes) |
| B: review | Everything else: one tap to publish from the staff portal |
| C: always human | Janazah, moon sighting and Eid, halal claims beyond HAC's own list, fundraising, politics, named individuals, anything alarming |

Weather and disaster alerts stay at review until the parser has been checked against real warnings; then the owner may allow automatic relay that keeps the source's colour, time, area and expiry. Labels say "From ACJU" or "From the Met Department", never "verified by Muslim Lanka".

## 5. Phases (each ends with tests, stage, owner check, then production)

**Phase 1: Foundation**
- Migration (additive): LIVE tables, view, RPCs, RLS, tests in `supabase/tests/`.
- `muslim-lanka-live-sync`: ACJU (REST, three languages), HAC changes, MRCA website, DMC warnings, Met advisories, SLBFE. Per-source interval, ETag, hash, backoff, health.
- Staff portal LIVE tab: queue, edit three languages, publish, pin, withdraw, source health, reports.
- App: **LIVE tab** (red dot, search, chips: All · Official · Community · Local · Education · Jobs · Halal · More), compact cards, item sheet (dates, source link, share, save, report), **home preview of 3 items** under today's prayers, nothing else on Today moves.
- Sharing: Web Share / Android share with the text in the reader's language + link; `wa.me` fallback; public page `/live/<id>` with Open Graph tags and a small "Get Muslim Lanka" link (Vercel rewrite).
- Bookmarks and district choice stored on the phone only.

**Phase 2: Automation**: AI drafts (headline, summary, three languages, dates, districts, category) with strict "leave blank if unknown"; duplicate detection; more sources (UGC, gazette, news.lk, VTA, NAITA, embassies); source health alerts to the owner.

**Phase 3: Personalisation**: My Town (district + town, no GPS), category choices, **push notifications** (FCM topics per category and district, so no device list is stored; quiet hours; daily cap; no repeats; expired items never sent), daily 60-second briefing built only from published items.

**Phase 4: Growth**: share cards as images (drawn on the phone, no server cost), Android App Links (needs the Play account), search-engine-friendly public pages, own domain (recommended for trust), privacy-friendly counts (shares, opens of shared links; no user tracking).

**Phase 5: Expansion**: verified masjid and organisation submissions (Janazah, events), more partners.

## 6. Monthly cost estimate (USD)

**Assumptions.** "Users" = monthly active users. Each opens LIVE 15 times a month; the feed is about 15 KB compressed; 0.5 shared-page views per user per month at about 25 KB. The feed is cached at Vercel for 60 s, so Supabase serves about 130,000 feed requests a month (3 languages) whatever the user count. AI: Claude Haiku 5.5 at $0.10 / $0.50 per million input / output tokens, about 2,500 input and 900 output tokens per item, 30–100 items a day.

| | 10,000 | 50,000 | 100,000 | 250,000 | 500,000 |
|---|---|---|---|---|---|
| **Collection** (sync runs, database, AI from Phase 2) | ~$1–3 | ~$1–3 | ~$1–3 | ~$1–3 | ~$1–3 |
| Feed requests at Vercel | 155k | 775k | 1.55M | 3.9M | 7.75M |
| Data out | 2.4 GB | 12 GB | 24 GB | 59 GB | 119 GB |
| **Traffic** (Vercel) | $0 | $0 | $20 (Pro: over 1M requests) | $20 | $20 |
| Push (FCM) | $0 | $0 | $0 | $0 | $0 |
| **LIVE total** | **~$1–3** | **~$1–3** | **~$21–23** | **~$21–23** | **~$21–23** |

Not counted above, because they are the whole app's costs, not LIVE's:
- **Supabase Pro ($25/month)** will probably be needed early whatever LIVE does: every visit downloads the full page (about 600 KB before compression) from the Edge Function, and the free plan has 5 GB egress and 500,000 invocations a month. ROADMAP M5b (cache the page) cuts this most.
- **Vercel Pro ($20/month)** if Vercel considers the app commercial (Hobby is for non-commercial use), or past 100 GB / 1M requests.
- One-off: Google Play $25, Apple $99 a year (owner tasks, needed for push on iPhone and for app links).

These are estimates from published prices on 11 Dec 2026, not measurements. The real cost driver at scale is **administrator time**, which the levels above keep small.

## 7. Security and privacy

Server-side admin checks (administrator + MFA) on every write; anon sees only published rows; no service keys in the client; source URLs restricted to each source's registered domain (no SSRF); external text sanitised and never rendered as HTML; reports rate-limited and store no personal data; no location history, no accounts, no contact import, no automatic notification sign-up; LIVE never reads Rijal Al-Fajr or other worship records.

## 8. Risks

- **Low volume** from official sources: fine for trust, but the home preview may sometimes show older items. We show dates clearly and never fill gaps.
- **Copyright:** summaries plus links only, until permissions arrive.
- **Sensitive items** (court cases naming people, politics, international conflicts): Level C, and the owner may prefer to leave international news out entirely at first ("simplicity is key").
- **Warnings parsed from PDFs** can be misread: review until proven.

## 9. Decisions for the owner

1. **Where LIVE goes:** a fifth tab (Today · LIVE · Fajr · Nearby · Discover) plus the 3-item home preview (recommended), or only inside Discover.
2. **Phase 1 sources:** the six above, and whether international Muslim news is in or out for now.
3. **Permission emails** to ACJU, MRCA and Sailan Muslim: send them (Claude drafts, owner sends).
4. **AI key for Phase 2:** an Anthropic API key stored as a Supabase secret (about $1–3 a month at Haiku 5.5 prices).
5. **Own domain** for public share links (optional, about $10–15 a year).

## 10. Rollback

Every phase is additive: new tables, a new function and new UI behind the existing `app_settings` switch pattern (`live.enabled`). Turning the switch off hides LIVE; the previous release file stays for a one-push rollback; the sync's cron job can be unscheduled without touching other jobs.
