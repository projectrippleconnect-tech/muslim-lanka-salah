\set ON_ERROR_STOP 0
create table public.results(id serial, name text, ok boolean); grant all on public.results, public.results_id_seq to public;
create or replace function public.expect_fail(name text, sql text) returns void language plpgsql as $$
begin begin execute sql; insert into public.results(name,ok) values(name,false); exception when others then insert into public.results(name,ok) values(name,true); end; end $$;
-- 1 anon can read all three defaults
set role anon; select count(*)>=3 as anon_reads from public.app_settings \gset
reset role; insert into public.results(name,ok) values('anon reads the defaults', :'anon_reads');
-- 2 anon cannot write directly or call the function
set role anon; select public.expect_fail('anon cannot update table',$q$update public.app_settings set value='{}' where key='discover'$q$);
select public.expect_fail('anon cannot call settings_save',$q$select public.settings_save('discover','{"enabled":false}',1,'turn off')$q$); reset role;
-- 3 reviewer (not admin) with MFA is refused
set role authenticated; select set_config('test.uid','22222222-2222-2222-2222-222222222222',false), set_config('test.jwt','{"aal":"aal2"}',false);
select public.expect_fail('reviewer refused',$q$select public.settings_save('discover','{"enabled":false}',1,'turn off')$q$);
-- 4 admin without MFA refused
select set_config('test.uid','11111111-1111-1111-1111-111111111111',false), set_config('test.jwt','{"aal":"aal1"}',false);
select public.expect_fail('admin without MFA refused',$q$select public.settings_save('discover','{"enabled":false}',1,'turn off')$q$);
-- 5 admin with MFA: invalid values refused
select set_config('test.jwt','{"aal":"aal2"}',false);
select public.expect_fail('authenticated cannot update table directly',$q$update public.app_settings set value='{"enabled":false}' where key='discover'$q$);
select public.expect_fail('short reason refused',$q$select public.settings_save('discover','{"enabled":false}',1,'no')$q$);
select public.expect_fail('extra key refused',$q$select public.settings_save('discover','{"enabled":false,"x":1}',1,'turn off now')$q$);
select public.expect_fail('hijri offset 3 refused',$q$select public.settings_save('hijri','{"enabled":true,"offset_days":3}',1,'moon sighting')$q$);
select public.expect_fail('hijri offset 1.5 refused',$q$select public.settings_save('hijri','{"enabled":true,"offset_days":1.5}',1,'moon sighting')$q$);
select public.expect_fail('announcement unknown lang refused',$q$select public.settings_save('announcement','{"enabled":true,"level":"info","text":{"fr":"x"},"expires_at":null}',1,'notice text')$q$);
select public.expect_fail('announcement >280 chars refused',$q$select public.settings_save('announcement',jsonb_build_object('enabled',true,'level','info','text',jsonb_build_object('en',repeat('a',281)),'expires_at',null),1,'notice text')$q$);
select public.expect_fail('announcement bad date refused',$q$select public.settings_save('announcement','{"enabled":true,"level":"info","text":{"en":"x"},"expires_at":"not a date"}',1,'notice text')$q$);
select public.expect_fail('unknown key refused',$q$select public.settings_save('theme','{"enabled":true}',1,'new thing')$q$);
-- 6 valid saves succeed, bump version, and are audited; stale version refused
select (public.settings_save('hijri','{"enabled":true,"offset_days":-1}',1,'ACJU moon sighting notice')->>'version')='2' as v2 \gset
insert into public.results(name,ok) values('valid hijri save bumps version', :'v2');
select public.expect_fail('stale version refused',$q$select public.settings_save('hijri','{"enabled":true,"offset_days":0}',1,'second edit')$q$);
select (public.settings_save('announcement','{"enabled":true,"level":"important","text":{"en":"Eid tomorrow","ta":"நாளை பெருநாள்","si":"හෙට ඊද්"},"expires_at":"2027-03-12T00:00:00+05:30"}',1,'ACJU announcement')->>'version')='2' as a2 \gset
insert into public.results(name,ok) values('valid announcement save', :'a2');
reset role;
select count(*)=2 as audited from private.app_settings_audit \gset
insert into public.results(name,ok) values('both saves audited', :'audited');
set role anon; select public.expect_fail('anon cannot read audit',$q$select * from private.app_settings_audit$q$); reset role;
select (value->>'offset_days')='-1' as persisted from public.app_settings where key='hijri' \gset
insert into public.results(name,ok) values('value persisted', :'persisted');
-- v27 photos switch (only when the v27 migration has been applied)
select exists(select 1 from public.app_settings where key='photos') as has_photos \gset
\if :has_photos
set role authenticated;
select public.expect_fail('photos: bad value refused',$q$select public.settings_save('photos','{"enabled":"no"}',1,'turn photos off')$q$);
select public.expect_fail('photos: extra field refused',$q$select public.settings_save('photos','{"enabled":false,"x":1}',1,'turn photos off')$q$);
select (public.settings_save('photos','{"enabled":false}',1,'turn photos off for now')->>'version')='2' as p2 \gset
insert into public.results(name,ok) values('photos: valid switch saved', :'p2');
reset role;
select public.expect_fail('photos: unknown key still refused by table',$q$insert into public.app_settings(key,value) values('theme','{}')$q$);
-- v30 fajr switch (only when the v30 migration has been applied)
select exists(select 1 from public.app_settings where key='fajr') as has_fajr \gset
\if :has_fajr
set role authenticated;
select public.expect_fail('fajr: bad value refused',$q$select public.settings_save('fajr','{"enabled":"no"}',1,'turn fajr off')$q$);
select public.expect_fail('fajr: extra field refused',$q$select public.settings_save('fajr','{"enabled":false,"x":1}',1,'turn fajr off')$q$);
select (public.settings_save('fajr','{"enabled":false}',1,'pause my fajr card')->>'version')='2' as f2 \gset
insert into public.results(name,ok) values('fajr: valid switch saved', :'f2');
reset role;
select (select value from public.app_settings where key='fajr')='{"enabled":false}'::jsonb as f3 \gset
insert into public.results(name,ok) values('fajr: value stored', :'f3');
\endif
\endif
select name, case when ok then 'PASS' else 'FAIL' end from results order by id;
select count(*) filter (where ok) as passed, count(*) as total from results;
