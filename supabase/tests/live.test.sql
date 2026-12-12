-- Muslim Lanka LIVE (phase 1): run after 20261210214419_live.sql (and the HAC directory migration). Prints name|PASS or name|FAIL.
\set ON_ERROR_STOP 0
create table if not exists public.live_results(id serial, name text, ok boolean); grant all on public.live_results, public.live_results_id_seq to public;
create or replace function public.live_fail(name text, sql text) returns void language plpgsql as $$
begin begin execute sql; insert into public.live_results(name,ok) values(name,false); exception when others then insert into public.live_results(name,ok) values(name,true); end; end $$;
grant execute on function public.live_fail(text,text) to public;
create or replace function public.live_ok(name text, cond boolean) returns void language sql as $$ insert into public.live_results(name,ok) values(name, coalesce(cond,false)) $$;
grant execute on function public.live_ok(text,boolean) to public;
-- On Supabase the service role can read every public table; the scratch database needs this said explicitly.
grant select on public.live_items, public.live_sources, public.live_reports to service_role;
alter role service_role bypassrls;

-- ---------- switch ----------
select public.live_ok('live switch row exists and is off', (select value from public.app_settings where key='live') = '{"enabled":false}');
set role authenticated;
select set_config('test.uid','11111111-1111-1111-1111-111111111111',false), set_config('test.jwt','{"aal":"aal2"}',false);
select public.live_fail('live switch: bad value refused',$q$select public.settings_save('live','{"enabled":"yes"}',1,'turn live on')$q$);
select public.live_ok('live switch: administrator can turn it on', (public.settings_save('live','{"enabled":true}',1,'turn LIVE on for testing')->>'version')='2');
select public.live_fail('older settings still validated (discover)',$q$select public.settings_save('discover','{"enabled":1}',1,'bad value test')$q$);
reset role;

-- ---------- nobody else can touch LIVE tables ----------
set role anon;
select public.live_fail('anon cannot read items table',$q$select * from public.live_items$q$);
select public.live_fail('anon cannot read sources',$q$select * from public.live_sources$q$);
select public.live_fail('anon cannot read reports',$q$select * from public.live_reports$q$);
select public.live_fail('anon cannot ingest',$q$select public.live_ingest('acju','{"ok":true,"items":[]}')$q$);
select public.live_fail('anon cannot report directly',$q$select public.live_report(1,'wrong',repeat('a',64))$q$);
select public.live_fail('anon cannot list for review',$q$select public.live_admin_list('review')$q$);
select public.live_ok('anon can read the empty feed', jsonb_array_length(public.live_feed_public()->'items') = 0);
reset role;
set role authenticated;
select set_config('test.uid','22222222-2222-2222-2222-222222222222',false), set_config('test.jwt','{"aal":"aal2"}',false);
select public.live_fail('reviewer (not administrator) cannot list',$q$select public.live_admin_list('review')$q$);
select public.live_fail('reviewer cannot create',$q$select public.live_admin_create('{"title_en":"x"}',true)$q$);
select set_config('test.uid','11111111-1111-1111-1111-111111111111',false), set_config('test.jwt','{"aal":"aal1"}',false);
select public.live_fail('administrator without MFA cannot list',$q$select public.live_admin_list('review')$q$);
select public.live_fail('administrator without MFA cannot change a source',$q$select public.live_admin_source_set('acju',false,'B',60)$q$);
select public.live_fail('authenticated cannot read items table',$q$select * from public.live_items$q$);
reset role;

-- ---------- collector ----------
set role service_role;
select public.live_ok('8 sources seeded, 7 due (manual never)', jsonb_array_length(public.live_sources_due(20)) = 7);
select public.live_ok('due list carries kind and config', (select bool_and(x ? 'kind' and x ? 'config') from jsonb_array_elements(public.live_sources_due(20)) x));
select public.live_ok('ingest: two new ACJU items',
  public.live_ingest('acju', '{"ok":true,"etag":"W/\"1\"","items":[
    {"key":"wp:26689","url":"https://www.acju.lk/x-en/","lang":"en","title":"ACJU calls for Du''a amid floods","text":"The ACJU calls upon the public...","published_at":"2026-12-08T09:50:54Z"},
    {"key":"wp:26679","url":"https://www.acju.lk/x-ta/","lang":"ta","title":"வெள்ளம்: துஆ செய்யுமாறு அழைப்பு","text":"...","published_at":"2026-12-08T09:08:35Z"},
    {"key":"bad","url":"javascript:alert(1)","lang":"en","title":"Bad link item"},
    {"key":"nolang","lang":"fr","title":"No language"},
    {"key":"notitle","lang":"en","title":"   "}]}')->>'new' = '3');
