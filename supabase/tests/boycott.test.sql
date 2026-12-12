-- Boycott scanner data (v56). Run after 20261212090000_boycott.sql (uses the LIVE test helpers live_ok/live_results).
\set ON_ERROR_STOP 0
truncate public.live_results;

select public.live_ok('anon cannot read the tables directly',
  not has_table_privilege('anon', 'public.bc_listings', 'select') and not has_table_privilege('anon', 'public.bc_links', 'select')
  and not has_table_privilege('authenticated', 'public.bc_entities', 'select'));
select public.live_ok('anon cannot write', not has_table_privilege('anon', 'public.bc_listings', 'insert') and not has_table_privilege('anon', 'public.bc_sources', 'update'));

set role anon;
select public.live_ok('anon reads the public snapshot', (public.bc_public()->>'format')::int = 1);
select public.live_ok('snapshot has the seeded listings', jsonb_array_length(public.bc_public()->'listings') >= 27);
select public.live_ok('every listing names a known source',
  not exists (select 1 from jsonb_array_elements(public.bc_public()->'listings') l
    where not exists (select 1 from jsonb_array_elements(public.bc_public()->'sources') s where s->>'key' = l->>'source')));
select public.live_ok('every link has an https evidence url',
  not exists (select 1 from jsonb_array_elements(public.bc_public()->'links') k where k->>'evidence_url' not like 'https://%'));
select public.live_ok('Coca-Cola is a grassroots target BDS supports',
  exists (select 1 from jsonb_array_elements(public.bc_public()->'listings') l where l->>'entity' = 'coca-cola' and l->>'level' = 'bds_organic'));
select public.live_ok('Sprite links to Coca-Cola with evidence',
  exists (select 1 from jsonb_array_elements(public.bc_public()->'links') k where k->>'child' = 'sprite' and k->>'parent' = 'coca-cola'));
reset role;

-- Pending and withdrawn rows stay out of the public snapshot.
insert into public.bc_entities(key, name, kind) values ('test-brand', 'Test Brand', 'brand');
insert into public.bc_listings(entity_key, source_key, level, reason, checked_on, status)
  values ('test-brand', 'bds_guide', 'bds_consumer', 'A pending listing that must not be public yet.', '2026-12-12', 'pending');
select public.live_ok('pending listing is not public',
  not exists (select 1 from jsonb_array_elements(public.bc_public()->'listings') l where l->>'entity' = 'test-brand'));

-- Bad data is refused.
do $$begin insert into public.bc_links(child_key, parent_key, relation, evidence_url, checked_on) values ('sprite', 'coca-cola', 'franchise_of', 'http://insecure.example', '2026-12-12');
  perform public.live_ok('http evidence is refused', false);
exception when check_violation then perform public.live_ok('http evidence is refused', true); end$$;
do $$begin insert into public.bc_links(child_key, parent_key, relation, evidence_url, checked_on) values ('sprite', 'sprite', 'owned_by', 'https://example.com', '2026-12-12');
  perform public.live_ok('a brand cannot own itself', false);
exception when check_violation then perform public.live_ok('a brand cannot own itself', true); end$$;
do $$begin insert into public.bc_listings(entity_key, source_key, level, reason, checked_on) values ('sprite', 'bds_guide', 'made_up_level', 'A level that no source uses at all.', '2026-12-12');
  perform public.live_ok('unknown levels are refused', false);
exception when check_violation then perform public.live_ok('unknown levels are refused', true); end$$;

-- A change of level or status moves changed_at (the app uses it for "status changed" notices).
update public.bc_listings set updated_at = '2020-01-01' where entity_key = 'coca-cola';
update public.bc_listings set reason = reason where entity_key = 'coca-cola';
select public.live_ok('an edit that changes nothing keeps changed_at', (select updated_at from public.bc_listings where entity_key = 'coca-cola') = '2020-01-01');
update public.bc_listings set status = 'withdrawn' where entity_key = 'coca-cola';
select public.live_ok('a status change moves changed_at', (select updated_at from public.bc_listings where entity_key = 'coca-cola') > now() - interval '1 minute');
select public.live_ok('withdrawn listing leaves the snapshot',
  not exists (select 1 from jsonb_array_elements(public.bc_public()->'listings') l where l->>'entity' = 'coca-cola'));
update public.bc_listings set status = 'published' where entity_key = 'coca-cola';
delete from public.bc_entities where key = 'test-brand';

select name, case when ok then 'PASS' else 'FAIL' end from public.live_results order by id;
