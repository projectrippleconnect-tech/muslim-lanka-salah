-- Muslim Lanka v60: masjids that are missing from the map, added by people standing at them and checked by the owner.
-- Additive only: two tables, one private audit table and four functions. Nothing existing is changed.
--
--  public.masjid_community             approved masjids shown in the app (anon may read: name, position, date checked)
--  public.masjid_additions             the review queue: hidden from the public API
--  public.masjid_addition_suggest(...) called only by the Edge Function (service role) to add one
--  public.masjid_addition_queue()      pending additions for the owner, with anything already approved nearby
--  public.masjid_addition_review(...)  'approve' (optionally with a corrected name) or 'reject'
--
-- Review needs an active staff administrator with an MFA (aal2) session, like facility_review.
-- Stored per addition: the masjid name, the position the person sent as the masjid's, its GPS accuracy, and a one-way
-- hash of a random token kept on the phone (for limits). No account, phone number or other location.
begin;

create table public.masjid_community (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 2 and 120),
  lat double precision not null check (lat between 5.7 and 10.1),
  lon double precision not null check (lon between 79.5 and 82.2),
  checked_on date not null default ((now() at time zone 'Asia/Colombo')::date),
  from_addition bigint unique,
  updated_at timestamptz not null default now()
);
alter table public.masjid_community enable row level security;
create policy masjid_community_public_read on public.masjid_community for select to anon, authenticated using (true);
revoke all on table public.masjid_community from public, anon, authenticated;
grant select on table public.masjid_community to anon, authenticated;

create table public.masjid_additions (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 2 and 120),
  lat double precision not null check (lat between 5.7 and 10.1),
  lon double precision not null check (lon between 79.5 and 82.2),
  accuracy_m integer not null check (accuracy_m between 0 and 50),
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'pending' check (status in ('pending','approved','rejected','merged')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.masjid_additions enable row level security;
-- No policies: anon and authenticated cannot read or write it.
revoke all on table public.masjid_additions from public, anon, authenticated;
create index masjid_additions_queue on public.masjid_additions (status, created_at);
create index masjid_additions_device_day on public.masjid_additions (device_hash, created_at);

create table private.masjid_addition_review_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id),
  addition_id bigint not null,
  decision text not null check (decision in ('approve','reject')),
  name text,
  merged integer not null default 0,
  created_at timestamptz not null default now()
);
alter table private.masjid_addition_review_audit enable row level security;
revoke all on table private.masjid_addition_review_audit from public, anon, authenticated;

-- Metres between two points (haversine); small helper for the duplicate checks below.
create function private.ml_metres(lat1 double precision, lon1 double precision, lat2 double precision, lon2 double precision)
 returns double precision language sql immutable set search_path = '' as $$
 select 2 * 6371008.8 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2)
        + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)))
$$;
revoke all on function private.ml_metres(double precision, double precision, double precision, double precision) from public, anon, authenticated;

-- Suggest: one phone's new suggestion within 40 m of its own pending one replaces it.
create function public.masjid_addition_suggest(p_name text, p_lat double precision, p_lon double precision, p_accuracy integer, p_device_hash text)
 returns jsonb
 language plpgsql security definer set search_path = '' as $$
declare v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'); v_id bigint;
begin
 if char_length(v_name) not between 2 and 120
    or p_lat is null or p_lat not between 5.7 and 10.1 or p_lon is null or p_lon not between 79.5 and 82.2
    or p_accuracy is null or p_accuracy not between 0 and 50
    or p_device_hash is null or p_device_hash !~ '^[0-9a-f]{64}$'
 then raise exception 'Invalid masjid' using errcode = '22023'; end if;
 -- Limits: 5 per phone per day, 300 per day in all, 2000 waiting in all.
 if (select count(*) from public.masjid_additions where device_hash = p_device_hash and created_at > now() - interval '1 day') >= 5
    or (select count(*) from public.masjid_additions where created_at > now() - interval '1 day') >= 300
    or (select count(*) from public.masjid_additions where status = 'pending') >= 2000
 then raise exception 'Too many suggestions' using errcode = '54000'; end if;
 select id into v_id from public.masjid_additions
  where device_hash = p_device_hash and status = 'pending'
    and abs(lat - p_lat) < 0.001 and abs(lon - p_lon) < 0.001
    and private.ml_metres(lat, lon, p_lat, p_lon) <= 40
  order by created_at desc limit 1;
 if v_id is not null then
  update public.masjid_additions set name = v_name, lat = p_lat, lon = p_lon, accuracy_m = p_accuracy, created_at = now() where id = v_id;
 else
  insert into public.masjid_additions (name, lat, lon, accuracy_m, device_hash) values (v_name, p_lat, p_lon, p_accuracy, p_device_hash)
  returning id into v_id;
 end if;
 return jsonb_build_object('saved', 1);
