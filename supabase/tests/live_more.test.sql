-- Muslim Lanka LIVE: more sources and the News section. Run after 20261211130000_live_more.sql (and live_all_automatic).
\set ON_ERROR_STOP 0
truncate public.live_results;
alter role service_role bypassrls;
select public.live_ok('11 more official sources, each verified', (select count(*) = 11 from public.live_sources where id in ('pucsl','boi','nbts','sliate','uoc','jfn','sjp','rjt','wyb','pdn','uwu') and official and verified_at is not null));
select public.live_ok('4 news sources, never marked official', (select count(*) = 4 and bool_and(not official) from public.live_sources where category = 'news'));
select public.live_ok('universities skip ceremonies by title', (select bool_and(config->>'skip' like '%ceremon%') from public.live_sources where id in ('uoc','jfn','sjp','rjt','wyb','pdn','uwu')));
select public.live_ok('Newswire leaves out international and sport', (select config->'exclude_categories' = '[698,332,31]' from public.live_sources where id = 'n-newswire'));
set role service_role;
select public.live_ingest('n-dailynews', jsonb_build_object('ok', true, 'items', (select jsonb_agg(jsonb_build_object('key','rss:'||g,'lang','en','title','News story number '||g,'text',repeat('Teaser words here. ', 20),'published_at',(now() - make_interval(mins => g))::text)) from generate_series(1,40) g)));
select public.live_ingest('n-island', jsonb_build_object('ok', true, 'items', (select jsonb_agg(jsonb_build_object('key','wp:'||g,'lang','en','title','Island story '||g,'published_at',(now() - make_interval(mins => g))::text)) from generate_series(1,40) g)));
select public.live_ingest('pucsl', '{"ok":true,"items":[{"key":"wp:1","lang":"en","title":"Proposed electricity tariff revision","text":"Public consultation"}]}');
reset role;
select public.live_ok('news expires after 48 hours', (select bool_and(expires_at between published_at + interval '47 hours' and published_at + interval '49 hours') from public.live_items where category = 'news'));
set role anon;
select public.live_ok('feed: at most 60 news items', (select count(*) = 60 from jsonb_array_elements(public.live_feed_public()->'items') x where x->>'c' = 'news'));
select public.live_ok('feed: announcements still there next to 80 news items', exists(select 1 from jsonb_array_elements(public.live_feed_public()->'items') x where x->>'src' = 'Public Utilities Commission of Sri Lanka'));
select public.live_ok('feed: news teaser is short and ends cleanly', (select bool_and(char_length(x->>'x') <= 200 and x->>'x' like '%…') from jsonb_array_elements(public.live_feed_public()->'items') x where x->>'src' = 'Daily News'));
select public.live_ok('feed: no teaser on announcements', not exists(select 1 from jsonb_array_elements(public.live_feed_public()->'items') x where x->>'c' <> 'news' and x ? 'x'));
select public.live_ok('feed: news is not marked official', not exists(select 1 from jsonb_array_elements(public.live_feed_public()->'items') x where x->>'c' = 'news' and x ? 'of'));
reset role;
alter role service_role nobypassrls;
select name, case when ok then 'PASS' else 'FAIL' end from public.live_results order by id;
