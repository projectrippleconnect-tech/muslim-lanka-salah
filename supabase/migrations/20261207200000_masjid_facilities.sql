-- Muslim Lanka v37: masjid facility icons with community suggestions.
-- Additive only: two new tables, one view and one function. Nothing existing is changed.
--
--  public.masjid_facilities              approved facilities shown in the app (anon may read)
--  public.masjid_facility_suggestions    the review queue: hidden from the public API, visible to the owner in the dashboard
--  public.masjid_facility_pending        a summary of the queue for the owner (one line per masjid + facility + answer)
--  public.masjid_facility_suggest(...)   called only by the Edge Function (service role) to add suggestions
--
-- Owner review (Supabase dashboard, Table Editor): open masjid_facility_suggestions and change a row's status
-- from 'pending' to 'approved' or 'rejected'. Approving copies the answer into masjid_facilities, and approves
-- the other pending rows that give the same answer for the same masjid and facility. The owner can also add or
-- edit rows in masjid_facilities directly (source 'owner').
--
-- No accounts, names or locations are stored. A suggestion carries only a one-way hash of a random token kept on
-- the phone, used for limits. The web app shows nothing if these tables do not exist yet.
begin;

create table public.masjid_facilities (
  osm_key text not null check (osm_key ~ '^(node|way|relation)/[0-9]{1,15}$'),
  facility text not null check (facility in ('ladies_prayer','vehicle_parking','wheelchair_access','ladies_washroom')),
  available boolean not null default true,
  checked_on date not null default ((now() at time zone 'Asia/Colombo')::date),
  source text not null default 'owner' check (source in ('community','owner')),
  updated_at timestamptz not null default now(),
  primary key (osm_key, facility)
);
alter table public.masjid_facilities enable row level security;
create policy masjid_facilities_public_read on public.masjid_facilities for select to anon, authenticated using (true);
revoke all on table public.masjid_facilities from public, anon, authenticated;
grant select on table public.masjid_facilities to anon, authenticated;

create table public.masjid_facility_suggestions (
  id bigint generated always as identity primary key,
  osm_key text not null check (osm_key ~ '^(node|way|relation)/[0-9]{1,15}$'),
  mosque_name text not null check (char_length(mosque_name) between 1 and 200),
  facility text not null check (facility in ('ladies_prayer','vehicle_parking','wheelchair_access','ladies_washroom')),
  available boolean not null,
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.masjid_facility_suggestions enable row level security;
-- No policies: anon and authenticated cannot read or write it. The owner sees it in the dashboard.
revoke all on table public.masjid_facility_suggestions from public, anon, authenticated;
create unique index masjid_facility_suggestions_one_pending
  on public.masjid_facility_suggestions (device_hash, osm_key, facility) where status = 'pending';
create index masjid_facility_suggestions_queue on public.masjid_facility_suggestions (status, created_at);
create index masjid_facility_suggestions_device_day on public.masjid_facility_suggestions (device_hash, created_at);

create view public.masjid_facility_pending with (security_invoker = true) as
  select osm_key, min(mosque_name) as mosque_name, facility, available,
         count(*) as reports, min(created_at) as first_report, max(created_at) as last_report
  from public.masjid_facility_suggestions where status = 'pending'
  group by osm_key, facility, available
  order by count(*) desc, min(created_at);
revoke all on table public.masjid_facility_pending from public, anon, authenticated;

-- Suggest: replaces this phone's own pending answer for the same masjid and facility.
create function public.masjid_facility_suggest(p_osm_key text, p_name text, p_items jsonb, p_device_hash text)
 returns jsonb
 language plpgsql security definer set search_path = '' as $$
declare item jsonb; n integer := 0; seen text[] := '{}';
begin
 if p_osm_key is null or p_osm_key !~ '^(node|way|relation)/[0-9]{1,15}$'
    or p_name is null or char_length(trim(p_name)) not between 1 and 200
    or p_device_hash is null or p_device_hash !~ '^[0-9a-f]{64}$'
    or p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 4
 then raise exception 'Invalid suggestion' using errcode = '22023'; end if;
 for item in select * from jsonb_array_elements(p_items) loop
  if jsonb_typeof(item) <> 'object'
     or (select array_agg(k order by k) from jsonb_object_keys(item) k) is distinct from array['available','facility']
     or jsonb_typeof(item->'available') <> 'boolean'
     or coalesce(item->>'facility','') not in ('ladies_prayer','vehicle_parking','wheelchair_access','ladies_washroom')
     or (item->>'facility') = any(seen)
  then raise exception 'Invalid suggestion' using errcode = '22023'; end if;
  seen := seen || (item->>'facility');
 end loop;
 -- Limits: 40 answers per phone per day, 60 pending per masjid, 3000 per day in all.
 if (select count(*) from public.masjid_facility_suggestions where device_hash = p_device_hash and created_at > now() - interval '1 day') + jsonb_array_length(p_items) > 40
    or (select count(*) from public.masjid_facility_suggestions where osm_key = p_osm_key and status = 'pending') + jsonb_array_length(p_items) > 60
    or (select count(*) from public.masjid_facility_suggestions where created_at > now() - interval '1 day') + jsonb_array_length(p_items) > 3000
 then raise exception 'Too many suggestions' using errcode = '54000'; end if;
 for item in select * from jsonb_array_elements(p_items) loop
  insert into public.masjid_facility_suggestions (osm_key, mosque_name, facility, available, device_hash)
   values (p_osm_key, trim(p_name), item->>'facility', (item->>'available')::boolean, p_device_hash)
   on conflict (device_hash, osm_key, facility) where status = 'pending'
   do update set available = excluded.available, mosque_name = excluded.mosque_name, created_at = now();
  n := n + 1;
 end loop;
 return jsonb_build_object('saved', n);
end $$;
revoke all on function public.masjid_facility_suggest(text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.masjid_facility_suggest(text, text, jsonb, text) to service_role;

-- Review: changing status in the dashboard publishes or rejects.
create function private.masjid_facility_reviewed()
 returns trigger
 language plpgsql security definer set search_path = '' as $$
begin
 if new.status = old.status then return new; end if;
 if old.status <> 'pending' then raise exception 'Only pending suggestions can be reviewed' using errcode = '22023'; end if;
 new.reviewed_at := now();
 if new.status = 'approved' then
  insert into public.masjid_facilities (osm_key, facility, available, checked_on, source, updated_at)
   values (new.osm_key, new.facility, new.available, (now() at time zone 'Asia/Colombo')::date, 'community', now())
   on conflict (osm_key, facility) do update
   set available = excluded.available, checked_on = excluded.checked_on, source = 'community', updated_at = now();
 end if;
 return new;
end $$;
create trigger masjid_facility_reviewed before update of status on public.masjid_facility_suggestions
 for each row execute function private.masjid_facility_reviewed();

create function private.masjid_facility_reviewed_same()
 returns trigger
 language plpgsql security definer set search_path = '' as $$
begin
 if pg_trigger_depth() > 1 or new.status <> 'approved' or old.status <> 'pending' then return null; end if;
 update public.masjid_facility_suggestions set status = 'approved', reviewed_at = now()
  where osm_key = new.osm_key and facility = new.facility and available = new.available and status = 'pending' and id <> new.id;
 return null;
end $$;
create trigger masjid_facility_reviewed_same after update of status on public.masjid_facility_suggestions
 for each row execute function private.masjid_facility_reviewed_same();

revoke all on function private.masjid_facility_reviewed() from public, anon, authenticated;
revoke all on function private.masjid_facility_reviewed_same() from public, anon, authenticated;
commit;
