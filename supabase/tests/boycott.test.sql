-- Boycott scanner data (v56). Run after 20261212063626_boycott.sql (uses the LIVE test helpers live_ok/live_results).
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

-- v57: reports and link checks.
select public.live_ok('reports and link checks are private', not has_table_privilege('anon', 'public.bc_reports', 'select')
  and not has_table_privilege('anon', 'public.bc_link_checks', 'select') and not has_function_privilege('anon', 'public.bc_report(text,text,text,text,text,text)', 'execute'));
select public.live_ok('a report is saved', (public.bc_report('missing', null, '4792000000001', 'Some Brand', 'Seen in Keells', repeat('a', 64))->>'saved')::boolean);
select public.live_ok('the same report twice is not saved again', not (public.bc_report('missing', null, '4792000000001', 'some brand', null, repeat('a', 64))->>'saved')::boolean);
select public.live_ok('a report on a known brand is saved', (public.bc_report('wrong', 'sprite', null, null, null, repeat('a', 64))->>'saved')::boolean);
do $$begin perform public.bc_report('missing', null, 'abc', null, null, repeat('a', 64)); perform public.live_ok('a bad barcode is refused', false);
exception when sqlstate '22023' then perform public.live_ok('a bad barcode is refused', true); end$$;
do $$begin perform public.bc_report('wrong', 'no-such-brand', null, null, null, repeat('a', 64)); perform public.live_ok('an unknown brand key is refused', false);
exception when no_data_found then perform public.live_ok('an unknown brand key is refused', true); end$$;
do $$declare i int; begin for i in 1..4 loop perform public.bc_report('other', null, null, 'Brand ' || i, null, repeat('a', 64)); end loop;
  perform public.live_ok('a sixth report in a day is refused', false);
exception when sqlstate '54000' then perform public.live_ok('a sixth report in a day is refused', true); end$$;
select public.live_ok('the link check lists every source and evidence link the first time',
  jsonb_array_length(public.bc_linkcheck_due()) = (select count(distinct u) from (select url u from public.bc_sources union select evidence_url from public.bc_links union select evidence_url from public.bc_operators) x));
select public.live_ok('link results are recorded', (public.bc_linkcheck_record((select jsonb_agg(jsonb_build_object('url', u, 'status', 200, 'ok', true)) from jsonb_array_elements_text(public.bc_linkcheck_due()) u))->>'saved')::int > 10);
select public.live_ok('no check is due again within the month', jsonb_array_length(public.bc_linkcheck_due()) = 0);
select public.live_ok('Sri Lanka operators for KFC and Pepsi are public',
  (select count(*) from jsonb_array_elements(public.bc_public()->'operators') o where o->>'entity' in ('kfc', 'pepsi')) = 2);

select name, case when ok then 'PASS' else 'FAIL' end from public.live_results order by id;
