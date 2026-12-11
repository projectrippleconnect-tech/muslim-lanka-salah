-- Muslim Lanka LIVE: more official sources and a separate News section (docs/LIVE-SOURCES.md). Runs after
-- 20261211114523_live_all_automatic.sql. APPLIED 11 Dec 2026 as 20261211124335. Owner: "Try to get as many sources that are authentic ... and current news as
-- small cards or summaries" (11 Dec 2026); owner said LIVE changes need no further approval.
--  1. Category 'news': reports from established news outlets, shown apart from official announcements, never marked
--     official, expire after 48 hours. The feed keeps at most 300 announcements plus the newest 60 news items, so news
--     can never push announcements out.
--  2. News items carry a short teaser (the outlet's own excerpt, at most 200 characters) and always link to the story.
--  3. 12 official sources and 4 news sources, checked on 11 Dec 2026 with scripts/live-sync/probe-sources.mjs.
begin;

create or replace function private.live_categories() returns text[] language sql immutable set search_path='' as
 $$ select array['official','community','local','education','jobs','halal','alerts','hajj','events','services',
                 'laws','utilities','health','transport','welfare','tax','trade','consumer','civic','news'] $$;

create or replace function private.live_alert_expiry() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.expires_at is null then
    if new.category = 'alerts' then new.expires_at := coalesce(new.published_at, now()) + interval '24 hours';
    elsif new.category = 'news' then new.expires_at := coalesce(new.published_at, now()) + interval '48 hours';
    elsif new.category in ('utilities', 'transport') then new.expires_at := coalesce(new.deadline_at, coalesce(new.published_at, now()) + interval '7 days');
    end if;
  end if;
  return new;
end $$;

create or replace function private.live_public_row(i public.live_items, s public.live_sources)
 returns jsonb language sql stable set search_path='' as $$
 select jsonb_strip_nulls(jsonb_build_object(
   'id', i.id, 'c', i.category, 'd', to_jsonb(i.districts), 'p', case when i.pinned then 1 end, 'r', nullif(i.priority,0),
   'l', i.lang, 'sc', case when i.scope = 'regional' then 'r' end, 'ad', case when i.auto_dates then 1 end,
   'of', case when s.official then 1 end,
   'x', case when i.category = 'news' and i.source_text is not null then
          case when char_length(i.source_text) > 200 then regexp_replace(left(i.source_text, 199), '\s+\S*$', '') || '…' else i.source_text end end,
   't', jsonb_strip_nulls(jsonb_build_object('en', i.title_en, 'ta', i.title_ta, 'si', i.title_si)),
   's', nullif(jsonb_strip_nulls(jsonb_build_object('en', i.summary_en, 'ta', i.summary_ta, 'si', i.summary_si)), '{}'::jsonb),
   'src', s.name, 'u', i.source_url,
   'at', coalesce(i.published_at, i.first_published_at), 'up', case when i.updated_at > i.first_published_at + interval '10 minutes' then i.updated_at end,
   'ev', i.event_at, 'dl', i.deadline_at, 'ex', i.expires_at))
$$;

create or replace function public.live_feed_public()
 returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('format', 1, 'as_of', now(), 'items', coalesce((
   select jsonb_agg(q.j order by q.grp, q.rn)
   from (select private.live_public_row(x, s) as j, case when x.category = 'news' then 1 else 0 end as grp,
                row_number() over (partition by (x.category = 'news')
                                   order by x.pinned desc, x.priority desc, coalesce(x.published_at, x.first_published_at) desc, x.id desc) as rn
         from public.live_items x join public.live_sources s on s.id = x.source_id
         where x.status = 'published' and (x.expires_at is null or x.expires_at > now())) q
   where (q.grp = 0 and q.rn <= 300) or (q.grp = 1 and q.rn <= 60)), '[]'::jsonb))
$$;
revoke all on function public.live_feed_public() from public;
grant execute on function public.live_feed_public() to anon, authenticated, service_role;

insert into public.live_sources (id, name, kind, url, config, category, level, interval_minutes, scope, default_districts, official, verified_at, verify_note) values
 ('pucsl', 'Public Utilities Commission of Sri Lanka', 'wp_json', 'https://www.pucsl.gov.lk/wp-json/wp/v2/posts',
  '{"lang":"en","categories":[9,10,33],"max_age_days":30,"home":"https://www.pucsl.gov.lk/"}', 'utilities', 'A', 180, 'national', '{}', true,
  '2026-12-11 12:30+00', 'Probe 11 Dec 2026: REST API ok; Electricity (9), Petroleum (10), Press Release (33): tariff revisions, outages.'),
 ('boi', 'Board of Investment of Sri Lanka: tenders', 'rss', 'https://investsrilanka.com/feed/',
  '{"lang":"en","max_age_days":30,"home":"https://investsrilanka.com/"}', 'trade', 'A', 360, 'national', '{}', true,
  '2026-12-11 12:30+00', 'Probe 11 Dec 2026: WordPress RSS ok; procurement and tender notices.'),
 ('nbts', 'National Blood Transfusion Service', 'wp_json', 'https://nbts.health.gov.lk/wp-json/wp/v2/posts',
  '{"lang":"auto","categories":[96,65],"max_age_days":30,"home":"https://nbts.health.gov.lk/"}', 'health', 'A', 720, 'national', '{}', true,
  '2026-12-11 12:30+00', 'Probe 11 Dec 2026: REST API ok; News (96) and Events & News (65).'),
 ('sliate', 'Sri Lanka Institute of Advanced Technological Education', 'rss', 'https://www.sliate.ac.lk/?format=feed&type=rss',
  '{"lang":"auto","max_age_days":30,"skip":"ceremon|celebrat|congratulat|award|achiev|success|welcome|visit|team|championship|tournament|sport|felicitat|memorial|inaugurat|conclude|oath|convocation|alumni|gallery","home":"https://www.sliate.ac.lk/"}', 'education', 'A', 720, 'national', '{}', true,
  '2026-12-11 12:30+00', 'Probe 11 Dec 2026: Joomla RSS ok (Mahapola applications, special notices).'),
 ('uoc', 'University of Colombo', 'wp_json', 'https://cmb.ac.lk/wp-json/wp/v2/posts',
  '{"lang":"auto","max_age_days":30,"skip":"ceremon|celebrat|congratulat|award|achiev|success|welcome|visit|team|championship|tournament|sport|felicitat|memorial|inaugurat|conclude|oath|convocation|alumni|gallery","home":"https://cmb.ac.lk/"}', 'education', 'A', 720, 'national', '{}', true,
  '2026-12-11 12:30+00', 'Probe 11 Dec 2026: REST API ok; ceremonies, awards and galleries skipped by title.'),
 ('jfn', 'University of Jaffna', 'rss', 'https://jfn.ac.lk/feed/',
  '{"lang":"auto","max_age_days":30,"skip":"ceremon|celebrat|congratulat|award|achiev|success|welcome|visit|team|championship|tournament|sport|felicitat|memorial|inaugurat|conclude|oath|convocation|alumni|gallery","home":"https://jfn.ac.lk/"}', 'education', 'A', 720, 'national', '{}', true,
  '2026-12-11 12:30+00', 'Probe 11 Dec 2026: WordPress RSS ok (vacancies, holidays, notices).'),
 ('sjp', 'University of Sri Jayewardenepura', 'wp_json', 'https://www.sjp.ac.lk/wp-json/wp/v2/posts',
  '{"lang":"auto","max_age_days":30,"skip":"ceremon|celebrat|congratulat|award|achiev|success|welcome|visit|team|championship|tournament|sport|felicitat|memorial|inaugurat|conclude|oath|convocation|alumni|gallery","home":"https://www.sjp.ac.lk/"}', 'education', 'A', 720, 'national', '{}', true,
  '2026-12-11 12:30+00', 'Probe 11 Dec 2026: REST API ok; ceremonies skipped by title.'),
 ('rjt', 'Rajarata University of Sri Lanka', 'wp_json', 'https://www.rjt.ac.lk/wp-json/wp/v2/posts',
  '{"lang":"auto","categories":[97,16],"max_age_days":30,"skip":"ceremon|celebrat|congratulat|award|achiev|success|welcome|visit|team|championship|tournament|sport|felicitat|memorial|inaugurat|conclude|oath|convocation|alumni|gallery","home":"https://www.rjt.ac.lk/"}', 'education', 'A', 720, 'national', '{}', true,
  '2026-12-11 12:30+00', 'Probe 11 Dec 2026: REST API ok; Vacancy (97) and News (16).'),
 ('wyb', 'Wayamba University of Sri Lanka', 'wp_json', 'https://www.wyb.ac.lk/wp-json/wp/v2/posts',
  '{"lang":"auto","categories":[197,209],"max_age_days":30,"skip":"ceremon|celebrat|congratulat|award|achiev|success|welcome|visit|team|championship|tournament|sport|felicitat|memorial|inaugurat|conclude|oath|convocation|alumni|gallery","home":"https://www.wyb.ac.lk/"}', 'education', 'A', 720, 'national', '{}', true,
  '2026-12-11 12:30+00', 'Probe 11 Dec 2026: REST API ok; Announcements (197) and Vacancies (209).'),
 ('pdn', 'University of Peradeniya', 'rss', 'https://www.pdn.ac.lk/feed.xml',
  '{"lang":"auto","max_age_days":30,"skip":"ceremon|celebrat|congratulat|award|achiev|success|welcome|visit|team|championship|tournament|sport|felicitat|memorial|inaugurat|conclude|oath|convocation|alumni|gallery","home":"https://www.pdn.ac.lk/"}', 'education', 'A', 720, 'national', '{}', true,
  '2026-12-11 12:30+00', 'Probe 11 Dec 2026: RSS (feed.xml) ok; ceremonies and sports skipped by title.'),
 ('uwu', 'Uva Wellassa University', 'rss', 'https://www.uwu.ac.lk/feed/',
  '{"lang":"auto","max_age_days":30,"skip":"ceremon|celebrat|congratulat|award|achiev|success|welcome|visit|team|championship|tournament|sport|felicitat|memorial|inaugurat|conclude|oath|convocation|alumni|gallery","home":"https://www.uwu.ac.lk/"}', 'education', 'A', 720, 'national', '{}', true,
  '2026-12-11 12:30+00', 'Probe 11 Dec 2026: WordPress RSS ok.'),
 ('n-dailynews', 'Daily News', 'rss', 'https://www.dailynews.lk/feed/',
  '{"lang":"en","max_age_days":2,"hint":false,"home":"https://www.dailynews.lk/"}', 'news', 'A', 30, 'national', '{}', false,
  '2026-12-11 12:30+00', 'News (Lake House, state-owned). Probe 11 Dec 2026: RSS ok (home page refuses automated reads).'),
 ('n-island', 'The Island', 'wp_json', 'https://island.lk/wp-json/wp/v2/posts',
  '{"lang":"en","categories":[4173],"max_age_days":2,"hint":false,"home":"https://island.lk/"}', 'news', 'A', 30, 'national', '{}', false,
  '2026-12-11 12:30+00', 'News. Probe 11 Dec 2026: REST API ok; "Latest News" category (4173) only, not foreign news, features or sport.'),
 ('n-economynext', 'EconomyNext', 'wp_json', 'https://economynext.com/wp-json/wp/v2/posts',
  '{"lang":"en","categories":[12,5008],"max_age_days":2,"hint":false,"home":"https://economynext.com/"}', 'news', 'A', 30, 'national', '{}', false,
  '2026-12-11 12:30+00', 'News. Probe 11 Dec 2026: REST API ok; Economy (12) and Consumer Affairs (5008).'),
 ('n-newswire', 'Newswire', 'wp_json', 'https://www.newswire.lk/wp-json/wp/v2/posts',
  '{"lang":"en","categories":[29],"exclude_categories":[698,332,31],"max_age_days":2,"hint":false,"home":"https://www.newswire.lk/"}', 'news', 'A', 30, 'national', '{}', false,
  '2026-12-11 12:30+00', 'News. Probe 11 Dec 2026: REST API ok; News (29) without International (698) and sport (332, 31).');

commit;
