-- Ask a Scholar (v37) fix: Supabase's API runs with pg-safeupdate, which refuses an UPDATE without a WHERE clause.
-- qa_ingest's answer_count update had none, so the first live save (15,757 questions) failed on 2026-12-07. Same
-- function, with that update joined (so it has a WHERE) and the two "no longer listed" checks as hashed NOT IN,
-- so a snapshot of ~16,000 questions takes seconds. Applied with the owner's written approval of the database step.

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
     where listed and q.id not in (select (x->>'id')::int from jsonb_array_elements(v_qs) x where (x->>'id') ~ '^[0-9]{1,9}$');
    get diagnostics v_removed = row_count;
    update public.qa_categories k set listed = false
     where listed and k.id not in (select (x->>'id')::int from jsonb_array_elements(v_cats) x where (x->>'id') ~ '^[0-9]{1,9}$');
  end if;

  update public.qa_categories k set answer_count = coalesce(n.cnt, 0)
    from public.qa_categories k2 left join (select qc.category_id, count(*) as cnt from public.qa_question_categories qc join public.qa_questions q on q.id = qc.question_id and q.listed group by qc.category_id) n on n.category_id = k2.id
   where k2.id = k.id;

  insert into public.qa_sync_runs(accepted, complete, categories, questions, added, removed, message)
  values (true, v_complete, v_ncat, v_nq, v_added, v_removed, null);
  return jsonb_build_object('accepted', true, 'complete', v_complete, 'categories', v_ncat, 'questions', v_nq, 'added', v_added, 'removed', v_removed);
end $$;

revoke all on function public.qa_ingest(jsonb) from public, anon, authenticated;
grant execute on function public.qa_ingest(jsonb) to service_role;
