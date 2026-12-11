-- Muslim Lanka LIVE: feed quality and source filtering (APPLIED 11 Dec 2026 as 20261211141903) (owner: "organize the feed in a nice way that people can select
-- and filter", 11 Dec 2026; LIVE changes pre-approved). Runs after 20261211124335_live_more.sql.
--  1. The public row carries the source id ("si"), so the app can filter by source.
--  2. Daily News moved its feed to dailynews.lk (the collector refuses redirects to another host).
--  3. The Island: its "News" category (local news), without Foreign News, Sports, Life style, Fashion and Sat Mag.
--  4. All news sources skip foreign politics, sport and celebrity stories by title.
--  5. Universities also skip rankings, MoUs, visits and other press releases by title.
--  6. Items from the universities and The Island are removed and collected again on the next runs under these rules
--     (all are from today's first runs); the collector also files "Post of ...", walk-in interviews and demonstrator
--     posts under Jobs from now on.
begin;

create or replace function private.live_public_row(i public.live_items, s public.live_sources)
 returns jsonb language sql stable set search_path='' as $$
 select jsonb_strip_nulls(jsonb_build_object(
   'id', i.id, 'c', i.category, 'd', to_jsonb(i.districts), 'p', case when i.pinned then 1 end, 'r', nullif(i.priority,0),
   'l', i.lang, 'sc', case when i.scope = 'regional' then 'r' end, 'ad', case when i.auto_dates then 1 end,
   'of', case when s.official then 1 end, 'si', s.id,
   'x', case when i.category = 'news' and i.source_text is not null then
          case when char_length(i.source_text) > 200 then regexp_replace(left(i.source_text, 199), '\s+\S*$', '') || '…' else i.source_text end end,
   't', jsonb_strip_nulls(jsonb_build_object('en', i.title_en, 'ta', i.title_ta, 'si', i.title_si)),
   's', nullif(jsonb_strip_nulls(jsonb_build_object('en', i.summary_en, 'ta', i.summary_ta, 'si', i.summary_si)), '{}'::jsonb),
   'src', s.name, 'u', i.source_url,
   'at', coalesce(i.published_at, i.first_published_at), 'up', case when i.updated_at > i.first_published_at + interval '10 minutes' then i.updated_at end,
   'ev', i.event_at, 'dl', i.deadline_at, 'ex', i.expires_at))
$$;

update public.live_sources set url = 'https://dailynews.lk/feed/', config = config || '{"home":"https://dailynews.lk/"}', fail_count = 0, last_error = null, etag = null, last_modified = null, next_check_at = now()
 where id = 'n-dailynews';
update public.live_sources set config = config || '{"categories":[1],"exclude_categories":[4131,6,226,4,221]}' where id = 'n-island';
update public.live_sources set config = config || jsonb_build_object('skip', '\b(ukrain\w*|russia\w*|kyiv|moscow|gaza|israel\w*|iran\w*|trump|biden|putin|netanyahu|ipl|cricket|t20|odi|wicket|innings|football|fifa|rugby|hollywood|bollywood|auction)\b') where category = 'news';
update public.live_sources set config = config || jsonb_build_object('skip', 'ceremon|celebrat|congratulat|award|achiev|success|welcome|visit|team|championship|tournament|sport|felicitat|memorial|inaugurat|conclude|oath|convocation|alumni|gallery|mou|rank|signs|designat|handover|meeting with|participat|forum|startup|make history|milestone|probing|establishment of|expands|collaborat|programme book|bridging|renewed|reflect|exchange programme|grants at|surgeons|leads sri lanka|new multi-purpose') where id in ('uoc','jfn','sjp','rjt','wyb','pdn','uwu','sliate');

delete from public.live_items where source_id in ('uoc','jfn','sjp','rjt','wyb','pdn','uwu','sliate','n-island');
update public.live_sources set items_seen = 0, etag = null, last_modified = null, next_check_at = now()
 where id in ('uoc','jfn','sjp','rjt','wyb','pdn','uwu','sliate','n-island');

commit;
