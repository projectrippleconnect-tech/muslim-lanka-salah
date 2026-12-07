-- v37 masjid facilities: run after 20261207030000_masjid_facilities.sql. Prints name|PASS or name|FAIL.
\set ON_ERROR_STOP 0
create table if not exists public.fac_results(id serial, name text, ok boolean); grant all on public.fac_results, public.fac_results_id_seq to public;
create or replace function public.fac_fail(name text, sql text) returns void language plpgsql as $$
begin begin execute sql; insert into public.fac_results(name,ok) values(name,false); exception when others then insert into public.fac_results(name,ok) values(name,true); end; end $$;
grant execute on function public.fac_fail(text,text) to public;
\set dev1 '''aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set dev2 '''bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''

-- Public access
set role anon;
select public.fac_fail('anon cannot read suggestions',$q$select * from public.masjid_facility_suggestions$q$);
select public.fac_fail('anon cannot read pending view',$q$select * from public.masjid_facility_pending$q$);
select public.fac_fail('anon cannot insert suggestions',$q$insert into public.masjid_facility_suggestions(osm_key,mosque_name,facility,available,device_hash) values('way/1','x','ladies_prayer',true,repeat('a',64))$q$);
select public.fac_fail('anon cannot call suggest',$q$select public.masjid_facility_suggest('way/1','x','[{"facility":"ladies_prayer","available":true}]',repeat('a',64))$q$);
select public.fac_fail('anon cannot write facilities',$q$insert into public.masjid_facilities(osm_key,facility) values('way/1','ladies_prayer')$q$);
select count(*)=0 as ok from public.masjid_facilities \gset
reset role; insert into public.fac_results(name,ok) values('anon reads facilities (empty)',:'ok');
set role authenticated;
select public.fac_fail('authenticated cannot call suggest',$q$select public.masjid_facility_suggest('way/1','x','[{"facility":"ladies_prayer","available":true}]',repeat('a',64))$q$);
select public.fac_fail('authenticated cannot read suggestions',$q$select * from public.masjid_facility_suggestions$q$);
reset role;

-- Validation (as service_role)
set role service_role;
select public.fac_fail('bad osm key refused',$q$select public.masjid_facility_suggest('street/1','x','[{"facility":"ladies_prayer","available":true}]',repeat('a',64))$q$);
select public.fac_fail('unknown facility refused',$q$select public.masjid_facility_suggest('way/1','x','[{"facility":"pool","available":true}]',repeat('a',64))$q$);
select public.fac_fail('non-boolean refused',$q$select public.masjid_facility_suggest('way/1','x','[{"facility":"ladies_prayer","available":"yes"}]',repeat('a',64))$q$);
select public.fac_fail('extra key refused',$q$select public.masjid_facility_suggest('way/1','x','[{"facility":"ladies_prayer","available":true,"note":"hi"}]',repeat('a',64))$q$);
select public.fac_fail('duplicate facility refused',$q$select public.masjid_facility_suggest('way/1','x','[{"facility":"ladies_prayer","available":true},{"facility":"ladies_prayer","available":false}]',repeat('a',64))$q$);
select public.fac_fail('empty list refused',$q$select public.masjid_facility_suggest('way/1','x','[]',repeat('a',64))$q$);
select public.fac_fail('bad device hash refused',$q$select public.masjid_facility_suggest('way/1','x','[{"facility":"ladies_prayer","available":true}]','abc')$q$);
select public.fac_fail('empty name refused',$q$select public.masjid_facility_suggest('way/1','  ','[{"facility":"ladies_prayer","available":true}]',repeat('a',64))$q$);

-- Valid suggestions
select (public.masjid_facility_suggest('way/1','Jumma Masjid','[{"facility":"ladies_prayer","available":true},{"facility":"vehicle_parking","available":false}]',:dev1)->>'saved')='2' as ok \gset
reset role; insert into public.fac_results(name,ok) values('valid suggestion saved',:'ok'); set role service_role;
select (public.masjid_facility_suggest('way/1','Jumma Masjid','[{"facility":"vehicle_parking","available":true}]',:dev1)->>'saved')='1' as ok \gset
select public.masjid_facility_suggest('way/1','Jumma Masjid','[{"facility":"ladies_prayer","available":true}]',:dev2);
select public.masjid_facility_suggest('way/1','Jumma Masjid','[{"facility":"wheelchair_access","available":true}]',:dev2);
reset role;
select count(*)=1 and bool_and(available) as ok from public.masjid_facility_suggestions where device_hash=:dev1 and facility='vehicle_parking' \gset
insert into public.fac_results(name,ok) values('same phone replaces its own pending answer',:'ok');
select count(*)=0 as ok from public.masjid_facilities \gset
insert into public.fac_results(name,ok) values('nothing public before review',:'ok');
select reports=2 as ok from public.masjid_facility_pending where osm_key='way/1' and facility='ladies_prayer' and available \gset
insert into public.fac_results(name,ok) values('pending view groups reports',:'ok');

-- Review (owner in the dashboard = table owner)
update public.masjid_facility_suggestions set status='approved' where id=(select min(id) from public.masjid_facility_suggestions where facility='ladies_prayer');
select count(*)=1 as ok from public.masjid_facilities where osm_key='way/1' and facility='ladies_prayer' and available and source='community' \gset
insert into public.fac_results(name,ok) values('approve publishes the facility',:'ok');
select count(*)=0 as ok from public.masjid_facility_suggestions where facility='ladies_prayer' and status='pending' \gset
insert into public.fac_results(name,ok) values('approve also approves identical pending reports',:'ok');
select bool_and(reviewed_at is not null) as ok from public.masjid_facility_suggestions where status='approved' \gset
insert into public.fac_results(name,ok) values('review time recorded',:'ok');
update public.masjid_facility_suggestions set status='rejected' where facility='wheelchair_access';
select count(*)=0 as ok from public.masjid_facilities where facility='wheelchair_access' \gset
insert into public.fac_results(name,ok) values('reject publishes nothing',:'ok');
select public.fac_fail('reviewed row cannot be reopened',$q$update public.masjid_facility_suggestions set status='pending' where facility='wheelchair_access'$q$);
set role anon;
select count(*)=1 as ok from public.masjid_facilities where available \gset
reset role; insert into public.fac_results(name,ok) values('anon sees the approved facility',:'ok');
-- A later "no" answer, once approved, turns the icon off
set role service_role; select public.masjid_facility_suggest('way/1','Jumma Masjid','[{"facility":"ladies_prayer","available":false}]',:dev1); reset role;
update public.masjid_facility_suggestions set status='approved' where facility='ladies_prayer' and status='pending';
select not available as ok from public.masjid_facilities where osm_key='way/1' and facility='ladies_prayer' \gset
insert into public.fac_results(name,ok) values('approved "no" turns the icon off',:'ok');

-- Limits
set role service_role;
do $$begin for i in 1..10 loop perform public.masjid_facility_suggest('node/'||i,'M','[{"facility":"ladies_prayer","available":true},{"facility":"vehicle_parking","available":true},{"facility":"wheelchair_access","available":true},{"facility":"ladies_washroom","available":true}]',repeat('c',64)); end loop; end$$;
select public.fac_fail('per-phone daily limit',$q$select public.masjid_facility_suggest('node/99','M','[{"facility":"ladies_prayer","available":true},{"facility":"vehicle_parking","available":true},{"facility":"wheelchair_access","available":true},{"facility":"ladies_washroom","available":true}]',repeat('c',64))$q$);
reset role;
select name, case when ok then 'PASS' else 'FAIL' end from public.fac_results order by id;
