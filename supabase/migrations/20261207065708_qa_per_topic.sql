-- Ask a Scholar (v37): load one topic at a time instead of the whole index (owner decision 2026-12-07: the first
-- sync found 15,757 questions, about 1.7 MB). Three read-only functions for the app (through ?api=qa):
--   qa_topics_public()            categories only, with their own and their whole branch's question counts
--   qa_branch_public(p_cat)       the questions of one category and all its sub-categories
--   qa_search_public(p_q)         up to 60 questions whose titles contain every word, or one question by number
-- Applied with the owner's written approval.

create index if not exists qa_questions_listed_idx on public.qa_questions(id) where listed;

create or replace function public.qa_topics_public()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  -- each category: [id, parent_id, name, own question count, questions in it and all its sub-categories (each once)]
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
    'synced_at', (select max(received_at) from public.qa_sync_runs where accepted),
    'categories', coalesce((select jsonb_agg(jsonb_build_array(c.id, c.parent_id, coalesce(c.display_name, c.name), c.answer_count, coalesce(bc.n, 0)) order by c.sort, c.id)
                              from public.qa_categories c left join bc on bc.cat = c.id where c.listed and not c.hidden), '[]'::jsonb)
  );
$$;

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
    'questions', coalesce((select jsonb_agg(jsonb_build_array(id, title, to_jsonb(cats)) order by id desc) from qs), '[]'::jsonb));
$$;

create or replace function public.qa_search_public(p_q text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_words text[]; v_n text := substring(coalesce(p_q, '') from '^\s*#?\s*([0-9]{1,9})\s*$');
begin
  if v_n is not null then
    return jsonb_build_object('format', 2, 'number', v_n::int, 'questions', coalesce((
      select jsonb_agg(jsonb_build_array(q.id, q.title, '[]'::jsonb)) from public.qa_questions q where q.listed and q.id = v_n::int), '[]'::jsonb));
  end if;
  select array_agg('%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%')
    into v_words
    from (select w from regexp_split_to_table(lower(left(coalesce(p_q, ''), 100)), '[^[:alnum:]]+') w where char_length(w) > 1 limit 8) x;
  if v_words is null then return jsonb_build_object('format', 2, 'questions', '[]'::jsonb); end if;
  return jsonb_build_object('format', 2, 'questions', coalesce((
    select jsonb_agg(jsonb_build_array(id, title, '[]'::jsonb) order by id desc)
      from (select q.id, q.title from public.qa_questions q where q.listed and lower(q.title) like all (v_words) order by q.id desc limit 60) m), '[]'::jsonb));
end $$;

revoke all on function public.qa_topics_public(), public.qa_branch_public(integer), public.qa_search_public(text) from public;
grant execute on function public.qa_topics_public(), public.qa_branch_public(integer), public.qa_search_public(text) to anon, authenticated, service_role;
