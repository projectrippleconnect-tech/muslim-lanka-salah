-- Tests for 20261206071551_hac_directory.sql. Prints "name|PASS" or "name|FAIL" lines.
\set ON_ERROR_STOP 0
create table if not exists public.hac_results(id serial, name text, ok boolean);
grant all on public.hac_results, public.hac_results_id_seq to public;
create or replace function public.hac_expect_fail(name text, sql text) returns void language plpgsql as $$
begin begin execute sql; insert into public.hac_results(name,ok) values(name,false); exception when others then insert into public.hac_results(name,ok) values(name,true); end; end $$;
create or replace function public.hac_ok(name text, ok boolean) returns void language sql as $$ insert into public.hac_results(name,ok) values(name, coalesce(ok,false)) $$;
grant usage on schema public to service_role;

-- Snapshot helper: n brands named b001.., all certified, brand b001 with two outlets.
create or replace function public.hac_snap(n int, complete boolean default false, override jsonb default '{}'::jsonb, missing jsonb default '[]'::jsonb) returns jsonb language sql as $$
  select jsonb_build_object('format',1,'discovery', case when complete then 'list' else 'seed' end,'complete',complete,
    'started_at','2026-12-06T21:00:00Z','finished_at','2026-12-06T21:30:00Z','missing',missing,
    'brands', (select jsonb_agg(coalesce(override->('b'||lpad(i::text,3,'0')),
        jsonb_build_object('slug','b'||lpad(i::text,3,'0'),'name','Brand '||i,'company','Co '||i,'status','certified','status_text','Halal Certified',
          'categories', jsonb_build_array(jsonb_build_object('type','consumer','slug', case when i%2=0 then 'biscuits' else 'tea' end,'name', case when i%2=0 then 'Biscuits' else 'Tea' end)),
          'excluded','[]'::jsonb,
          'outlets', case when i=1 then '[{"name":"Outlet A","address":"1 Galle Rd, Colombo","lat":6.9,"lng":79.85},{"name":"Outlet B","address":"Kandy","lat":7.29,"lng":80.63}]'::jsonb else '[]'::jsonb end))
      order by i) from generate_series(1,n) i));
$$;

-- 1 permissions
select public.hac_ok('anon cannot call hac_ingest', not has_function_privilege('anon','public.hac_ingest(jsonb,boolean)','execute'));
select public.hac_ok('authenticated cannot call hac_ingest', not has_function_privilege('authenticated','public.hac_ingest(jsonb,boolean)','execute'));
select public.hac_ok('anon can read the public directory', has_function_privilege('anon','public.hac_directory_public()','execute'));
set role anon;
select public.hac_expect_fail('anon cannot insert brands', $q$insert into public.hac_brands(slug,name,status,source_url) values('x','X','certified','https://www.hac.lk/en/brand/x')$q$);
select public.hac_expect_fail('anon cannot read sync runs', $q$select * from public.hac_sync_runs$q$);
reset role;

-- 2 malformed snapshots are refused outright
set role service_role;
select public.hac_expect_fail('wrong format refused', $q$select public.hac_ingest('{"format":2,"brands":[{"slug":"a","name":"A","status":"certified"}]}')$q$);
select public.hac_expect_fail('empty brands refused', $q$select public.hac_ingest('{"format":1,"brands":[]}')$q$);
select public.hac_expect_fail('bad slug refused', $q$select public.hac_ingest('{"format":1,"brands":[{"slug":"../x","name":"A","status":"certified"}]}')$q$);
select public.hac_expect_fail('status delisted cannot be sent', $q$select public.hac_ingest('{"format":1,"brands":[{"slug":"a","name":"A","status":"delisted"}]}')$q$);
select public.hac_expect_fail('duplicate slugs refused', $q$select public.hac_ingest('{"format":1,"brands":[{"slug":"a","name":"A","status":"certified"},{"slug":"a","name":"A","status":"certified"}]}')$q$);

-- 3 first ingest: everything added
select public.hac_ok('first ingest accepted', (public.hac_ingest(public.hac_snap(40, true))->>'ok')::boolean);
reset role;
select public.hac_ok('40 brands stored', (select count(*) from public.hac_brands) = 40);
select public.hac_ok('two outlets stored with pins', (select count(*) from public.hac_outlets where brand_slug='b001' and lat is not null) = 2);
select public.hac_ok('40 added changes', (select count(*) from public.hac_changes where change_type='added') = 40);

-- 4 an identical snapshot records no changes and keeps outlets
set role service_role;
select public.hac_ok('same snapshot: zero changes', (public.hac_ingest(public.hac_snap(40, true))->>'changes')::int = 0);
reset role;
select public.hac_ok('outlets unchanged after identical run', (select count(*) from public.hac_outlets where brand_slug='b001') = 2);

