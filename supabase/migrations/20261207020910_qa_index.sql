-- Ask a Scholar (v37): an index of IslamQA's English topic tree, mirrored weekly from islamqa.info.
-- Only facts are stored: category names and numbers, question titles and numbers, and links back to
-- islamqa.info. No answer text is copied (IslamQA: "All Rights Reserved"). The app opens each answer on
-- islamqa.info. Not applied until the owner approves (AGENTS.md rules 4 and 5).

create table if not exists public.qa_categories (
  id integer primary key check (id between 1 and 100000000),
  parent_id integer check (parent_id is null or parent_id between 1 and 100000000),
  name text not null check (char_length(name) between 1 and 200),
  display_name text check (display_name is null or char_length(display_name) between 1 and 80),
  hidden boolean not null default false,
  sort integer not null default 0,
  answer_count integer not null default 0 check (answer_count >= 0),
  source_url text not null check (source_url ~ '^https://islamqa\.info/en/categories/topics/[0-9]+$'),
  listed boolean not null default true,
  updated_at timestamptz not null default now()
);
comment on column public.qa_categories.display_name is 'Owner override for the name shown in the app; the sync never touches it.';
comment on column public.qa_categories.hidden is 'Owner switch: hide this category (and its questions, unless listed elsewhere) in the app.';

