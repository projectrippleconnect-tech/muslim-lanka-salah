-- Tests for 20261207010000_qa_index.sql. Prints "name|PASS" or "name|FAIL" lines.
\set ON_ERROR_STOP 0
create table if not exists public.qa_results(id serial, name text, ok boolean);
grant all on public.qa_results, public.qa_results_id_seq to public;
create or replace function public.qa_expect_fail(name text, sql text) returns void language plpgsql as $$
begin begin execute sql; insert into public.qa_results(name,ok) values(name,false); exception when others then insert into public.qa_results(name,ok) values(name,true); end; end $$;
create or replace function public.qa_ok(name text, ok boolean) returns void language sql as $$ insert into public.qa_results(name,ok) values(name, coalesce(ok,false)) $$;

-- Snapshot helper: categories 3 (top) and 15 (child of 3); n questions 1001.., all in 3, odd ones also in 15.
create or replace function public.qa_snap(n int, complete boolean default true, first int default 1001) returns jsonb language sql as $$
  select jsonb_build_object('format',1,'complete',complete,
    'categories','[{"id":3,"parent_id":null,"name":"Basic Tenets of Faith","sort":1},{"id":15,"parent_id":3,"name":"Tawhid","sort":2}]'::jsonb,
    'questions',(select jsonb_agg(jsonb_build_object('id',i,'title','  Question   '||i||' ','categories',case when i%2=1 then '[3,15]'::jsonb else '[3]'::jsonb end)) from generate_series(first, first+n-1) i));
$$;

-- 1 permissions
select public.qa_ok('anon cannot call qa_ingest', not has_function_privilege('anon','public.qa_ingest(jsonb)','execute'));
select public.qa_ok('authenticated cannot call qa_ingest', not has_function_privilege('authenticated','public.qa_ingest(jsonb)','execute'));
select public.qa_ok('anon cannot take the sync lock', not has_function_privilege('anon','public.qa_sync_try_lock(integer)','execute'));
select public.qa_ok('anon can read the public index', has_function_privilege('anon','public.qa_index_public()','execute'));
set role anon;
select public.qa_expect_fail('anon cannot read questions table', $q$select * from public.qa_questions$q$);
select public.qa_expect_fail('anon cannot insert questions', $q$insert into public.qa_questions(id,title,source_url) values(1,'x','https://islamqa.info/en/answers/1')$q$);
select public.qa_expect_fail('anon cannot read sync runs', $q$select * from public.qa_sync_runs$q$);
select public.qa_expect_fail('anon cannot read stage', $q$select * from public.qa_sync_stage$q$);
reset role;

-- 2 constraints
select public.qa_expect_fail('source url must be islamqa answers', $q$insert into public.qa_questions(id,title,source_url) values(1,'x','https://evil.example/en/answers/1')$q$);
select public.qa_expect_fail('bad snapshot refused', $q$select public.qa_ingest('{"format":2}'::jsonb)$q$);

-- 3 first ingest
set role service_role;
select public.qa_ok('first snapshot accepted', (public.qa_ingest(public.qa_snap(10))->>'accepted')::boolean);
reset role;
select public.qa_ok('10 questions stored', (select count(*) from public.qa_questions where listed) = 10);
select public.qa_ok('titles trimmed and collapsed', (select title from public.qa_questions where id=1001) = 'Question 1001');
select public.qa_ok('urls built from ids', (select source_url from public.qa_questions where id=1001) = 'https://islamqa.info/en/answers/1001');
select public.qa_ok('category links stored', (select count(*) from public.qa_question_categories) = 15);
select public.qa_ok('answer counts', (select answer_count from public.qa_categories where id=15) = 5 and (select answer_count from public.qa_categories where id=3) = 10);
select public.qa_ok('parent kept', (select parent_id from public.qa_categories where id=15) = 3);

-- 4 public index
set role anon;
select public.qa_ok('public index format 1', (public.qa_index_public()->>'format') = '1');
select public.qa_ok('public index has 10 questions', jsonb_array_length(public.qa_index_public()->'questions') = 10);
select public.qa_ok('public index has 2 categories', jsonb_array_length(public.qa_index_public()->'categories') = 2);
reset role;
update public.qa_categories set display_name = 'Faith (Aqeedah)' where id = 3;
update public.qa_categories set hidden = true where id = 15;
set role anon;
select public.qa_ok('display name override shown', (public.qa_index_public()->'categories'->0->>2) = 'Faith (Aqeedah)');
select public.qa_ok('hidden category left out', jsonb_array_length(public.qa_index_public()->'categories') = 1);
select public.qa_ok('questions keep only visible categories', (public.qa_index_public()->'questions'->0->2) = '[3]'::jsonb);
reset role;

-- 5 later ingests
set role service_role;
select public.qa_ok('refuses a complete snapshot that drops >20%', not (public.qa_ingest(public.qa_snap(7))->>'accepted')::boolean);
select public.qa_ok('incomplete smaller snapshot accepted', (public.qa_ingest(public.qa_snap(5, false))->>'accepted')::boolean);
reset role;
select public.qa_ok('incomplete snapshot removes nothing', (select count(*) from public.qa_questions where listed) = 10);
set role service_role;
select public.qa_ok('complete snapshot with one gone accepted', (public.qa_ingest(public.qa_snap(9))->>'removed')::int = 1);
reset role;
select public.qa_ok('missing question marked unlisted', (select listed from public.qa_questions where id=1010) = false);
select public.qa_ok('owner override survives sync', (select display_name from public.qa_categories where id=3) = 'Faith (Aqeedah)' and (select hidden from public.qa_categories where id=15));
select public.qa_ok('runs logged', (select count(*) from public.qa_sync_runs) = 4 and (select count(*) from public.qa_sync_runs where not accepted) = 1);

-- 6 lock
set role service_role;
select public.qa_ok('lock taken once', public.qa_sync_try_lock(60));
select public.qa_ok('second lock refused', not public.qa_sync_try_lock(60));
select public.qa_sync_unlock();
select public.qa_ok('lock free after unlock', public.qa_sync_try_lock(60));
reset role;

select name, case when ok then 'PASS' else 'FAIL' end from public.qa_results order by id;