select public.live_ok('ingest: unsafe link dropped, item kept without link', (select source_url is null from public.live_items where source_key='bad'));
select public.live_ok('ingest: item without a known language skipped', not exists(select 1 from public.live_items where source_key in ('nolang','notitle')));
select public.live_ok('ingest: new items wait for review (level B)', (select bool_and(status='review') from public.live_items where source_id='acju'));
select public.live_ok('ingest: title goes to its own language', (select title_ta is not null and title_en is null from public.live_items where source_key='wp:26679'));
select public.live_ok('ingest: source text kept private for the reviewer', (select source_text = 'The ACJU calls upon the public...' from public.live_items where source_key='wp:26689'));
select public.live_ok('ingest: health and ETag recorded, next check in an hour', (select etag='W/"1"' and fail_count=0 and next_check_at > now() + interval '55 minutes' from public.live_sources where id='acju'));
select public.live_ok('ingest: same items again change nothing',
  public.live_ingest('acju', '{"ok":true,"items":[{"key":"wp:26689","url":"https://www.acju.lk/x-en/","lang":"en","title":"ACJU calls for Du''a amid floods","text":"The ACJU calls upon the public...","published_at":"2026-12-08T09:50:54Z"}]}') = '{"source":"acju","ok":true,"new":0,"changed":0}');
select public.live_ok('ingest: changed text counted as a change',
  (public.live_ingest('acju', '{"ok":true,"items":[{"key":"wp:26689","url":"https://www.acju.lk/x-en/","lang":"en","title":"ACJU calls for Du''a amid floods (updated)","text":"Updated.","published_at":"2026-12-08T09:50:54Z"}]}')->>'changed')='1');
select public.live_ok('ingest: changed text updates a review item', (select title_en like '%(updated)' and source_text='Updated.' from public.live_items where source_key='wp:26689'));
select public.live_ok('ingest: failure reported', (public.live_ingest('mrca','{"ok":false,"error":"HTTP 503"}')->>'ok')='false');
select public.live_ok('ingest: failure backs off (doubles the interval) and records the error',
  (select fail_count=1 and last_error='HTTP 503' and next_check_at > now() + interval '355 minutes' and next_check_at < now() + interval '365 minutes' from public.live_sources where id='mrca'));
select public.live_fail('ingest: more than 60 items refused',$q$select public.live_ingest('acju', jsonb_build_object('ok',true,'items',(select jsonb_agg(jsonb_build_object('key','k'||g,'lang','en','title','t')) from generate_series(1,61) g)))$q$);
select public.live_fail('ingest: unknown source refused',$q$select public.live_ingest('nope','{"ok":true,"items":[]}')$q$);
select public.live_ok('feed still empty: nothing published yet', jsonb_array_length(public.live_feed_public()->'items') = 0);
reset role;

-- level A publishes straight away
update public.live_sources set level='A' where id='slbfe';
set role service_role;
select public.live_ingest('slbfe','{"ok":true,"items":[{"key":"wp:1","url":"https://www.slbfe.lk/a/","lang":"en","title":"Job vacancies in Japan","published_at":"2026-12-09T05:00:00Z","category":"jobs"}]}');
select public.live_ok('level A source publishes automatically', jsonb_array_length(public.live_feed_public()->'items') = 1);
select public.live_ok('public row is compact and has no private fields',
  (select x->'t'->>'en'='Job vacancies in Japan' and x->>'c'='jobs' and x->>'src'='Sri Lanka Bureau of Foreign Employment' and not (x ? 'source_text') and not (x ? 'hash') and not (x ? 'status')
   from jsonb_array_elements(public.live_feed_public()->'items') x));
reset role;
update public.live_sources set level='B' where id='slbfe';

