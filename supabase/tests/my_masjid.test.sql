-- v31 My Masjid. Prints "name|PASS" or "name|FAIL" rows. Run after the migration (scripts/db-test.sh).
create temp table r(id serial, name text, ok boolean);
grant all on r to service_role; grant usage on sequence r_id_seq to service_role;
create function pg_temp.fails(sql text) returns boolean language plpgsql as $$ begin execute sql; return false; exception when others then return true; end $$;
grant usage on schema public to service_role;
-- test only: let the checks below read the private tables directly while acting as the service role
alter role service_role bypassrls;  -- as on Supabase
grant usage on schema private to service_role; grant select on all tables in schema private to service_role;

-- hashes stand in for the SHA-256 of invite secrets
\set A '''aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set H '''bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''
\set B '''cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc'''
\set X '''dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd'''

-- privileges
insert into r(name,ok) values
 ('anon can read masjid_public', has_function_privilege('anon','public.masjid_public(text[])','execute')),
 ('anon cannot post', not has_function_privilege('anon','public.masjid_admin_post(text,text,text)','execute')),
 ('authenticated cannot post', not has_function_privilege('authenticated','public.masjid_admin_post(text,text,text)','execute')),
 ('anon cannot invite', not has_function_privilege('anon','public.masjid_owner_invite(text,text,text,text)','execute')),
 ('anon cannot report directly', not has_function_privilege('anon','public.masjid_report(uuid,text)','execute')),
 ('anon cannot read admin table', not has_table_privilege('anon','private.masjid_admins','select')),
 ('anon cannot read posts table', not has_table_privilege('anon','private.masjid_posts','select'));

set role service_role;
-- owner invites
select (public.masjid_owner_invite('way/450927535','Aatrankarai Mohaideen Jumma Mosque','Ahmed (trustee)',:A)->>'k')='way/450927535' as ok \gset
insert into r(name,ok) values('owner invite creates an admin', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_owner_invite('way/1','X','',$q$||:'X'||$q$)$q$) as ok \gset
insert into r(name,ok) values('invite needs a name', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_owner_invite('bad key','X','Y',$q$||:'X'||$q$)$q$) as ok \gset
insert into r(name,ok) values('invite needs a valid masjid key', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_owner_invite('way/2','X','Y','short')$q$) as ok \gset
insert into r(name,ok) values('invite needs a real hash', :'ok'); \unset ok
select public.masjid_owner_invite('node/77','Other Masjid','Bilal',:B) is not null as ok \gset
insert into r(name,ok) values('second masjid invited', :'ok'); \unset ok

-- admin
select (public.masjid_admin_whoami(:A)->>'role')='admin' as ok \gset
insert into r(name,ok) values('whoami with the right secret', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_admin_whoami($q$||:'X'||$q$)$q$) as ok \gset
insert into r(name,ok) values('whoami with an unknown secret refused', :'ok'); \unset ok
select (select last_used_at is not null from private.masjid_admins where token_hash=:A) as ok \gset
insert into r(name,ok) values('last used recorded', :'ok'); \unset ok
select (public.masjid_admin_post(:A,'jummah','  Jummah khutbah at 12:15 this week  ')->>'body')='Jummah khutbah at 12:15 this week' as ok \gset
insert into r(name,ok) values('post saved and trimmed', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_admin_post($q$||:'A'||$q$,'party','x')$q$) as ok \gset
insert into r(name,ok) values('unknown category refused', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_admin_post($q$||:'A'||$q$,'general','   ')$q$) as ok \gset
insert into r(name,ok) values('empty text refused', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_admin_post($q$||:'A'||$q$,'general',repeat('a',501))$q$) as ok \gset
insert into r(name,ok) values('over 500 characters refused', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_admin_post($q$||:'A'||$q$,'general','bad'||chr(7)||'bell')$q$) as ok \gset
insert into r(name,ok) values('control characters refused', :'ok'); \unset ok
select (public.masjid_admin_post(:A,'janazah','Janazah after Asr today')->>'exp')::timestamptz < now()+interval '4 days' as ok \gset
insert into r(name,ok) values('janazah expires within days', :'ok'); \unset ok
select public.masjid_admin_post(:A,'general','three'), public.masjid_admin_post(:A,'event','four'), public.masjid_admin_post(:A,'eid','five') \gset dummy_
select pg_temp.fails($q$select public.masjid_admin_post($q$||:'A'||$q$,'general','six')$q$) as ok \gset
insert into r(name,ok) values('sixth post in a day refused', :'ok'); \unset ok

-- times
select (public.masjid_admin_times(:A,'{"fajr":"05:00","isha":"19:30","jummah":null}')->>'fajr')='05:00' as ok \gset
insert into r(name,ok) values('times saved, nulls dropped', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_admin_times($q$||:'A'||$q$,'{"fajr":"25:00"}')$q$) as ok \gset
insert into r(name,ok) values('impossible time refused', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_admin_times($q$||:'A'||$q$,'{"breakfast":"07:00"}')$q$) as ok \gset
insert into r(name,ok) values('unknown prayer refused', :'ok'); \unset ok

