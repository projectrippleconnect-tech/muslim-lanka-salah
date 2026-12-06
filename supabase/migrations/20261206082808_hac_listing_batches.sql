-- HAC full-list sync in batches (v29). Owner approved 2026-12-06.
-- The Supabase function muslim-lanka-hac-sync saves each fetched listing page here, so a run can span
-- several short calls; the last call assembles the snapshot, sends it to hac_ingest and clears the rows.
create table if not exists public.hac_listing_stage (
  run_key text not null,
  kind text not null check (kind in ('all','cancelled')),
  page integer not null check (page between 1 and 1000),
  last_page integer not null check (last_page between 1 and 1000),
  total integer not null check (total >= 0),
  brands jsonb not null default '[]'::jsonb check (jsonb_typeof(brands) = 'array'),
  fetched_at timestamptz not null default now(),
  primary key (run_key, kind, page)
);
alter table public.hac_listing_stage enable row level security;
revoke all on public.hac_listing_stage from anon, authenticated;

create table if not exists public.hac_sync_lock (
  id integer primary key default 1 check (id = 1),
  locked_until timestamptz not null default 'epoch'
);
insert into public.hac_sync_lock(id) values (1) on conflict do nothing;
alter table public.hac_sync_lock enable row level security;
revoke all on public.hac_sync_lock from anon, authenticated;

-- One running batch at a time; the lock expires by itself if a call dies.
create or replace function public.hac_sync_try_lock(p_seconds integer default 170)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.hac_sync_lock set locked_until = now() + make_interval(secs => least(greatest(p_seconds, 10), 600))
   where id = 1 and locked_until < now();
  return found;
end $$;
create or replace function public.hac_sync_unlock()
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.hac_sync_lock set locked_until = 'epoch' where id = 1;
$$;
revoke all on function public.hac_sync_try_lock(integer), public.hac_sync_unlock() from public, anon, authenticated;
grant execute on function public.hac_sync_try_lock(integer), public.hac_sync_unlock() to service_role;
grant select, insert, update, delete on public.hac_listing_stage to service_role;

-- Nightly window: every 5 minutes from 21:00 to 22:55 UTC (02:30-04:25 Colombo). A full list is about
-- 160 pages, roughly 5 calls; later calls in the window see the finished run and skip without touching HAC.
select cron.unschedule(jobid) from cron.job where jobname = 'hac-directory-sync';
select cron.schedule(
  'hac-directory-sync',
  '*/5 21-22 * * *',
  $job$select net.http_post(url := 'https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-hac-sync', body := '{}'::jsonb, headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 10000)$job$
);
