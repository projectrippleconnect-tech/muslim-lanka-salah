-- Ask a Scholar (v42): Tamil titles from IslamQA's own Tamil section (islamqa.info/ta), mirrored weekly like the
-- English index. Tamil answers use the same numbers as English ones (checked: /ta/answers/49030 = /en/answers/49030),
-- so only facts are stored here: question number + Tamil title, and IslamQA's own Tamil topic names. No answer text is copied; the app opens
-- /ta/answers/<n> on islamqa.info. Applied with the owner's written approval.

create table if not exists public.qa_question_i18n (
  question_id integer not null check (question_id between 1 and 100000000),
  lang text not null check (lang in ('ta')),
  title text not null check (char_length(title) between 1 and 400),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (question_id, lang)
);
alter table public.qa_question_i18n enable row level security;
revoke all on public.qa_question_i18n from anon, authenticated;

create table if not exists public.qa_category_i18n (
  category_id integer not null check (category_id between 1 and 100000000),
  lang text not null check (lang in ('ta')),
  name text not null check (char_length(name) between 1 and 200),
  last_seen timestamptz not null default now(),
  primary key (category_id, lang)
);
alter table public.qa_category_i18n enable row level security;
revoke all on public.qa_category_i18n from anon, authenticated;

alter table public.qa_sync_runs add column if not exists lang text not null default 'en' check (lang in ('en', 'ta'));

-- One Tamil snapshot: {format:1, complete, categories:[{id,name}], questions:[{id,title}]}. Same safety rules as qa_ingest: refuses a
-- complete snapshot that drops more than 20% of the stored titles; only a complete snapshot removes titles.
create or replace function public.qa_ingest_i18n(p_lang text, p_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_complete boolean := coalesce((p_snapshot->>'complete')::boolean, false);
  v_qs jsonb := p_snapshot->'questions';
  v_nq integer; v_current integer; v_added integer := 0; v_removed integer := 0; v_msg text;
begin
  if p_lang is distinct from 'ta' or p_snapshot is null or p_snapshot->>'format' is distinct from '1' or jsonb_typeof(v_qs) <> 'array' then
    raise exception 'qa_ingest_i18n: bad snapshot';
  end if;
  v_nq := jsonb_array_length(v_qs);
  select count(*) into v_current from public.qa_question_i18n where lang = p_lang;
  if v_nq = 0 then v_msg := 'empty snapshot';
  elsif v_nq > 50000 then v_msg := 'snapshot too large';
  elsif v_complete and v_current > 0 and v_nq < v_current * 0.8 then v_msg := format('would drop %s of %s titles', v_current - v_nq, v_current);
  end if;
  if v_msg is not null then
    insert into public.qa_sync_runs(lang, accepted, complete, questions, message) values (p_lang, false, v_complete, v_nq, v_msg);
    return jsonb_build_object('accepted', false, 'message', v_msg);
  end if;
  with incoming as (
    select distinct on ((x->>'id')::int) (x->>'id')::int as id, left(regexp_replace(btrim(x->>'title'), '\s+', ' ', 'g'), 400) as title
      from jsonb_array_elements(v_qs) x
     where (x->>'id') ~ '^[0-9]{1,9}$' and coalesce(btrim(x->>'title'), '') <> ''
  ), up as (
    insert into public.qa_question_i18n as t (question_id, lang, title, last_seen)
    select id, p_lang, title, now() from incoming
    on conflict (question_id, lang) do update set title = excluded.title, last_seen = now()
    returning (xmax = 0) as inserted
  ) select count(*) filter (where inserted) into v_added from up;
  if v_complete then
    delete from public.qa_question_i18n t
     where t.lang = p_lang and t.question_id not in (select (x->>'id')::int from jsonb_array_elements(v_qs) x where (x->>'id') ~ '^[0-9]{1,9}$');
    get diagnostics v_removed = row_count;
  end if;
  if jsonb_typeof(p_snapshot->'categories') = 'array' then
    insert into public.qa_category_i18n as c (category_id, lang, name, last_seen)
    select distinct on ((x->>'id')::int) (x->>'id')::int, p_lang, left(regexp_replace(btrim(x->>'name'), '\s+', ' ', 'g'), 200), now()
      from jsonb_array_elements(p_snapshot->'categories') x
     where (x->>'id') ~ '^[0-9]{1,9}$' and coalesce(btrim(x->>'name'), '') <> ''
    on conflict (category_id, lang) do update set name = excluded.name, last_seen = now();
    if v_complete then
      delete from public.qa_category_i18n c where c.lang = p_lang
         and c.category_id not in (select (x->>'id')::int from jsonb_array_elements(p_snapshot->'categories') x where (x->>'id') ~ '^[0-9]{1,9}$');
    end if;
  end if;
  insert into public.qa_sync_runs(lang, accepted, complete, questions, added, removed) values (p_lang, true, v_complete, v_nq, v_added, v_removed);
  return jsonb_build_object('accepted', true, 'complete', v_complete, 'questions', v_nq, 'added', v_added, 'removed', v_removed);
end $$;

-- The app's reads now carry the Tamil title as a 4th element of each question, or null.
create or replace function public.qa_branch_public(p_cat integer)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with recursive visible as (
    select id, parent_id from public.qa_categories where listed and not hidden
  ), branch as (
    select id from visible where id = p_cat
    union
    select v.id from visible v join branch b on v.parent_id = b.id
  ), qs as (
    select q.id, q.title, array_agg(qc.category_id order by qc.category_id) as cats
      from public.qa_questions q join public.qa_question_categories qc on qc.question_id = q.id join branch b on b.id = qc.category_id
     where q.listed group by q.id, q.title
  )
  select jsonb_build_object('format', 2, 'category', p_cat,
    'questions', coalesce((select jsonb_agg(jsonb_build_array(qs.id, qs.title, to_jsonb(qs.cats), t.title) order by qs.id desc)
                             from qs left join public.qa_question_i18n t on t.question_id = qs.id and t.lang = 'ta'), '[]'::jsonb));
$$;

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
    'synced_at', (select max(received_at) from public.qa_sync_runs where accepted and lang = 'en'),
    'categories', coalesce((select jsonb_agg(jsonb_build_array(id, parent_id, name, answer_count) order by sort, id) from cats), '[]'::jsonb),
    'questions', coalesce((select jsonb_agg(jsonb_build_array(qs.id, qs.title, to_jsonb(qs.cats), t.title) order by qs.id desc)
                             from qs left join public.qa_question_i18n t on t.question_id = qs.id and t.lang = 'ta'), '[]'::jsonb)
  );