-- HAC digest from our own mirror
delete from public.hac_changes;
insert into public.hac_sync_runs(accepted) values (true);
insert into public.hac_brands(slug,name,status,source_url) values ('aaa','AAA','certified','https://www.hac.lk/en/brand/aaa'),('bbb','BBB','cancelled','https://www.hac.lk/en/brand/bbb');
insert into public.hac_changes(run_id,brand_slug,change_type,old_value,new_value) values
 ((select max(id) from public.hac_sync_runs),'aaa','added',null,'{"status":"certified","name":"AAA"}'),
 ((select max(id) from public.hac_sync_runs),'bbb','status','"certified"','"cancelled"');
set role service_role;
select public.live_ok('HAC digest makes one item for the day', (public.live_hac_digest()->>'made')='1');
select public.live_ok('HAC digest is idempotent', (public.live_hac_digest()->>'made')='0');
select public.live_ok('HAC digest item is never dated in the future (v59)', not exists (select 1 from public.live_items where source_id = 'hac' and published_at > now()));
reset role;
select public.live_ok('HAC digest has all three languages, counts and names, waits for review',
  (select title_en='HAC halal list update: 1 added, 1 cancelled by HAC' and title_ta like 'HAC ஹலால்%' and title_si like 'HAC හලාල්%'
          and summary_en like 'AAA, BBB.%' and status='review' and category='halal' and level='C'
   from public.live_items where source_id='hac'));

-- ---------- administrator ----------
set role authenticated;
select set_config('test.uid','11111111-1111-1111-1111-111111111111',false), set_config('test.jwt','{"aal":"aal2"}',false);
select public.live_ok('review list shows the waiting items with source name', (select count(*)=4 and bool_and(x ? 'source_name') from jsonb_array_elements(public.live_admin_list('review')) x));
select public.live_fail('publish with a stale version refused',$q$select public.live_admin_save((select (x->>'id')::bigint from jsonb_array_elements(public.live_admin_list('review')) x where x->>'source_key'='wp:26689'),99,null,'publish')$q$);
select public.live_fail('unknown field refused',$q$select public.live_admin_save(1,1,'{"status":"published"}','save')$q$);
select public.live_fail('bad district refused',$q$select public.live_admin_create('{"title_en":"x","districts":["atlantis"]}',false)$q$);
select public.live_fail('bad category refused',$q$select public.live_admin_create('{"title_en":"x","category":"gossip"}',false)$q$);
select public.live_fail('title over 200 characters refused',$q$select public.live_admin_create(jsonb_build_object('title_en',repeat('x',201)),false)$q$);
select public.live_fail('non-https link refused',$q$select public.live_admin_create('{"title_en":"x","source_url":"http://example.com"}',false)$q$);
select public.live_fail('item without a title cannot be created',$q$select public.live_admin_create('{"summary_en":"x"}',true)$q$);
reset role;
select id as en_id, version as en_v from public.live_items where source_key='wp:26689' \gset
select id as ta_id from public.live_items where source_key='wp:26679' \gset
set role authenticated;
select public.live_ok('merge copies the Tamil version into the English item',
  (public.live_admin_merge(:en_id, :ta_id)->>'id')::bigint = :en_id);
reset role;
select public.live_ok('merged item has both languages; the other is rejected',
  (select title_en is not null and title_ta is not null from public.live_items where id=:en_id)
  and (select status='rejected' from public.live_items where id=:ta_id));
select version as en_v from public.live_items where id=:en_id \gset
set role authenticated;
select public.live_ok('publish with a summary, districts and an expiry',
  (public.live_admin_save(:en_id, :en_v, '{"summary_en":"ACJU asks everyone to make Du''a for those affected by the floods.","districts":["kandy","colombo"],"expires_at":"2099-01-01T00:00:00Z","category":"official"}','publish')->>'status')='published');
reset role;
set role anon;
select public.live_ok('published item is in the public feed with both languages',
  (select x->'t' ? 'en' and x->'t' ? 'ta' and x->'d' = '["colombo","kandy"]' from jsonb_array_elements(public.live_feed_public()->'items') x where (x->>'id')::bigint=:en_id));