create table if not exists public.qa_questions (
  id integer primary key check (id between 1 and 100000000),
  title text not null check (char_length(title) between 1 and 400),
  source_url text not null check (source_url ~ '^https://islamqa\.info/en/answers/[0-9]+$'),
  listed boolean not null default true,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create table if not exists public.qa_question_categories (
  question_id integer not null references public.qa_questions(id) on delete cascade,
  category_id integer not null references public.qa_categories(id) on delete cascade,
  primary key (question_id, category_id)
);
create index if not exists qa_question_categories_category_idx on public.qa_question_categories(category_id);

create table if not exists public.qa_sync_runs (
  id bigserial primary key,
  received_at timestamptz not null default now(),
  accepted boolean not null,
  complete boolean not null default false,
  categories integer not null default 0,
  questions integer not null default 0,
  added integer not null default 0,
  removed integer not null default 0,
  message text
);

-- Pages fetched by the batched sync; the call that finishes a run assembles the snapshot and clears them.
create table if not exists public.qa_sync_stage (
  run_key text not null,
  category_id integer not null check (category_id between 0 and 100000000),
  page integer not null check (page between 0 and 1000),
  ok boolean not null default true,
  attempts integer not null default 1 check (attempts between 1 and 10),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  fetched_at timestamptz not null default now(),
  primary key (run_key, category_id, page)
);

create table if not exists public.qa_sync_lock (
  id integer primary key default 1 check (id = 1),
  locked_until timestamptz not null default 'epoch'
);
insert into public.qa_sync_lock(id) values (1) on conflict do nothing;

alter table public.qa_categories enable row level security;
alter table public.qa_questions enable row level security;
alter table public.qa_question_categories enable row level security;
alter table public.qa_sync_runs enable row level security;
alter table public.qa_sync_stage enable row level security;
alter table public.qa_sync_lock enable row level security;
revoke all on public.qa_categories, public.qa_questions, public.qa_question_categories, public.qa_sync_runs, public.qa_sync_stage, public.qa_sync_lock from anon, authenticated;
grant select, insert, update, delete on public.qa_sync_stage to service_role;
grant select on public.qa_sync_runs to service_role;

create or replace function public.qa_sync_try_lock(p_seconds integer default 170)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.qa_sync_lock set locked_until = now() + make_interval(secs => least(greatest(p_seconds, 10), 600))
   where id = 1 and locked_until < now();
  return found;
end $$;
create or replace function public.qa_sync_unlock()
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.qa_sync_lock set locked_until = 'epoch' where id = 1;
$$;

-- Apply one snapshot: {format:1, complete, categories:[{id,parent_id,name,sort,url}], questions:[{id,title,url,categories:[ids]}]}.
-- Refuses a complete snapshot that would drop more than 20% of the listed questions (usually a site redesign).
-- Only a complete snapshot may mark questions or categories as no longer listed.
create or replace function public.qa_ingest(p_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_complete boolean := coalesce((p_snapshot->>'complete')::boolean, false);
  v_cats jsonb := p_snapshot->'categories';
  v_qs jsonb := p_snapshot->'questions';
  v_ncat integer; v_nq integer; v_current integer; v_added integer := 0; v_removed integer := 0; v_msg text;
begin
  if p_snapshot is null or p_snapshot->>'format' is distinct from '1' or jsonb_typeof(v_cats) <> 'array' or jsonb_typeof(v_qs) <> 'array' then
    raise exception 'qa_ingest: bad snapshot';
  end if;
  v_ncat := jsonb_array_length(v_cats); v_nq := jsonb_array_length(v_qs);
  select count(*) into v_current from public.qa_questions where listed;
  if v_ncat = 0 or v_nq = 0 then v_msg := 'empty snapshot';
  elsif v_ncat > 2000 or v_nq > 50000 then v_msg := 'snapshot too large';
  elsif v_complete and v_current > 0 and v_nq < v_current * 0.8 then v_msg := format('would drop %s of %s questions', v_current - v_nq, v_current);
  end if;
  if v_msg is not null then
    insert into public.qa_sync_runs(accepted, complete, categories, questions, message) values (false, v_complete, v_ncat, v_nq, v_msg);
    return jsonb_build_object('accepted', false, 'message', v_msg);
  end if;

  insert into public.qa_categories as c (id, parent_id, name, sort, source_url, listed, updated_at)
  select (x->>'id')::int, nullif(x->>'parent_id','')::int, left(btrim(x->>'name'), 200), coalesce((x->>'sort')::int, 0),
         'https://islamqa.info/en/categories/topics/' || (x->>'id')::int, true, now()
    from jsonb_array_elements(v_cats) x
   where (x->>'id') ~ '^[0-9]{1,9}$' and coalesce(btrim(x->>'name'), '') <> ''
  on conflict (id) do update set parent_id = excluded.parent_id, name = excluded.name, sort = excluded.sort, listed = true, updated_at = now();

  with incoming as (
    select distinct on ((x->>'id')::int) (x->>'id')::int as id, left(regexp_replace(btrim(x->>'title'), '\s+', ' ', 'g'), 400) as title
      from jsonb_array_elements(v_qs) x
     where (x->>'id') ~ '^[0-9]{1,9}$' and coalesce(btrim(x->>'title'), '') <> ''
  ), up as (
    insert into public.qa_questions as q (id, title, source_url, listed, last_seen)
    select id, title, 'https://islamqa.info/en/answers/' || id, true, now() from incoming
    on conflict (id) do update set title = excluded.title, listed = true, last_seen = now()
    returning (xmax = 0) as inserted
  ) select count(*) filter (where inserted) into v_added from up;

  delete from public.qa_question_categories qc
   using jsonb_array_elements(v_qs) x
   where (x->>'id') ~ '^[0-9]{1,9}$' and qc.question_id = (x->>'id')::int;
  insert into public.qa_question_categories(question_id, category_id)
  select distinct (x->>'id')::int, (c.value)::int
    from jsonb_array_elements(v_qs) x, jsonb_array_elements_text(coalesce(x->'categories','[]'::jsonb)) c
   where (x->>'id') ~ '^[0-9]{1,9}$' and c.value ~ '^[0-9]{1,9}$'
     and exists (select 1 from public.qa_questions q where q.id = (x->>'id')::int)
     and exists (select 1 from public.qa_categories k where k.id = (c.value)::int)
  on conflict do nothing;

  if v_complete then
    update public.qa_questions q set listed = false
     where listed and not exists (select 1 from jsonb_array_elements(v_qs) x where (x->>'id') ~ '^[0-9]{1,9}$' and (x->>'id')::int = q.id);
    get diagnostics v_removed = row_count;
    update public.qa_categories k set listed = false
     where listed and not exists (select 1 from jsonb_array_elements(v_cats) x where (x->>'id') ~ '^[0-9]{1,9}$' and (x->>'id')::int = k.id);
  end if;

  update public.qa_categories k set answer_count = (select count(*) from public.qa_question_categories qc join public.qa_questions q on q.id = qc.question_id and q.listed where qc.category_id = k.id);

  insert into public.qa_sync_runs(accepted, complete, categories, questions, added, removed, message)
  values (true, v_complete, v_ncat, v_nq, v_added, v_removed, null);
  return jsonb_build_object('accepted', true, 'complete', v_complete, 'categories', v_ncat, 'questions', v_nq, 'added', v_added, 'removed', v_removed);
end $$;

-- What the app reads (through ?api=qa): compact, listed and not hidden only.
create or replace function public.qa_index_public()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with cats as (
    select id, parent_id, coalesce(display_name, name) as name, sort, answer_count from public.qa_categories where listed and not hidden
  ), qs as (
    select q.id, q.title, array_agg(qc.category_id order by qc.category_id) as cats
      from public.qa_questions q join public.qa_question_categories qc on qc.question_id = q.id join cats on cats.id = qc.category_id
     where q.listed group by q.id, q.title
  )
  select jsonb_build_object(
    'format', 1,
    'synced_at', (select max(received_at) from public.qa_sync_runs where accepted),
    'categories', coalesce((select jsonb_agg(jsonb_build_array(id, parent_id, name, answer_count) order by sort, id) from cats), '[]'::jsonb),
    'questions', coalesce((select jsonb_agg(jsonb_build_array(id, title, to_jsonb(cats)) order by id desc) from qs), '[]'::jsonb)
  );
$$;

revoke all on function public.qa_sync_try_lock(integer), public.qa_sync_unlock(), public.qa_ingest(jsonb), public.qa_index_public() from public, anon, authenticated;
grant execute on function public.qa_sync_try_lock(integer), public.qa_sync_unlock(), public.qa_ingest(jsonb) to service_role;
grant execute on function public.qa_index_public() to anon, authenticated, service_role;
