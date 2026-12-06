
create table if not exists public.source_directory (
  source_key text primary key check (source_key ~ '^[a-z][a-z0-9_]{2,49}$'),
  display_name text not null check (length(display_name) between 3 and 120),
  publisher_name text not null check (length(publisher_name) between 3 and 140),
  source_family text not null check (source_family in ('halal_certification','boycott_reference')),
  official_url text not null check (official_url ~ '^https://[^[:space:]]+$'),
  lookup_url text not null check (lookup_url ~ '^https://[^[:space:]]+$'),
  access_mode text not null check (access_mode in ('manual_official_lookup','official_readable_page','partner_feed_required')),
  publication_permission_confirmed boolean not null default false,
  feed_status text not null default 'not_connected' check (feed_status in ('not_connected','pending_review','connected','stale','blocked')),
  last_successful_sync_at timestamptz,
  last_reviewed_at timestamptz,
  latest_snapshot_count integer not null default 0 check (latest_snapshot_count >= 0),
  freshness_hours integer not null default 168 check (freshness_hours between 1 and 8760),
  sort_order integer not null default 100,
  is_visible boolean not null default true,
  status_message text not null default '' check (length(status_message) <= 600),
  updated_at timestamptz not null default now(),
  constraint only_authorized_live_feed check (
    feed_status <> 'connected'
    or (publication_permission_confirmed and last_successful_sync_at is not null)
  ),
  constraint no_unlicensed_published_records check (
    publication_permission_confirmed or latest_snapshot_count = 0
  )
);
alter table public.source_directory enable row level security;
drop policy if exists source_directory_public_read on public.source_directory;
create policy source_directory_public_read on public.source_directory
  for select to anon, authenticated using (is_visible);
revoke all on table public.source_directory from public, anon, authenticated;
grant select on table public.source_directory to anon, authenticated;
create index if not exists source_directory_visible_sort_idx
  on public.source_directory (sort_order, source_key) where is_visible;

create table if not exists private.source_sync_runs (
  id bigint generated always as identity primary key,
  source_key text not null references public.source_directory(source_key),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  outcome text not null check (outcome in ('blocked','failed','staged','reviewed','published')),
  records_received integer not null default 0 check (records_received >= 0),
  records_published integer not null default 0 check (records_published >= 0),
  schema_version text,
  content_sha256 text check (content_sha256 is null or content_sha256 ~ '^[0-9a-f]{64}$'),
  details text not null default '' check (length(details) <= 1000),
  constraint complete_run_has_finish check (outcome not in ('reviewed','published') or finished_at is not null)
);
alter table private.source_sync_runs enable row level security;
revoke all on table private.source_sync_runs from public, anon, authenticated;
revoke all on sequence private.source_sync_runs_id_seq from public, anon, authenticated;
create index if not exists source_sync_runs_source_time_idx on private.source_sync_runs(source_key,started_at desc);

insert into public.source_directory
(source_key,display_name,publisher_name,source_family,official_url,lookup_url,access_mode,feed_status,sort_order,status_message)
values
('hac_index','HAC Halal Index','Halal Assessment Council (Sri Lanka)','halal_certification',
 'https://www.hac.lk/','https://www.vn1.hac.lk/en/company','official_readable_page','not_connected',10,
 'Official lookup available. Automated certification feed and product-level coverage are not connected.'),
('hcc_registry','HCC Certificate Verification','Halal Conformity Center (international)','halal_certification',
 'https://halalcc.org/','https://halalcc.org/verify','manual_official_lookup','blocked',20,
 'Separate international certifier, not the Sri Lankan HAC. Certificate lookup is rate-limited; use official manual verification.'),
('bds_guide','BDS Priority Target Guide','BDS National Committee','boycott_reference',
 'https://bdsmovement.net/','https://www.bdsmovement.net/Guide-to-BDS-Boycott','official_readable_page','not_connected',30,
 'Official campaign guidance; no live licensed machine-readable feed is connected.'),
('no_thanks','No Thanks','BashSquare','boycott_reference',
 'https://bashsquare.com/','https://bashsquare.com/projects/no-thanks','partner_feed_required','not_connected',40,
 'No official reusable data feed or exact export schema verified. Do not label third-party data as No Thanks.')
on conflict (source_key) do nothing;
