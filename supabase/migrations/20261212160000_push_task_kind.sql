-- v58: planner task reminders go through the same push queue as prayer reminders (kind 'task').
-- push_subscribe is the v53 function with 'task' added to the kinds a phone may schedule (and replace).
alter table private.push_queue drop constraint if exists push_queue_kind_check;
alter table private.push_queue add constraint push_queue_kind_check check (kind in ('prayer','ramadan','deadline','live','task'));

create or replace function public.push_subscribe(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e text := p->>'endpoint'; k text := p->>'p256dh'; a text := p->>'auth';
  l text := coalesce(nullif(p->>'lang',''),'en'); d text[]; t text[]; sid bigint; cur record; it jsonb; at timestamptz; n int := 0; c int;
begin
  if not private.push_endpoint_ok(e) then raise exception 'push: endpoint not accepted'; end if;
  if k is null or k !~ '^[A-Za-z0-9_-]{86,88}={0,2}$' or a is null or a !~ '^[A-Za-z0-9_-]{21,24}={0,2}$' then raise exception 'push: keys not accepted'; end if;
  if l not in ('en','ta','si') then l := 'en'; end if;
  select coalesce(array_agg(distinct x), '{}') into d from jsonb_array_elements_text(case when jsonb_typeof(p->'districts') = 'array' then p->'districts' else '[]' end) x where x ~ '^[a-z][a-z-]{1,29}$';
  select coalesce(array_agg(distinct x), '{}') into t from jsonb_array_elements_text(case when jsonb_typeof(p->'topics') = 'array' then p->'topics' else '[]' end) x where x = any (private.live_categories()) and x <> 'news';
  if cardinality(d) > 25 or cardinality(t) > 20 then raise exception 'push: too many districts or topics'; end if;
  if jsonb_typeof(p->'schedule') = 'array' and jsonb_array_length(p->'schedule') > 150 then raise exception 'push: schedule too long'; end if;
  select * into cur from private.push_subscriptions where endpoint = e for update;
  if found then
    if cur.auth <> a then raise exception 'push: endpoint belongs to another key'; end if;
    update private.push_subscriptions set p256dh = k, lang = l, districts = d, topics = t, live_on = coalesce((p->>'live')::boolean, false), seen_at = now(), fails = 0 where id = cur.id;
    sid := cur.id;
  else
    if (select count(*) from private.push_subscriptions) >= 500000 then raise exception 'push: full'; end if;
    insert into private.push_subscriptions (endpoint, p256dh, auth, lang, districts, topics, live_on)
      values (e, k, a, l, d, t, coalesce((p->>'live')::boolean, false)) returning id into sid;
  end if;
  delete from private.push_queue where sub_id = sid and sent_at is null and kind in ('prayer','ramadan','deadline','task');
  for it in select x from jsonb_array_elements(case when jsonb_typeof(p->'schedule') = 'array' then p->'schedule' else '[]' end) x loop
    begin
      at := (it->>'at')::timestamptz;
      if at is null or at < now() - interval '1 minute' or at > now() + interval '16 days' or (it->>'kind') not in ('prayer','ramadan','deadline','task')
         or coalesce(it->>'tag','') !~ '^[A-Za-z0-9:._!-]{1,64}$' or char_length(coalesce(it->>'title','')) not between 1 and 80
         or char_length(coalesce(it->>'body','')) > 240 or coalesce(it->>'url','/') !~ '^/[!-~]{0,199}$' then continue; end if;
      insert into private.push_queue (sub_id, send_at, kind, tag, title, body, url)
        values (sid, at, it->>'kind', it->>'tag', it->>'title', coalesce(it->>'body',''), coalesce(it->>'url','/')) on conflict (sub_id, tag) do nothing;
      get diagnostics c = row_count; n := n + c;
    exception when others then continue;
    end;
  end loop;
  return jsonb_build_object('ok', true, 'queued', n);
end $$;
