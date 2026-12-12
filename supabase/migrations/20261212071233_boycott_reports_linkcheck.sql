-- v57: boycott check, phases 2 and 3.
--  bc_reports      "this brand is missing" / "this is wrong" reports from readers (a hashed device id, no personal data).
--                  Private: staff read them in the dashboard; nothing is published from a report without a person checking it.
--  bc_link_checks  monthly check of every source and evidence link (HTTP status only). Private, for staff.
--  bc_report()             called by the server with the service role: 5 reports a day per device, one per brand.
--  bc_linkcheck_due()      the links to check, only when the last full check is more than 25 days old.
--  bc_linkcheck_record()   stores the results.
-- To stop the monthly check: select cron.unschedule(jobid) from cron.job where jobname = 'bc-linkcheck';

create table if not exists public.bc_reports (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('missing', 'wrong', 'outdated', 'other')),
  entity_key text references public.bc_entities(key) on delete set null,
  barcode text check (barcode is null or barcode ~ '^[0-9]{8,14}$'),
  brand text check (brand is null or char_length(brand) between 1 and 100),
  note text check (note is null or char_length(note) <= 300),
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  handled boolean not null default false,
  created_at timestamptz not null default now(),
  check (entity_key is not null or barcode is not null or brand is not null)
);
create index if not exists bc_reports_device_idx on public.bc_reports (device_hash, created_at desc);
create index if not exists bc_reports_open_idx on public.bc_reports (handled, created_at desc);
create index if not exists bc_reports_entity_idx on public.bc_reports (entity_key);

create table if not exists public.bc_link_checks (
  url text primary key check (url ~ '^https://[^\s]+$' and length(url) < 400),
  status integer,
  ok boolean not null,
  error text check (error is null or char_length(error) <= 200),
  checked_at timestamptz not null default now()
);

alter table public.bc_reports enable row level security;
alter table public.bc_link_checks enable row level security;
revoke all on public.bc_reports, public.bc_link_checks from public, anon, authenticated;

create or replace function public.bc_report(p_kind text, p_entity text, p_barcode text, p_brand text, p_note text, p_device_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_brand text := nullif(btrim(p_brand), ''); v_note text := nullif(btrim(p_note), ''); v_code text := nullif(btrim(p_barcode), '');
begin
 if p_kind is null or p_kind not in ('missing', 'wrong', 'outdated', 'other') or p_device_hash is null or p_device_hash !~ '^[0-9a-f]{64}$'
   or (v_code is not null and v_code !~ '^[0-9]{8,14}$') or char_length(coalesce(v_brand, '')) > 100 or char_length(coalesce(v_note, '')) > 300
   or (p_entity is null and v_code is null and v_brand is null)
 then raise exception 'Invalid report' using errcode = '22023'; end if;
 if p_entity is not null and not exists (select 1 from public.bc_entities where key = p_entity) then raise no_data_found; end if;
 if (select count(*) from public.bc_reports where device_hash = p_device_hash and created_at > now() - interval '1 day') >= 5
 then raise exception 'Too many reports' using errcode = '54000'; end if;
 if exists (select 1 from public.bc_reports where device_hash = p_device_hash and created_at > now() - interval '30 days'
            and kind = p_kind and coalesce(entity_key, '') = coalesce(p_entity, '') and coalesce(barcode, '') = coalesce(v_code, '')
            and lower(coalesce(brand, '')) = lower(coalesce(v_brand, '')))
 then return jsonb_build_object('saved', false); end if;
 insert into public.bc_reports(kind, entity_key, barcode, brand, note, device_hash) values (p_kind, p_entity, v_code, v_brand, v_note, p_device_hash);
 return jsonb_build_object('saved', true);
end $$;
revoke all on function public.bc_report(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.bc_report(text, text, text, text, text, text) to service_role;

create or replace function public.bc_linkcheck_due()
returns jsonb language sql stable security definer set search_path = '' as $$
 with urls as (
   select url from public.bc_sources
   union select evidence_url from public.bc_links where status = 'published'
   union select evidence_url from public.bc_operators where status = 'published')
 select case when coalesce((select min(checked_at) from public.bc_link_checks c where c.url in (select url from urls)), 'epoch'::timestamptz) > now() - interval '25 days'
             and not exists (select 1 from urls where url not in (select url from public.bc_link_checks))
        then '[]'::jsonb
        else coalesce((select jsonb_agg(url order by url) from urls), '[]'::jsonb) end
$$;
revoke all on function public.bc_linkcheck_due() from public, anon, authenticated;
grant execute on function public.bc_linkcheck_due() to service_role;

-- p_results: [{"url": "https://..", "status": 200, "ok": true, "error": null}, ...]
create or replace function public.bc_linkcheck_record(p_results jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
 if jsonb_typeof(p_results) <> 'array' or jsonb_array_length(p_results) > 300 then raise exception 'Invalid results' using errcode = '22023'; end if;
 insert into public.bc_link_checks(url, status, ok, error, checked_at)
 select x.url, x.status, coalesce(x.ok, false), left(x.error, 200), now()
 from jsonb_to_recordset(p_results) as x(url text, status integer, ok boolean, error text)
 where x.url ~ '^https://[^\s]+$' and length(x.url) < 400
 on conflict (url) do update set status = excluded.status, ok = excluded.ok, error = excluded.error, checked_at = excluded.checked_at;
 get diagnostics v_n = row_count;
 return jsonb_build_object('saved', v_n);
end $$;
revoke all on function public.bc_linkcheck_record(jsonb) from public, anon, authenticated;
grant execute on function public.bc_linkcheck_record(jsonb) to service_role;

-- Monthly, on the 1st at 03:17 UTC. The server checks only when bc_linkcheck_due() returns links, so extra calls do nothing.
do $$ begin
 if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
  perform cron.unschedule(jobid) from cron.job where jobname = 'bc-linkcheck';
  perform cron.schedule('bc-linkcheck', '17 3 1 * *',
   $job$select net.http_post(url := 'https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-web?api=bc-linkcheck', body := '{}'::jsonb, headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 120000)$job$);
 end if;
end $$;
