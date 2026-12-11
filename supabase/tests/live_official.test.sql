-- Muslim Lanka LIVE v46 (official sources, localization): run after 20261211064440_live_auto_publish.sql and
-- 20261211085205_live_official.sql, on the database live.test.sql has used. Prints name|PASS or name|FAIL.
\set ON_ERROR_STOP 0
truncate public.live_results;
alter role service_role bypassrls;

select public.live_ok('six new sources, each with a verification note', (select count(*) = 6 from public.live_sources where id in ('customs','labour','np-council','nwsdb','police','health') and verified_at is not null and verify_note is not null));
select public.live_ok('police and health are reviewed first (B)', (select bool_and(level = 'B') from public.live_sources where id in ('police','health')));
select public.live_ok('Northern Council covers the five northern districts', (select scope = 'northern' and default_districts = array['jaffna','kilinochchi','mannar','mullaitivu','vavuniya'] from public.live_sources where id = 'np-council'));
select public.live_ok('our HAC copy and Muslim Lanka are not marked official', (select bool_and(not official) from public.live_sources where id in ('hac','manual')));
select public.live_fail('a regional source needs districts', $q$insert into public.live_sources(id,name,kind,url,category,scope) values ('x-test','X','rss','https://example.lk/feed','local','central')$q$);
select public.live_fail('rss sources need a known kind', $q$insert into public.live_sources(id,name,kind,url,category) values ('y-test','Y','ftp','https://example.lk/','local')$q$);
select public.live_fail('unknown category refused', $q$insert into public.live_sources(id,name,kind,url,category) values ('z-test','Z','rss','https://example.lk/','gossip')$q$);

set role service_role;
-- national source: no place -> national; a named place -> regional with that district
select public.live_ingest('customs', '{"ok":true,"items":[
  {"key":"wp:1","lang":"en","title":"Paperless customs declaration","url":"https://www.customs.gov.lk/a","published_at":"2026-12-10T05:00:00Z"},
  {"key":"wp:2","lang":"en","title":"Notice for Colombo port users","districts":["colombo","atlantis"]},
  {"key":"wp:3","lang":"en","title":"Course closing soon","deadline_at":"2030-01-01T00:00:00Z"}]}');
reset role;
select public.live_ok('national source, no place: national and published', (select scope = 'national' and status = 'published' from public.live_items where source_id = 'customs' and source_key = 'wp:1'));
select public.live_ok('national source, named district: regional, made-up district dropped', (select scope = 'regional' and districts = array['colombo'] from public.live_items where source_id = 'customs' and source_key = 'wp:2'));
select public.live_ok('a closing date too far ahead is ignored', (select deadline_at is null and not auto_dates from public.live_items where source_id = 'customs' and source_key = 'wp:3'));
set role service_role;
select public.live_ingest('customs', jsonb_build_object('ok', true, 'items', jsonb_build_array(jsonb_build_object('key','wp:4','lang','en','title','Applications close','deadline_at', (now() + interval '10 days')::text))));
-- regional source: no place -> its whole area; a place inside -> that place; a place outside -> its whole area
select public.live_ingest('np-council', '{"ok":true,"items":[
  {"key":"wp:10","lang":"ta","title":"மாகாண அறிவித்தல்"},
  {"key":"wp:11","lang":"en","title":"Notice for Jaffna","districts":["jaffna"]},
  {"key":"wp:12","lang":"en","title":"Visit to Colombo","districts":["colombo"]}]}');
reset role;
select public.live_ok('a stated closing date is kept and marked as from the notice', (select deadline_at is not null and auto_dates from public.live_items where source_id = 'customs' and source_key = 'wp:4'));
select public.live_ok('regional source, no place: its five districts', (select scope = 'regional' and cardinality(districts) = 5 and status = 'published' from public.live_items where source_id = 'np-council' and source_key = 'wp:10'));
select public.live_ok('regional source, place inside its area: that district', (select districts = array['jaffna'] from public.live_items where source_id = 'np-council' and source_key = 'wp:11'));
select public.live_ok('regional source, place outside its area: its own area, never national', (select scope = 'regional' and cardinality(districts) = 5 from public.live_items where source_id = 'np-council' and source_key = 'wp:12'));

-- a regional source without districts cannot exist, so "unknown" comes only from a source switched to an area later; simulate
update public.live_sources set scope = 'national' where id = 'police';
set role service_role;
select public.live_ingest('police', '{"ok":true,"items":[{"key":"rss:1","lang":"en","title":"Special traffic plan"}]}');
reset role;
select public.live_ok('a level B source waits for review', (select status = 'review' from public.live_items where source_id = 'police' and source_key = 'rss:1'));
select public.live_ok('a transport notice without an end gets 7 days', (select expires_at between now() + interval '6 days' and now() + interval '8 days' from public.live_items where source_id = 'police' and source_key = 'rss:1'));
update public.live_items set scope = 'unknown' where source_id = 'police' and source_key = 'rss:1';
update public.live_items set status = 'published', first_published_at = now() where source_id = 'police' and source_key = 'rss:1';
select public.live_ok('publishing an unknown-place item decides it as national', (select scope = 'national' from public.live_items where source_id = 'police' and source_key = 'rss:1'));
update public.live_items set districts = array['kandy'] where source_id = 'police' and source_key = 'rss:1';
select public.live_ok('setting districts makes it regional', (select scope = 'regional' from public.live_items where source_id = 'police' and source_key = 'rss:1'));
select public.live_fail('regional needs districts', $q$update public.live_items set scope = 'regional', districts = '{}' where source_id = 'customs' and source_key = 'wp:1'$q$);

set role anon;
select public.live_ok('feed marks regional items and official sources', exists(select 1 from jsonb_array_elements(public.live_feed_public()->'items') x where x->>'sc' = 'r' and x->>'of' = '1'));
select public.live_ok('feed marks dates taken from the notice', exists(select 1 from jsonb_array_elements(public.live_feed_public()->'items') x where x->>'ad' = '1' and x ? 'dl'));
select public.live_ok('feed: our HAC copy is not marked official', not exists(select 1 from jsonb_array_elements(public.live_feed_public()->'items') x where x->>'src' like 'HAC%' and x ? 'of'));
select public.live_fail('anon cannot read the source health', $q$select public.live_admin_sources_v2()$q$);
reset role;

set role authenticated;
select set_config('test.uid','11111111-1111-1111-1111-111111111111',false), set_config('test.jwt','{"aal":"aal2"}',false);
select public.live_ok('staff see totals, districts and categories', (select (j->'totals'->>'sources')::int >= 13 and j->'by_district' ? 'jaffna' and j->'by_category' ? 'trade' from (select public.live_admin_sources_v2() j) q));
select set_config('test.jwt','{"aal":"aal1"}',false);
select public.live_fail('source health needs MFA', $q$select public.live_admin_sources_v2()$q$);
reset role;

alter role service_role nobypassrls;
select name, case when ok then 'PASS' else 'FAIL' end from public.live_results order by id;
