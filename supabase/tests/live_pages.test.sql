-- Muslim Lanka LIVE pages update (official pages without a feed): run after 20261211150000_live_pages.sql. Prints name|PASS or name|FAIL.
\set ON_ERROR_STOP 0
truncate public.live_results;
alter role service_role bypassrls;
select public.live_ok('four page sources registered with a verification note', (select count(*) = 4 from public.live_sources where kind = 'html_links' and verified_at is not null));
select public.live_ok('every page source has a link pattern', (select bool_and(config ? 'link') from public.live_sources where kind = 'html_links'));
select public.live_ok('Colombo Municipal Council is a Colombo district source', (select scope = 'colombo' and default_districts = '{colombo}' from public.live_sources where id = 'cmc'));
select public.live_ok('NTC is reviewed first (B), the others publish (A)', (select string_agg(id || level, ',' order by id) = 'cmcA,immigrationA,irdA,ntcB' from public.live_sources where kind = 'html_links'));
set role service_role;
select public.live_ok('collector sees page sources as due', exists(select 1 from jsonb_array_elements(public.live_sources_due(20)) x where x->>'kind' = 'html_links'));
select public.live_ingest('cmc', '{"ok":true,"items":[{"key":"html:https://www.colombo.mc.gov.lk/news-more.php?id=742","lang":"si","title":"පාසල් පොත් හා උපකරණ වවුචර් යෝජනා ක්‍රමය","url":"https://www.colombo.mc.gov.lk/news-more.php?id=742"}]}');
select public.live_ingest('ird', jsonb_build_object('ok', true, 'items', jsonb_build_array(jsonb_build_object('key','html:x','lang','en','title','Make the tax payments on or before the due date','deadline_at', (now() + interval '4 days')::text))));
reset role;
select public.live_ok('a Colombo council notice is regional, Colombo, published', (select scope = 'regional' and districts = '{colombo}' and status = 'published' from public.live_items where source_id = 'cmc'));
select public.live_ok('a tax deadline is kept', (select deadline_at is not null and auto_dates and category = 'tax' from public.live_items where source_id = 'ird'));
select public.live_fail('unknown kinds still refused', $q$update public.live_sources set kind = 'ftp' where id = 'ird'$q$);
alter role service_role nobypassrls;
select name, case when ok then 'PASS' else 'FAIL' end from public.live_results order by id;
