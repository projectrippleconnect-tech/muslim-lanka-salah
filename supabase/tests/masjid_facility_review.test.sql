-- Owner review from the staff portal: run after 20261211000000_masjid_facility_review.sql. Prints name|PASS or name|FAIL.
\set ON_ERROR_STOP 0
create table if not exists public.rev_results(id serial, name text, ok boolean); grant all on public.rev_results, public.rev_results_id_seq to public;
create or replace function public.rev_fail(name text, sql text) returns void language plpgsql as $$
begin begin execute sql; insert into public.rev_results(name,ok) values(name,false); exception when others then insert into public.rev_results(name,ok) values(name,true); end; end $$;
grant execute on function public.rev_fail(text,text) to public;
delete from public.masjid_facility_suggestions; delete from public.masjid_facilities;

set role service_role;
select public.masjid_facility_suggest('way/9','Town Jumma Mosque','[{"facility":"ladies_prayer","available":true},{"facility":"vehicle_parking","available":false}]',repeat('a',64));
select public.masjid_facility_suggest('way/9','Town Jumma Mosque','[{"facility":"ladies_prayer","available":true},{"facility":"vehicle_parking","available":true}]',repeat('b',64));
select public.masjid_facility_suggest('way/9','Town Jumma Mosque','[{"facility":"ladies_prayer","available":false},{"facility":"wheelchair_access","available":true}]',repeat('c',64));
select public.masjid_facility_suggest('node/5','Other Masjid','[{"facility":"ladies_washroom","available":true}]',repeat('d',64));
reset role;

-- Who may review
set role anon;
select public.rev_fail('anon cannot read queue',$q$select public.facility_review_queue()$q$);
select public.rev_fail('anon cannot review',$q$select public.facility_review('way/9','ladies_prayer','yes')$q$);
select public.rev_fail('anon cannot read audit',$q$select * from private.masjid_facility_review_audit$q$);
reset role;
set role authenticated;
select set_config('test.uid','22222222-2222-2222-2222-222222222222',false), set_config('test.jwt','{"aal":"aal2"}',false);
select public.rev_fail('reviewer (not administrator) cannot read queue',$q$select public.facility_review_queue()$q$);
select public.rev_fail('reviewer cannot review',$q$select public.facility_review('way/9','ladies_prayer','yes')$q$);
select set_config('test.uid','11111111-1111-1111-1111-111111111111',false), set_config('test.jwt','{"aal":"aal1"}',false);
select public.rev_fail('administrator without MFA cannot read queue',$q$select public.facility_review_queue()$q$);
select public.rev_fail('administrator without MFA cannot review',$q$select public.facility_review('way/9','ladies_prayer','yes')$q$);
select set_config('test.uid','','false'), set_config('test.jwt','{"aal":"aal2"}',false);
select public.rev_fail('no user cannot review',$q$select public.facility_review('way/9','ladies_prayer','yes')$q$);
select set_config('test.uid','11111111-1111-1111-1111-111111111111',false), set_config('test.jwt','{"aal":"aal2"}',false);
select public.rev_fail('authenticated still cannot read suggestions table',$q$select * from public.masjid_facility_suggestions$q$);

-- Queue
select jsonb_array_length(public.facility_review_queue())=4 as ok \gset
reset role; insert into public.rev_results(name,ok) values('queue has one line per masjid + facility',:'ok'); set role authenticated;
select (q->>'yes')::int=2 and (q->>'no')::int=1 and q->>'mosque_name'='Town Jumma Mosque' and q->'published'='null'::jsonb as ok
 from jsonb_array_elements(public.facility_review_queue()) q where q->>'osm_key'='way/9' and q->>'facility'='ladies_prayer' \gset
reset role; insert into public.rev_results(name,ok) values('queue counts Yes and No',:'ok'); set role authenticated;

-- Validation
select public.rev_fail('bad decision refused',$q$select public.facility_review('way/9','ladies_prayer','maybe')$q$);
select public.rev_fail('bad facility refused',$q$select public.facility_review('way/9','pool','yes')$q$);
select public.rev_fail('bad osm key refused',$q$select public.facility_review('street/9','ladies_prayer','yes')$q$);
select public.rev_fail('nothing pending refused',$q$select public.facility_review('way/9','ladies_washroom','yes')$q$);

-- Publish Yes: 2 approved, the No rejected
select public.facility_review('way/9','ladies_prayer','yes')=jsonb_build_object('approved',2,'rejected',1) as ok \gset
reset role; insert into public.rev_results(name,ok) values('yes returns counts',:'ok');
select count(*)=1 as ok from public.masjid_facilities where osm_key='way/9' and facility='ladies_prayer' and available and source='community' \gset
insert into public.rev_results(name,ok) values('yes publishes the facility',:'ok');
select count(*) filter (where status='approved')=2 and count(*) filter (where status='rejected')=1 and count(*) filter (where status='pending')=0 as ok
 from public.masjid_facility_suggestions where osm_key='way/9' and facility='ladies_prayer' \gset
insert into public.rev_results(name,ok) values('yes approves matching, rejects the other answer',:'ok');

-- Publish No
set role authenticated;
select public.facility_review('way/9','vehicle_parking','no')=jsonb_build_object('approved',1,'rejected',1) as ok \gset
reset role; insert into public.rev_results(name,ok) values('no returns counts',:'ok');
select count(*)=1 as ok from public.masjid_facilities where osm_key='way/9' and facility='vehicle_parking' and not available \gset
insert into public.rev_results(name,ok) values('no publishes "not available"',:'ok');

-- Reject
set role authenticated;
select public.facility_review('way/9','wheelchair_access','reject')=jsonb_build_object('approved',0,'rejected',1) as ok \gset
reset role; insert into public.rev_results(name,ok) values('reject returns counts',:'ok');
select count(*)=0 as ok from public.masjid_facilities where facility='wheelchair_access' \gset
insert into public.rev_results(name,ok) values('reject publishes nothing',:'ok');

-- Owner decides against every report: published as the owner's answer
set role authenticated;
select public.facility_review('node/5','ladies_washroom','no')=jsonb_build_object('approved',0,'rejected',1) as ok \gset
reset role; insert into public.rev_results(name,ok) values('owner answer with no matching report',:'ok');
select count(*)=1 as ok from public.masjid_facilities where osm_key='node/5' and facility='ladies_washroom' and not available and source='owner' \gset
insert into public.rev_results(name,ok) values('owner answer published as owner',:'ok');

-- Queue empty, audit written, decided group cannot be reviewed twice
set role authenticated;
select public.facility_review_queue()='[]'::jsonb as ok \gset
reset role; insert into public.rev_results(name,ok) values('queue empty after review',:'ok');
set role authenticated;
select public.rev_fail('decided group cannot be reviewed again',$q$select public.facility_review('way/9','ladies_prayer','no')$q$);
reset role;
select count(*)=4 and bool_and(actor_id='11111111-1111-1111-1111-111111111111') as ok from private.masjid_facility_review_audit \gset
insert into public.rev_results(name,ok) values('every review audited with the reviewer',:'ok');

select name, case when ok then 'PASS' else 'FAIL' end from public.rev_results order by id;
