# Muslim Lanka LIVE: official source register

Muslim Lanka LIVE publishes only what official institutions publish. This file records which institutions were checked, how,
and what was found. It is the starting point for adding sources, not a promise of coverage.

## How a source is added

1. Add the institution to `data/live-source-candidates.json` (id, name, group, category, scope, home page, any extra pages).
2. Run the probe (read-only GETs): **Actions → LIVE source probe** (or `node scripts/live-sync/probe-sources.mjs --only id`).
   It checks the home page, the WordPress REST API, the WordPress and Joomla RSS feeds and the extra pages, and reports the
   newest items. The probe runs on GitHub's servers (USA); the collector runs in Supabase (Seoul).
3. A person checks that the channel is the institution's own, current and about things people need to act on.
4. A migration registers it in `live_sources` with `scope` (national / province / district), `default_districts`,
   `verified_at` and `verify_note`. New sources with mixed content or health and legal subjects start at level B (reviewed
   before anything appears).
5. The collector's dry run (`?dry=1&source=id`) confirms it from Supabase before the schedule picks it up.

Never registered: WhatsApp forwards, unverified Facebook pages, anonymous sites, news sites as primary sources, anything
found only through a link on another site.

## Probe of 11 December 2026 (88 candidates)

| Result | Count |
|---|---|
| WordPress REST API with current posts | 9 |
| RSS feed with items | 5 |
| Site loads, but no feed (HTML pages or PDFs only) | 26 |
| Did not answer from the probe (timeout, TLS error, DNS, HTTP 403/500/307) | 48 |

### Collecting (registered)

| Source | Channel | Scope | Level | Since |
|---|---|---|---|---|
| ACJU | WordPress API, EN/TA/SI media-release and news categories | National | A | v44 |
| Dept. of Muslim Religious and Cultural Affairs | WordPress API (Hajj category → Hajj & Umrah) | National | A | v44 |
| SLBFE | WordPress API, `slbfe-announcement` type | National | A | v44 |
| DMC: weather, landslide, flood warnings | Report tables (warnings only) | National, districts from the title | A | v44 |
| HAC list changes | Our own HAC mirror | National | A | v44 |
| **Sri Lanka Customs** | WordPress API, category 36 "Notices and Announcements" | National | A | v46 |
| **Department of Labour** | WordPress API, category 93 "Notices" | National | A | v46 |
| **Northern Provincial Council** | WordPress API, categories 157 and 840 "Notices" | Northern Province (5 districts) | A | v46 |
| **Water Board: water interruptions** | WordPress API, categories 63 (EN) and 200 (TA) | National, districts from the text | A | v46 |
| **Sri Lanka Police** | RSS, traffic / road / motor / notice titles only | National | B | v46 |
| **Ministry of Health** | RSS (circulars) | National | B | v46 |

### Official pages without a feed (reader `html_links`, built after v46; waiting for approval)

| Source | Page and pattern | Scope | Level |
|---|---|---|---|
| Inland Revenue Department | Home page News/Notices: dated PDF notices (payments, returns, deadlines) | National | A |
| Colombo Municipal Council | Home page `news-more.php?id=` notices, dated; competitions skipped | Colombo district | A |
| National Transport Commission | Special-notice PDFs of the current year (bus fares, permits), mostly Sinhala, often undated | National | B |
| Immigration and Emigration | English news list `newsdetails_e.php?nid=`, dated (quiet since July 2026) | National | A |

The reader keeps only links that match the source's pattern on the source's own host, ignores anything written inside
scripts, and takes the date printed right beside the link (within 60 characters), never a date from the next notice.

Checked and left out: Parliament news (debates and political news, not announcements), Cabinet Office (no decisions list
on the page), Central Provincial Council and VTA (menus only), Welfare Benefits Board (one undated circular link),
Department of Examinations and Meteorology (the pages are built by scripts in the browser; no readable list).

### Working feed, not registered (and why)

| Source | Why not |
|---|---|
| NBRO | Feed holds newsletters and articles; its landslide warnings already reach us through DMC. |
| Road Development Authority | Feed's newest item is January 2025. |
| Sabaragamuwa Provincial Council | Feed is ceremonies and events; no notices category found yet. |
| Employees' Provident Fund | Feed's newest item is a test page. |
| Employees' Trust Fund | Newest post April 2024. |

### Site loads but has no feed (needs an HTML or PDF reader per site)

Government Gazette (documents.gov.lk), Parliament, gov.lk, Cabinet Office, Inland Revenue, Ministry of Finance, Election
Commission, DMC home (its report tables are already read), Meteorology, CEB (outage map at cebcare.ceb.lk), LECO,
NMRA, NTC, Department of Examinations, VTA, NAITA, Welfare Benefits Board, Immigration (news list on `index_e.php`),
Registration of Persons, Registrar General, Motor Traffic, Social Services, Central and Eastern Provincial Councils,
Colombo Municipal Council. These are the next work: one small, tested parser per page layout.

### Did not answer from the probe

Public Administration, Consumer Affairs Authority, Import and Export Control, Registrar of Companies, Railways, Dengue
Control Unit, Ministry of Education, DTET, TVEC, Western, Southern, North Central Provincial Councils (timeouts);
Health Promotion Bureau (TLS name error); UGC (bad compression); Central Bank (403 to automated requests); news.lk
(redirect loop); Epidemiology Unit (HTTP 500); North Western, Uva (no DNS for the guessed address); **all 25 District
Secretariats** at `<district>.dist.gov.lk` (TLS: they do not serve HTTPS). Many Sri Lankan government sites refuse or
time out for requests from abroad; some may work from the collector's region and need a dry run there.

## Coverage today

- Districts: every item from a national source is shown everywhere; items that name a place (in English, Tamil or Sinhala,
  including about 90 town names such as Gampola, Akurana, Kattankudy, Beruwala, Kalmunai, Kinniya) are tagged with that
  district. The only regional source is the Northern Provincial Council (Jaffna, Kilinochchi, Mannar, Mullaitivu, Vavuniya).
- No district or municipal source yet: the District Secretariat sites have no HTTPS.
