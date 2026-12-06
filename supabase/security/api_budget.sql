-- Pending migration, not applied. Bounded global quotas for expensive public APIs.
-- No IP addresses, GPS, user identifiers, prayer records, or request bodies are stored.
create schema if not exists private;
create table if not exists private.salah_api_budget (
  bucket text primary key check (bucket in ('photo','lookup')),
  minute_key bigint not null,
  day_key bigint not null,
  minute_count integer not null check (minute_count > 0),
  day_count integer not null check (day_count > 0)
);
alter table private.salah_api_budget enable row level security;
revoke all on private.salah_api_budget from public, anon, authenticated;
grant usage on schema private to service_role;
grant select, insert, update on private.salah_api_budget to service_role;
drop policy if exists service_budget on private.salah_api_budget;
create policy service_budget on private.salah_api_budget for all to service_role using (true) with check (true);

create or replace function public.salah_take_budget(p_bucket text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  v_minute bigint := floor(extract(epoch from clock_timestamp()) / 60)::bigint;
  v_day bigint := v_minute / 1440;
  v_max_minute integer;
  v_max_day integer;
  allowed boolean;
begin
  -- Hard caps deliberately enforced in the database, shared by every function isolate.
  -- Tune after load tests and provider quotas, never from caller-supplied values.
  case p_bucket
    when 'photo' then v_max_minute := 60; v_max_day := 1200;
    when 'lookup' then v_max_minute := 120; v_max_day := 10000;
    else return false;
  end case;
  insert into private.salah_api_budget as b (bucket, minute_key, day_key, minute_count, day_count)
  values (p_bucket, v_minute, v_day, 1, 1)
  on conflict (bucket) do update set
    minute_count = case when b.minute_key = excluded.minute_key then b.minute_count + 1 else 1 end,
    day_count = case when b.day_key = excluded.day_key then b.day_count + 1 else 1 end,
    minute_key = excluded.minute_key,
    day_key = excluded.day_key
  where b.minute_key <= excluded.minute_key
    and b.day_key <= excluded.day_key
    and (b.minute_key <> excluded.minute_key or b.minute_count < v_max_minute)
    and (b.day_key <> excluded.day_key or b.day_count < v_max_day)
  returning true into allowed;
  return coalesce(allowed, false);
end $$;
revoke all on function public.salah_take_budget(text) from public, anon, authenticated;
grant execute on function public.salah_take_budget(text) to service_role;