$$;

create or replace function public.qa_search_public(p_q text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_words text[]; v_n text := substring(coalesce(p_q, '') from '^\s*#?\s*([0-9]{1,9})\s*$');
begin
  if v_n is not null then
    return jsonb_build_object('format', 2, 'number', v_n::int, 'questions', coalesce((
      select jsonb_agg(jsonb_build_array(q.id, q.title, '[]'::jsonb, t.title))
        from public.qa_questions q left join public.qa_question_i18n t on t.question_id = q.id and t.lang = 'ta'
       where q.listed and q.id = v_n::int), '[]'::jsonb));
  end if;
  select array_agg('%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%')
    into v_words
    from (select w from regexp_split_to_table(lower(left(coalesce(p_q, ''), 100)), '[^[:alnum:]]+') w where char_length(w) > 1 limit 8) x;
  if v_words is null then return jsonb_build_object('format', 2, 'questions', '[]'::jsonb); end if;
  return jsonb_build_object('format', 2, 'questions', coalesce((
    select jsonb_agg(jsonb_build_array(id, title, '[]'::jsonb, ta) order by id desc)
      from (select q.id, q.title, t.title as ta from public.qa_questions q left join public.qa_question_i18n t on t.question_id = q.id and t.lang = 'ta'
             where q.listed and (lower(q.title) like all (v_words) or lower(coalesce(t.title, '')) like all (v_words)) order by q.id desc limit 60) m), '[]'::jsonb));
end $$;

-- Topics: a 6th element, IslamQA's own Tamil name for the topic, or null.
create or replace function public.qa_topics_public()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with recursive vis as (
    select id, parent_id from public.qa_categories where listed and not hidden
  ), anc as (
    select id as cat, id as node from vis
    union all
    select a.cat, v.id from anc a join vis v on v.parent_id = a.node
  ), bc as (
    select a.cat, count(distinct qc.question_id) as n
      from anc a join public.qa_question_categories qc on qc.category_id = a.node join public.qa_questions q on q.id = qc.question_id and q.listed
     group by a.cat
  )
  select jsonb_build_object(
    'format', 2,
    'synced_at', (select max(received_at) from public.qa_sync_runs where accepted and lang = 'en'),
    'categories', coalesce((select jsonb_agg(jsonb_build_array(c.id, c.parent_id, coalesce(c.display_name, c.name), c.answer_count, coalesce(bc.n, 0), t.name) order by c.sort, c.id)
                              from public.qa_categories c left join bc on bc.cat = c.id left join public.qa_category_i18n t on t.category_id = c.id and t.lang = 'ta'
                             where c.listed and not c.hidden), '[]'::jsonb)
  );
$$;

revoke all on function public.qa_ingest_i18n(text, jsonb) from public, anon, authenticated;
grant execute on function public.qa_ingest_i18n(text, jsonb) to service_role;
grant execute on function public.qa_topics_public(), public.qa_branch_public(integer), public.qa_index_public(), public.qa_search_public(text) to anon, authenticated, service_role;
