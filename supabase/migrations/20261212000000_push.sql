-- Muslim Lanka push notifications (v53): Web Push for the web app, so prayer reminders, Ramadan, deadline reminders and
-- official LIVE alerts arrive while the app is closed. No account or third-party service: browsers' own push services
-- (Google, Mozilla, Microsoft, Apple) carry the encrypted messages, signed with the app's VAPID key. The server makes that key
-- pair itself the first time it is needed and keeps it in private.push_keys, readable only by the server (service role).
--
-- What is stored, and nothing more: the browser's push address and its two public encryption keys, the language, the LIVE
-- districts and topics chosen, and the reminders the phone itself scheduled for the next 16 days. No name, number or place.
-- The app recomputes its schedule each time it opens; if it is not opened for 60 days the subscription is removed.
--
-- Only the app's server (service role) uses these functions; the tables are in the private schema.
create schema if not exists private;

create or replace function private.push_endpoint_ok(e text) returns boolean language sql immutable set search_path = '' as $$
  select e is not null and char_length(e) <= 1000 and e ~ '^https://(fcm\.googleapis\.com|[a-z0-9-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com)/[!-~]+$'
$$;

create table private.push_subscriptions (
  id bigint generated always as identity primary key,
  endpoint text not null unique check (private.push_endpoint_ok(endpoint)),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{86,88}={0,2}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{21,24}={0,2}$'),
  lang text not null default 'en' check (lang in ('en','ta','si')),
  districts text[] not null default '{}' check (cardinality(districts) <= 25),
  topics text[] not null default '{}' check (cardinality(topics) <= 20 and topics <@ private.live_categories()),
  live_on boolean not null default false,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  fails smallint not null default 0
);

create table private.push_queue (
  id bigint generated always as identity primary key,
  sub_id bigint not null references private.push_subscriptions(id) on delete cascade,
  send_at timestamptz not null,
  kind text not null check (kind in ('prayer','ramadan','deadline','live')),
  urgent boolean not null default false,
  tag text not null check (tag ~ '^[A-Za-z0-9:._!-]{1,64}$'),
  title text not null check (char_length(title) between 1 and 80),
  body text not null default '' check (char_length(body) <= 240),
  url text not null default '/' check (url ~ '^/[!-~]{0,199}$'),
  sent_at timestamptz,
  unique (sub_id, tag)
);
create index push_queue_due on private.push_queue (send_at) where sent_at is null;
create index push_queue_sub on private.push_queue (sub_id, kind, sent_at);

