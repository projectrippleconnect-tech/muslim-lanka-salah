-- Muslim Lanka LIVE (collector update; the app stays v46): official pages without a feed (docs/LIVE-SOURCES.md). New source kind 'html_links': the
-- collector reads one list page and keeps the links that match the source's pattern, with the date printed beside them.
-- Runs after 20261211085205_live_official.sql. APPLIED 11 Dec 2026 as 20261211093350 (owner approved: "Yes i approve").
-- Pages checked on 11 Dec 2026 with scripts/live-sync/probe-sources.mjs --dump.
begin;

alter table public.live_sources drop constraint live_sources_kind_check;
alter table public.live_sources add constraint live_sources_kind_check check (kind in ('wp_json','dmc_reports','hac','manual','rss','html_links'));

insert into public.live_sources (id, name, kind, url, config, category, level, interval_minutes, scope, default_districts, verified_at, verify_note) values
 ('ird', 'Inland Revenue Department', 'html_links', 'https://www.ird.gov.lk/en/sitepages/default.aspx',
  '{"link":"/Lists/Latest(%20|\\s)News(%20|\\s)+Notices/Attachments/\\d+/","lang":"en","require_date":true,"max_age_days":30,"home":"https://www.ird.gov.lk/en/SitePages/News%20and%20Notices.aspx?menuid=1402"}',
  'tax', 'A', 360, 'national', '{}',
  '2026-12-11 09:30+00', 'Probe 11 Dec 2026: home page lists dated News/Notices (PDF notices, payment and return deadlines).'),
 ('cmc', 'Colombo Municipal Council', 'html_links', 'https://www.colombo.mc.gov.lk/',
  '{"link":"news-more\\.php\\?id=\\d+","lang":"auto","require_date":true,"max_age_days":30,"skip":"competition|tournament|swimming|ceremony|තරගාවලිය|පිහිනුම්|போட்டி","home":"https://www.colombo.mc.gov.lk/"}',
  'local', 'A', 360, 'colombo', '{colombo}',
  '2026-12-11 09:30+00', 'Probe 11 Dec 2026: dated news-more.php notices (vacancies, tenders, public notices) in Sinhala and English. Competitions skipped.'),
 ('ntc', 'National Transport Commission', 'html_links', 'https://www.ntc.gov.lk/',
  '{"link":"/corporate/pdf/20\\d\\d/notice/[^/]+\\.(pdf|jpe?g)$","lang":"auto","max_age_days":60,"skip":"/pdf/20(1\\d|2[0-5])/","home":"https://www.ntc.gov.lk/corporate/media_and_news/special_notice.php"}',
  'transport', 'B', 720, 'national', '{}',
  '2026-12-11 09:30+00', 'Probe 11 Dec 2026: special notices (bus fares, permits) as PDF links, mostly undated, mostly Sinhala. Reviewed first (B).'),
 ('immigration', 'Department of Immigration and Emigration', 'html_links', 'https://www.immigration.gov.lk/index_e.php',
  '{"link":"newsdetails_e\\.php\\?nid=\\d+","lang":"en","require_date":true,"max_age_days":30,"home":"https://www.immigration.gov.lk/index_e.php"}',
  'services', 'A', 720, 'national', '{}',
  '2026-12-11 09:30+00', 'Checked 11 Dec 2026: English news list with dated newsdetails_e.php links (newest 27 Jul 2026, so quiet).');

commit;