-- helpers
select (public.masjid_admin_add_helper(:A,'Yusuf',:H)->>'label')='Yusuf' as ok \gset
insert into r(name,ok) values('admin adds a helper', :'ok'); \unset ok
select (public.masjid_admin_whoami(:H)->>'role')='helper' and (public.masjid_admin_whoami(:H)->>'k')='way/450927535' as ok \gset
insert into r(name,ok) values('helper belongs to the same masjid', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_admin_add_helper($q$||:'H'||$q$,'Z',$q$||:'X'||$q$)$q$) as ok \gset
insert into r(name,ok) values('helper cannot add helpers', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_admin_helpers($q$||:'H'||$q$)$q$) as ok \gset
insert into r(name,ok) values('helper cannot list helpers', :'ok'); \unset ok
select jsonb_array_length(public.masjid_admin_helpers(:A))=1 as ok \gset
insert into r(name,ok) values('admin lists helpers', :'ok'); \unset ok

-- isolation between masjids
select (select id from private.masjid_posts where osm_key='way/450927535' order by created_at limit 1) as post1 \gset
select public.masjid_admin_remove(:B,:'post1')=false as ok \gset
insert into r(name,ok) values('another masjid cannot remove our post', :'ok'); \unset ok
select (select id from private.masjid_admins where token_hash=:H) as helper1 \gset
select public.masjid_admin_revoke_helper(:B,:'helper1')=false as ok \gset
insert into r(name,ok) values('another masjid cannot revoke our helper', :'ok'); \unset ok

-- public read
select jsonb_array_length((public.masjid_public(array['way/450927535'])->0->'posts'))=5 as ok \gset
insert into r(name,ok) values('public read shows the latest 5 live posts', :'ok'); \unset ok
select (public.masjid_public(array['way/450927535'])->0->'times'->>'isha')='19:30' as ok \gset
insert into r(name,ok) values('public read shows times', :'ok'); \unset ok
select (public.masjid_public(array['way/450927535'])->0->>'active')::boolean and not (public.masjid_public(array['node/1'])->0->>'active')::boolean as ok \gset
insert into r(name,ok) values('active only where an admin exists', :'ok'); \unset ok
select jsonb_array_length(public.masjid_public(array['nonsense','way/450927535']))=1 as ok \gset
insert into r(name,ok) values('bad keys skipped', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_public(array_fill('node/1'::text,array[21]))$q$) as ok \gset
insert into r(name,ok) values('more than 20 masjids refused', :'ok'); \unset ok
select not (public.masjid_public(array['way/450927535'])::text like '%author%' or public.masjid_public(array['way/450927535'])::text like '%token%') as ok \gset
insert into r(name,ok) values('public read never shows authors or secrets', :'ok'); \unset ok

-- remove, reports, owner hide
select public.masjid_admin_remove(:A,:'post1') as ok \gset
insert into r(name,ok) values('admin removes own post', :'ok'); \unset ok
select not (public.masjid_public(array['way/450927535'])::text like '%'||:'post1'||'%') as ok \gset
insert into r(name,ok) values('removed post gone from public read', :'ok'); \unset ok
select (select id from private.masjid_posts where osm_key='way/450927535' and removed_at is null order by created_at desc limit 1) as post2 \gset
select public.masjid_report(:'post2','wrong'), public.masjid_report(:'post2','spam') \gset dummy_
select (select hidden_at is null from private.masjid_posts where id=:'post2') as ok \gset
insert into r(name,ok) values('two reports do not hide', :'ok'); \unset ok
select public.masjid_report(:'post2','offensive') \gset dummy_
select (select hidden_reason='reports' from private.masjid_posts where id=:'post2') as ok \gset
insert into r(name,ok) values('third report hides the post', :'ok'); \unset ok
select not (public.masjid_public(array['way/450927535'])::text like '%'||:'post2'||'%') as ok \gset
insert into r(name,ok) values('hidden post gone from public read', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_report($q$||quote_literal(:'post2')||$q$,'because')$q$) as ok \gset
insert into r(name,ok) values('unknown report reason refused', :'ok'); \unset ok
select (public.masjid_owner_overview()->'posts'->0->>'id')=:'post2' as ok \gset
insert into r(name,ok) values('owner overview lists reported posts first', :'ok'); \unset ok
select public.masjid_owner_hide(:'post2',false) \gset dummy_
select (select hidden_at is null and report_count=0 from private.masjid_posts where id=:'post2') as ok \gset
insert into r(name,ok) values('owner can show it again', :'ok'); \unset ok

-- revoke
select (select id from private.masjid_admins where token_hash=:A) as admin1 \gset
select public.masjid_owner_revoke(:'admin1') as ok \gset
insert into r(name,ok) values('owner revokes an admin', :'ok'); \unset ok
select pg_temp.fails($q$select public.masjid_admin_post($q$||:'A'||$q$,'general','after revoke')$q$) as ok \gset
insert into r(name,ok) values('revoked link cannot post', :'ok'); \unset ok
select jsonb_array_length(public.masjid_owner_overview()->'admins')=2 as ok \gset
insert into r(name,ok) values('overview lists active admins only', :'ok'); \unset ok
reset role;

select name, case when ok then 'PASS' else 'FAIL' end from r order by id;