-- 5 one brand cancelled, one renamed, outlets changed, exclusion added
set role service_role;
select public.hac_ingest(public.hac_snap(40, true, jsonb_build_object(
  'b002', '{"slug":"b002","name":"Brand 2","status":"cancelled","categories":[{"type":"consumer","slug":"biscuits","name":"Biscuits"}],"outlets":[],"excluded":[]}'::jsonb,
  'b003', '{"slug":"b003","name":"Brand Three","company":"Co 3","status":"certified","categories":[{"type":"consumer","slug":"tea","name":"Tea"}],"outlets":[],"excluded":["Soft Drinks"]}'::jsonb,
  'b001', '{"slug":"b001","name":"Brand 1","company":"Co 1","status":"certified","categories":[{"type":"consumer","slug":"tea","name":"Tea"}],"outlets":[{"name":"Outlet A","address":"1 Galle Rd, Colombo","lat":6.9,"lng":79.85}],"excluded":[]}'::jsonb)));
reset role;
select public.hac_ok('cancellation recorded', exists(select 1 from public.hac_changes where brand_slug='b002' and change_type='status' and new_value = '"cancelled"'));
select public.hac_ok('cancelled status stored', (select status from public.hac_brands where slug='b002') = 'cancelled');
select public.hac_ok('rename recorded', exists(select 1 from public.hac_changes where brand_slug='b003' and change_type='renamed'));
select public.hac_ok('exclusion recorded', (select excluded from public.hac_brands where slug='b003') = array['Soft Drinks']);
select public.hac_ok('outlet change recorded', exists(select 1 from public.hac_changes where brand_slug='b001' and change_type='outlets' and new_value->>'count'='1'));
select public.hac_ok('outlets replaced', (select count(*) from public.hac_outlets where brand_slug='b001') = 1);

-- 6 safety: a complete snapshot far smaller than the mirror is refused and changes nothing
set role service_role;
select public.hac_ok('shrunken complete snapshot refused', not (public.hac_ingest(public.hac_snap(10, true))->>'ok')::boolean);
reset role;
select public.hac_ok('nothing delisted after refusal', (select count(*) from public.hac_brands where status='delisted') = 0);
select public.hac_ok('refusal logged as not accepted', exists(select 1 from public.hac_sync_runs where not accepted and note like 'refused%'));

-- 7 safety: mass loss of certified status (a parser break) is refused
set role service_role;
select public.hac_ok('mass status flip refused', not (public.hac_ingest(
  (select jsonb_set(public.hac_snap(40, true), '{brands}', (select jsonb_agg(jsonb_set(x, '{status}', '"unknown"')) from jsonb_array_elements(public.hac_snap(40, true)->'brands') x))))->>'ok')::boolean);
reset role;
select public.hac_ok('statuses untouched after refusal', (select count(*) from public.hac_brands where status='certified') = 39);

-- 8 a seed (incomplete) snapshot never delists brands it did not contain; a 404 does
set role service_role;
select public.hac_ok('small seed snapshot accepted', (public.hac_ingest(public.hac_snap(3, false, '{}'::jsonb, '["b040"]'::jsonb))->>'ok')::boolean);
reset role;
select public.hac_ok('only the 404 brand delisted', (select array_agg(slug) from public.hac_brands where status='delisted') = array['b040']);
-- (b002 came back as certified in this seed run, so that is a relisting-free status change)
select public.hac_ok('b002 status change back recorded', (select count(*) from public.hac_changes where brand_slug='b002' and change_type='status') = 2);

-- 9 a complete listing delists what it no longer contains; reappearing brand is "relisted"
set role service_role;
select public.hac_ok('complete 39 accepted', (public.hac_ingest(public.hac_snap(38, true))->>'ok')::boolean);
reset role;
select public.hac_ok('b039 delisted by complete listing', (select status from public.hac_brands where slug='b039') = 'delisted');
set role service_role;
select public.hac_ingest(public.hac_snap(40, true));
reset role;
select public.hac_ok('relisted recorded', exists(select 1 from public.hac_changes where brand_slug='b039' and change_type='relisted'));

-- 10 bad outlet pins are stored without a pin rather than rejected
set role service_role;
select public.hac_ingest(public.hac_snap(40, false, jsonb_build_object('b005', '{"slug":"b005","name":"Brand 5","status":"certified","categories":[],"outlets":[{"name":"Abroad","address":"Dubai","lat":25.2,"lng":55.3}],"excluded":[]}'::jsonb)));
reset role;
select public.hac_ok('out-of-country pin dropped', (select lat is null and lng is null from public.hac_outlets where brand_slug='b005'));

-- 11 public directory shape, as anon
set role anon;
select public.hac_directory_public() as d \gset
reset role;
select public.hac_ok('directory has 40 brands', jsonb_array_length((:'d')::jsonb->'brands') = 40);
select public.hac_ok('directory has synced_at', ((:'d')::jsonb->>'synced_at') is not null);
select public.hac_ok('directory outlet tuple', ((:'d')::jsonb->'brands'->0->'o'->0->>0) = 'Outlet A');
select public.hac_ok('directory categories map', ((:'d')::jsonb->'categories'->>'biscuits') = 'Biscuits');
select public.hac_ok('directory recent changes', jsonb_array_length((:'d')::jsonb->'changes') > 0);

select name || '|' || case when ok then 'PASS' else 'FAIL' end from public.hac_results order by id;