end $$;
revoke all on function public.masjid_addition_suggest(text, double precision, double precision, integer, text) from public, anon, authenticated;
grant execute on function public.masjid_addition_suggest(text, double precision, double precision, integer, text) to service_role;

create function private.ml_is_admin() returns boolean language sql stable security definer set search_path = '' as $$
 select auth.uid() is not null and coalesce(auth.jwt()->>'aal', '') = 'aal2' and exists(
   select 1 from public.staff_members s where s.user_id = auth.uid() and s.active and s.role = 'administrator')
$$;
revoke all on function private.ml_is_admin() from public, anon, authenticated;

-- Queue: oldest first, with how many other phones reported a masjid within 60 m and any approved masjid within 100 m.
create function public.masjid_addition_queue()
 returns jsonb
 language plpgsql stable security definer set search_path = '' as $$
begin
 if not private.ml_is_admin() then raise insufficient_privilege; end if;
 return coalesce((
  select jsonb_agg(jsonb_build_object(
    'id', a.id, 'name', a.name, 'lat', a.lat, 'lon', a.lon, 'accuracy_m', a.accuracy_m, 'created_at', a.created_at,
    'others_nearby', (select count(*) from public.masjid_additions o where o.status = 'pending' and o.id <> a.id
                       and o.device_hash <> a.device_hash
                       and abs(o.lat - a.lat) < 0.002 and abs(o.lon - a.lon) < 0.002
                       and private.ml_metres(o.lat, o.lon, a.lat, a.lon) <= 60),
    'approved_nearby', (select jsonb_agg(jsonb_build_object('name', c.name, 'metres', round(private.ml_metres(c.lat, c.lon, a.lat, a.lon))))
                        from public.masjid_community c
                        where abs(c.lat - a.lat) < 0.002 and abs(c.lon - a.lon) < 0.002
                          and private.ml_metres(c.lat, c.lon, a.lat, a.lon) <= 100)
   ) order by a.created_at)
  from (select * from public.masjid_additions where status = 'pending' order by created_at limit 300) a
 ), '[]'::jsonb);
end $$;
revoke all on function public.masjid_addition_queue() from public, anon, authenticated;
grant execute on function public.masjid_addition_queue() to authenticated;

-- Review: approving publishes the masjid and marks other pending reports within 60 m as merged.
create function public.masjid_addition_review(p_id bigint, p_decision text, p_name text default null)
 returns jsonb
 language plpgsql security definer set search_path = '' as $$
declare a public.masjid_additions; v_name text; n_merged integer := 0;
begin
 if not private.ml_is_admin() then raise insufficient_privilege; end if;
 if p_decision is null or p_decision not in ('approve','reject') then raise exception 'Invalid review' using errcode = '22023'; end if;
 select * into a from public.masjid_additions where id = p_id and status = 'pending' for update;
 if not found then raise exception 'Nothing pending with this id' using errcode = 'P0002'; end if;
 if p_decision = 'reject' then
  update public.masjid_additions set status = 'rejected', reviewed_at = now() where id = a.id;
 else
  v_name := regexp_replace(trim(coalesce(nullif(trim(p_name), ''), a.name)), '\s+', ' ', 'g');
  if char_length(v_name) not between 2 and 120 then raise exception 'Invalid name' using errcode = '22023'; end if;
  insert into public.masjid_community (name, lat, lon, from_addition) values (v_name, a.lat, a.lon, a.id);
  update public.masjid_additions set status = 'approved', reviewed_at = now() where id = a.id;
  update public.masjid_additions set status = 'merged', reviewed_at = now()
   where status = 'pending' and abs(lat - a.lat) < 0.002 and abs(lon - a.lon) < 0.002 and private.ml_metres(lat, lon, a.lat, a.lon) <= 60;
  get diagnostics n_merged = row_count;
 end if;
 insert into private.masjid_addition_review_audit (actor_id, addition_id, decision, name, merged)
  values (auth.uid(), a.id, p_decision, v_name, n_merged);
 return jsonb_build_object('decision', p_decision, 'merged', n_merged);
end $$;
revoke all on function public.masjid_addition_review(bigint, text, text) from public, anon, authenticated;
grant execute on function public.masjid_addition_review(bigint, text, text) to authenticated;
commit;