-- The app's VAPID key pair (one row). The first server call that finds none stores the pair it generated; if two race, the
-- first insert wins and both use it. Never readable by the app or by visitors.
create table private.push_keys (
  id smallint primary key default 1 check (id = 1),
  public_key text not null check (public_key ~ '^[A-Za-z0-9_-]{87}$'),
  private_d text not null check (private_d ~ '^[A-Za-z0-9_-]{43}$'),
  created_at timestamptz not null default now()
);
alter table private.push_keys enable row level security;
revoke all on private.push_keys from public, anon, authenticated;
create or replace function public.push_keys(p_public text default null, p_d text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if p_public is not null and p_d is not null then
    insert into private.push_keys (public_key, private_d) values (p_public, p_d) on conflict (id) do nothing;
  end if;
  select public_key, private_d into r from private.push_keys where id = 1;
  if not found then return null; end if;
  return jsonb_build_object('public', r.public_key, 'd', r.private_d);
end $$;

create table private.push_state (k text primary key, v timestamptz not null);

alter table private.push_subscriptions enable row level security;
alter table private.push_queue enable row level security;
alter table private.push_state enable row level security;
revoke all on private.push_subscriptions, private.push_queue, private.push_state from public, anon, authenticated;

-- 22:00 to 05:30 Sri Lanka time is quiet: ordinary LIVE alerts wait until 05:30.
create or replace function private.push_quiet(t timestamptz) returns timestamptz language sql stable set search_path = '' as $$
  select case
    when (t at time zone 'Asia/Colombo')::time >= time '22:00' then ((date_trunc('day', t at time zone 'Asia/Colombo') + interval '1 day 5 hours 30 minutes') at time zone 'Asia/Colombo')
    when (t at time zone 'Asia/Colombo')::time < time '05:30' then ((date_trunc('day', t at time zone 'Asia/Colombo') + interval '5 hours 30 minutes') at time zone 'Asia/Colombo')
    else t end
$$;

-- Register or refresh a browser, and replace the reminders it scheduled. p: {endpoint, p256dh, auth, lang, districts[],
-- topics[], live, schedule:[{at, kind, tag, title, body, url}]}. Bad schedule entries are skipped; a bad address or keys fail.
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
  delete from private.push_queue where sub_id = sid and sent_at is null and kind in ('prayer','ramadan','deadline');
  for it in select x from jsonb_array_elements(case when jsonb_typeof(p->'schedule') = 'array' then p->'schedule' else '[]' end) x loop
    begin
      at := (it->>'at')::timestamptz;
      if at is null or at < now() - interval '1 minute' or at > now() + interval '16 days' or (it->>'kind') not in ('prayer','ramadan','deadline')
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

create or replace function public.push_unsubscribe(p_endpoint text, p_auth text) returns boolean language sql security definer set search_path = '' as $$
  with d as (delete from private.push_subscriptions where endpoint = p_endpoint and auth = p_auth returning 1) select exists(select 1 from d)
$$;

-- Called every minute by the sender. Queues new official LIVE items for browsers that asked for them, drops reminders
-- that are too late to be useful, and hands out the notifications that are due (each one once).
create or replace function public.push_claim(p_limit int default 200) returns jsonb language plpgsql security definer set search_path = '' as $$
declare marker timestamptz; newest timestamptz; out jsonb;
begin
  select v into marker from private.push_state where k = 'live' for update;
  if not found then
    insert into private.push_state values ('live', now()) on conflict (k) do nothing;  -- start now: never send the backlog
  else
    select max(first_published_at) into newest from public.live_items where status = 'published' and first_published_at > marker and first_published_at <= now();
    if newest is not null then
      insert into private.push_queue (sub_id, send_at, kind, urgent, tag, title, body, url)
      select s.id, case when i.priority >= 2 then now() else private.push_quiet(now()) end, 'live', i.priority >= 2, 'live:' || i.id,
             left(coalesce(case s.lang when 'ta' then i.title_ta when 'si' then i.title_si else i.title_en end, i.title_en, i.title_ta, i.title_si, 'Muslim Lanka LIVE'), 80),
             left(coalesce(case s.lang when 'ta' then i.summary_ta when 'si' then i.summary_si else i.summary_en end, i.summary_en, i.summary_ta, i.summary_si, ''), 240),
             '/?live=' || i.id || '&lang=' || s.lang
      from public.live_items i join private.push_subscriptions s on s.live_on
      where i.status = 'published' and i.first_published_at > marker and i.first_published_at <= newest and i.category <> 'news'
        and (i.priority >= 2 or i.pinned or i.category = 'alerts' or i.category = any (s.topics))
        and (cardinality(i.districts) = 0 or cardinality(s.districts) = 0 or i.districts && s.districts)
        and (i.expires_at is null or i.expires_at > now())
      on conflict (sub_id, tag) do nothing;
      -- At most 3 ordinary LIVE alerts a day for each browser (urgent warnings are never held back).
      delete from private.push_queue q using (
        select x.id, row_number() over (partition by x.sub_id order by x.send_at, x.id)
               + (select count(*) from private.push_queue z where z.sub_id = x.sub_id and z.kind = 'live' and not z.urgent and z.sent_at > now() - interval '24 hours') as rn
        from private.push_queue x where x.kind = 'live' and not x.urgent and x.sent_at is null) r
      where q.id = r.id and r.rn > 3;
      update private.push_state set v = newest where k = 'live';
    end if;
  end if;
  delete from private.push_queue where sent_at is null and ((kind in ('prayer','ramadan') and send_at < now() - interval '15 minutes') or send_at < now() - interval '6 hours');
  with c as (
    select q.id from private.push_queue q where q.sent_at is null and q.send_at <= now() order by q.urgent desc, q.send_at limit greatest(1, least(p_limit, 500)) for update skip locked
  ), u as (
    update private.push_queue q set sent_at = now() from c where q.id = c.id returning q.*
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'kind', u.kind, 'urgent', u.urgent,
           'tag', u.tag, 'title', u.title, 'body', u.body, 'url', u.url, 'lang', s.lang) order by u.urgent desc, u.send_at), '[]')
    into out from u join private.push_subscriptions s on s.id = u.sub_id;
  delete from private.push_queue where sent_at < now() - interval '3 days';
  delete from private.push_subscriptions where seen_at < now() - interval '60 days';
  return out;
end $$;

-- What the push service said. 404/410: the browser unsubscribed, so it is removed. 429/5xx: try once more in a minute.
create or replace function public.push_result(p_id bigint, p_status int) returns void language plpgsql security definer set search_path = '' as $$
declare sid bigint;
begin
  select sub_id into sid from private.push_queue where id = p_id;
  if sid is null then return; end if;
  if p_status in (404, 410) then delete from private.push_subscriptions where id = sid;
  elsif p_status between 200 and 299 then update private.push_subscriptions set fails = 0 where id = sid;
  elsif p_status = 429 or p_status >= 500 or p_status = 0 then
    update private.push_queue set sent_at = null, send_at = now() + interval '1 minute' where id = p_id and send_at > now() - interval '10 minutes';
    update private.push_subscriptions set fails = fails + 1 where id = sid;
  else
    update private.push_subscriptions set fails = fails + 1 where id = sid;
    delete from private.push_subscriptions where id = sid and fails >= 20;
  end if;
end $$;

create or replace function public.push_stats() returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('browsers', (select count(*) from private.push_subscriptions), 'live_on', (select count(*) from private.push_subscriptions where live_on),
    'waiting', (select count(*) from private.push_queue where sent_at is null), 'sent_24h', (select count(*) from private.push_queue where sent_at > now() - interval '24 hours'))
$$;

revoke all on function public.push_keys(text, text), public.push_subscribe(jsonb), public.push_unsubscribe(text, text), public.push_claim(int), public.push_result(bigint, int), public.push_stats() from public, anon, authenticated;
grant execute on function public.push_keys(text, text), public.push_subscribe(jsonb), public.push_unsubscribe(text, text), public.push_claim(int), public.push_result(bigint, int), public.push_stats() to service_role;