select public.live_ok('single item readable for a shared link', public.live_item_public(:en_id)->>'id' = :'en_id');
select public.live_ok('unpublished item not readable by link', public.live_item_public(:ta_id) is null);
reset role;
select version as en_v from public.live_items where id=:en_id \gset
set role authenticated;
select public.live_admin_save(:en_id, :en_v, null, 'pin');
select public.live_ok('manual item can be published straight away', (public.live_admin_create('{"title_en":"Jumu''ah time change at Town Masjid","summary_en":"From this Friday, 12:30.","category":"local","districts":["kandy"]}',true)->>'id') is not null);
reset role;
set role anon;
select public.live_ok('pinned item comes first', (public.live_feed_public()->'items'->0->>'id')::bigint = :en_id and public.live_feed_public()->'items'->0->>'p' = '1');
reset role;

-- reports, through the service role
set role service_role;
select public.live_ok('a reader can report a published item', public.live_report(:en_id,'outdated',repeat('a',64)) = '{"saved":true}');
select public.live_ok('the same device reporting again is not counted twice', public.live_report(:en_id,'wrong',repeat('a',64)) = '{"saved":false}');
select public.live_fail('report on an unpublished item refused',$q$select public.live_report((select id from public.live_items where status='rejected' limit 1),'wrong',repeat('b',64))$q$);
select public.live_fail('bad reason refused',$q$select public.live_report((select id from public.live_items where status='published' limit 1),'spam!',repeat('b',64))$q$);
reset role;
set role authenticated;
select public.live_ok('reported view lists the item with its report count', (select (x->>'reports')::int=1 from jsonb_array_elements(public.live_admin_list('reported')) x where (x->>'id')::bigint=:en_id));
reset role;
select version as en_v from public.live_items where id=:en_id \gset
set role authenticated;
select public.live_admin_save(:en_id, :en_v, null, 'seen');
select public.live_ok('"seen" handles the reports', jsonb_array_length(public.live_admin_list('reported')) = 0);
reset role;

-- a published item whose source changes is flagged, not silently changed
set role service_role;
select public.live_ingest('acju','{"ok":true,"items":[{"key":"wp:26689","url":"https://www.acju.lk/x-en/","lang":"en","title":"Totally different title","text":"New text","published_at":"2026-12-08T09:50:54Z"}]}');
reset role;
select public.live_ok('published item: source change flagged, public text unchanged', (select source_changed and title_en like 'ACJU calls%' from public.live_items where id=:en_id));

-- withdraw, expiry
select version as en_v from public.live_items where id=:en_id \gset
set role authenticated;
select public.live_admin_save(:en_id, :en_v, null, 'withdraw');
reset role;
set role anon;
select public.live_ok('withdrawn item leaves the feed and its link', not exists(select 1 from jsonb_array_elements(public.live_feed_public()->'items') x where (x->>'id')::bigint=:en_id) and public.live_item_public(:en_id) is null);
reset role;
update public.live_items set expires_at = now() - interval '1 hour' where source_id='manual';
select id as man_id from public.live_items where source_id='manual' \gset
set role anon;
select public.live_ok('expired item leaves the feed but stays readable by link',
  not exists(select 1 from jsonb_array_elements(public.live_feed_public()->'items') x where x->>'c'='local')
  and public.live_item_public(:man_id) ? 'ex');
reset role;

-- sources
set role authenticated;
select public.live_ok('source list shows health and waiting counts', (select x->>'last_error'='HTTP 503' and (x->>'fail_count')::int=1 from jsonb_array_elements(public.live_admin_sources()) x where x->>'id'='mrca'));
select public.live_fail('bad level refused',$q$select public.live_admin_source_set('mrca',true,'Z',60)$q$);
select public.live_fail('interval under 5 minutes refused',$q$select public.live_admin_source_set('mrca',true,'B',1)$q$);
select public.live_admin_source_set('mrca',false,'B',180);
reset role;
set role service_role;
select public.live_ok('a switched-off source is not collected', not exists(select 1 from jsonb_array_elements(public.live_sources_due(20)) x where x->>'id'='mrca'));
reset role;
select public.live_ok('every administrator action is audited', (select count(*)>=7 and bool_and(actor_id='11111111-1111-1111-1111-111111111111') from private.live_audit));
select public.live_ok('audit keeps before and after of a publish', exists(select 1 from private.live_audit where action='publish' and before_value->>'status'='review' and after_value->>'status'='published'));

alter role service_role nobypassrls;
select name, case when ok then 'PASS' else 'FAIL' end from public.live_results order by id;
