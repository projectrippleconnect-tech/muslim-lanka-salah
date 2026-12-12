-- v60 masjid additions: run after 20261212190000_masjid_additions.sql. Prints name|PASS or name|FAIL.
\set ON_ERROR_STOP 0
create table if not exists public.add_results(id serial, name text, ok boolean); grant all on public.add_results, public.add_results_id_seq to public;
create or replace function public.add_fail(name text, sql text) returns void language plpgsql as $$
begin begin execute sql; insert into public.add_results(name,ok) values(name,false); exception when others then insert into public.add_results(name,ok) values(name,true); end; end $$;
grant execute on function public.add_fail(text,text) to public;

-- Public access
set role anon;
select public.add_fail('anon cannot read queue table',$q$select * from public.masjid_additions$q$);
select public.add_fail('anon cannot suggest',$q$select public.masjid_addition_suggest('Al Falah Masjid',7.21,80.58,10,repeat('a',64))$q$);
select public.add_fail('anon cannot write community list',$q$insert into public.masjid_community(name,lat,lon) values('x y',7.2,80.5)$q$);
select public.add_fail('anon cannot read queue',$q$select public.masjid_addition_queue()$q$);
select public.add_fail('anon cannot review',$q$select public.masjid_addition_review(1,'approve')$q$);
select count(*)=0 as ok from public.masjid_community \gset
reset role; insert into public.add_results(name,ok) values('anon reads community list',:'ok');
set role authenticated;
select public.add_fail('authenticated cannot suggest directly',$q$select public.masjid_addition_suggest('Al Falah Masjid',7.21,80.58,10,repeat('a',64))$q$);
select public.add_fail('authenticated cannot read queue table',$q$select * from public.masjid_additions$q$);
reset role;

-- Validation (service role, as the Edge Function)
set role service_role;
select public.add_fail('outside Sri Lanka refused',$q$select public.masjid_addition_suggest('Some Masjid',13.0,80.2,10,repeat('a',64))$q$);
select public.add_fail('poor accuracy refused',$q$select public.masjid_addition_suggest('Some Masjid',7.21,80.58,120,repeat('a',64))$q$);
select public.add_fail('empty name refused',$q$select public.masjid_addition_suggest('  ',7.21,80.58,10,repeat('a',64))$q$);
select public.add_fail('bad device hash refused',$q$select public.masjid_addition_suggest('Some Masjid',7.21,80.58,10,'abc')$q$);
select public.masjid_addition_suggest('Al Falah  Masjid',7.2100,80.5800,12,repeat('a',64));
select public.masjid_addition_suggest('Al Falah Masjid Daulagala',7.21005,80.58005,8,repeat('a',64)); -- same phone, ~7 m: replaces
select public.masjid_addition_suggest('Al-Falah Mosque',7.21010,80.58010,15,repeat('b',64));          -- other phone, ~15 m
select public.masjid_addition_suggest('Rahmaniyah Jumma Masjid',7.2200,80.5900,10,repeat('b',64));   -- elsewhere
reset role;
select count(*)=3 and bool_and(status='pending') as ok from public.masjid_additions \gset
insert into public.add_results(name,ok) values('same phone nearby replaces its own pending one',:'ok');
select name='Al Falah Masjid Daulagala' and accuracy_m=8 as ok from public.masjid_additions where device_hash=repeat('a',64) \gset
insert into public.add_results(name,ok) values('name spaces tidied and newest kept',:'ok');

-- Daily limit per phone
set role service_role;
select public.masjid_addition_suggest('M1 Masjid',7.30,80.60,10,repeat('c',64));
select public.masjid_addition_suggest('M2 Masjid',7.31,80.60,10,repeat('c',64));
select public.masjid_addition_suggest('M3 Masjid',7.32,80.60,10,repeat('c',64));
select public.masjid_addition_suggest('M4 Masjid',7.33,80.60,10,repeat('c',64));
select public.masjid_addition_suggest('M5 Masjid',7.34,80.60,10,repeat('c',64));
select public.add_fail('sixth in a day refused',$q$select public.masjid_addition_suggest('M6 Masjid',7.35,80.60,10,repeat('c',64))$q$);
reset role;

-- Who may review
set role authenticated;
select set_config('test.uid','22222222-2222-2222-2222-222222222222',false), set_config('test.jwt','{"aal":"aal2"}',false);
select public.add_fail('reviewer (not administrator) cannot read queue',$q$select public.masjid_addition_queue()$q$);
select set_config('test.uid','11111111-1111-1111-1111-111111111111',false), set_config('test.jwt','{"aal":"aal1"}',false);
select public.add_fail('administrator without MFA cannot review',$q$select public.masjid_addition_review(1,'approve')$q$);
select set_config('test.jwt','{"aal":"aal2"}',false);

select jsonb_array_length(public.masjid_addition_queue())=8 as ok \gset
reset role; insert into public.add_results(name,ok) values('queue lists every pending addition',:'ok'); set role authenticated;
select (q->>'others_nearby')::int=1 as ok from jsonb_array_elements(public.masjid_addition_queue()) q where q->>'name'='Al Falah Masjid Daulagala' \gset
reset role; insert into public.add_results(name,ok) values('queue shows other phones nearby',:'ok'); set role authenticated;

select public.add_fail('bad decision refused',$q$select public.masjid_addition_review(1,'maybe')$q$);
select (q->>'id')::bigint as falah from jsonb_array_elements(public.masjid_addition_queue()) q where q->>'name'='Al Falah Masjid Daulagala' \gset
select public.masjid_addition_review(:falah,'approve','Al Falah Jumma Masjid')->>'merged'='1' as ok \gset
reset role; insert into public.add_results(name,ok) values('approve merges the other report nearby',:'ok');
select count(*)=1 and min(name)='Al Falah Jumma Masjid' as ok from public.masjid_community \gset
insert into public.add_results(name,ok) values('approved masjid published with corrected name',:'ok');
select count(*)=1 as ok from private.masjid_addition_review_audit where decision='approve' \gset
insert into public.add_results(name,ok) values('review audited',:'ok');
set role authenticated;
select public.add_fail('cannot review twice',$q$select public.masjid_addition_review((select min(addition_id) from private.masjid_addition_review_audit),'reject')$q$);
select q->'approved_nearby'='null'::jsonb as ok from jsonb_array_elements(public.masjid_addition_queue()) q where q->>'name'='Rahmaniyah Jumma Masjid' \gset
reset role; insert into public.add_results(name,ok) values('nothing approved near an unrelated one',:'ok'); set role authenticated;
select (q->>'id')::bigint as rah from jsonb_array_elements(public.masjid_addition_queue()) q where q->>'name'='Rahmaniyah Jumma Masjid' \gset
select public.masjid_addition_review(:rah,'reject')->>'decision'='reject' as ok \gset
reset role; insert into public.add_results(name,ok) values('reject works',:'ok');
select count(*)=1 as ok from public.masjid_community \gset
insert into public.add_results(name,ok) values('rejected one not published',:'ok');
set role anon;
select count(*)=1 as ok from public.masjid_community \gset
reset role; insert into public.add_results(name,ok) values('anon sees the approved masjid',:'ok');

select name, case when ok then 'PASS' else 'FAIL' end from public.add_results order by id;
