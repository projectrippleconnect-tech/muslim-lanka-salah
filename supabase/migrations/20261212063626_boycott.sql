-- v56: boycott scanner. Named sources, their own boycott levels and wording, ownership chains with evidence, and who runs a
-- brand in Sri Lanka. The app never makes its own verdict: every label comes from a source row. Public read only through
-- bc_public(), which returns published rows. Data comes from data/boycott/seed.json via tools/boycott/seed_sql.py.

create schema if not exists private;

create table if not exists public.bc_sources (
  key text primary key check (key ~ '^[a-z0-9][a-z0-9_]{1,59}$'),
  name text not null check (length(name) between 3 and 200),
  publisher text not null check (length(publisher) between 2 and 200),
  url text not null check (url ~ '^https://[^\s]+$' and length(url) < 400),
  kind text not null check (kind in ('boycott_call', 'research_database')),
  published_on date,
  checked_on date not null,
  note text check (note is null or length(note) <= 500)
);

create table if not exists public.bc_entities (
  key text primary key check (key ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  name text not null check (length(name) between 1 and 200),
  kind text not null check (kind in ('company', 'brand', 'product_group')),
  aliases text[] not null default '{}' check (cardinality(aliases) <= 30),
  -- Sri Lanka presence: sold here, an online service used here, not sold here, or null (not known).
  lk text check (lk in ('sold', 'online', 'not_sold')),
  lk_note text check (lk_note is null or length(lk_note) <= 300)
);

create table if not exists public.bc_listings (
  id bigint generated always as identity primary key,
  entity_key text not null references public.bc_entities(key) on delete cascade,
  source_key text not null references public.bc_sources(key) on delete restrict,
  level text not null check (level in ('bds_consumer', 'bds_organic', 'bds_pressure', 'bds_campaign', 'un_database', 'research')),
  reason text not null check (length(reason) between 20 and 800),
  quote text check (quote is null or length(quote) <= 200),
  checked_on date not null,
  status text not null default 'published' check (status in ('published', 'pending', 'withdrawn')),
  updated_at timestamptz not null default now(),
  unique (entity_key, source_key, level)
);

create table if not exists public.bc_links (
  id bigint generated always as identity primary key,
  child_key text not null references public.bc_entities(key) on delete cascade,
  parent_key text not null references public.bc_entities(key) on delete cascade,
  relation text not null check (relation in ('owned_by', 'subsidiary_of', 'licensed_from', 'franchise_of', 'made_by')),
  detail text check (detail is null or length(detail) <= 400),
  evidence_url text not null check (evidence_url ~ '^https://[^\s]+$' and length(evidence_url) < 400),
  evidence_name text check (evidence_name is null or length(evidence_name) <= 120),
  checked_on date not null,
  status text not null default 'published' check (status in ('published', 'pending', 'withdrawn')),
  check (child_key <> parent_key),
  unique (child_key, parent_key, relation)
);

create table if not exists public.bc_operators (
  id bigint generated always as identity primary key,
  entity_key text not null references public.bc_entities(key) on delete cascade,
  operator text not null check (length(operator) between 2 and 160),
  detail text check (detail is null or length(detail) <= 400),
  evidence_url text not null check (evidence_url ~ '^https://[^\s]+$' and length(evidence_url) < 400),
  evidence_name text check (evidence_name is null or length(evidence_name) <= 120),
  as_of date not null,
  checked_on date not null,
  status text not null default 'published' check (status in ('published', 'pending', 'withdrawn')),
  unique (entity_key, operator)
);

alter table public.bc_sources enable row level security;
alter table public.bc_entities enable row level security;
alter table public.bc_listings enable row level security;
alter table public.bc_links enable row level security;
alter table public.bc_operators enable row level security;
revoke all on public.bc_sources, public.bc_entities, public.bc_listings, public.bc_links, public.bc_operators from anon, authenticated;

-- A listing's change time, for "this brand's status changed" notices in the app.
create or replace function private.bc_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end$$;
drop trigger if exists bc_listings_touch on public.bc_listings;
create trigger bc_listings_touch before update on public.bc_listings for each row
  when (old.level is distinct from new.level or old.status is distinct from new.status or old.reason is distinct from new.reason)
  execute function private.bc_touch();

create or replace function public.bc_public()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'format', 1,
    'as_of', (select max(checked_on) from public.bc_listings where status = 'published'),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('key', s.key, 'name', s.name, 'publisher', s.publisher, 'url', s.url, 'kind', s.kind,
        'published_on', s.published_on, 'checked_on', s.checked_on, 'note', s.note) order by s.key) from public.bc_sources s), '[]'::jsonb),
    'entities', coalesce((select jsonb_agg(jsonb_build_object('key', e.key, 'name', e.name, 'kind', e.kind, 'aliases', to_jsonb(e.aliases), 'lk', e.lk, 'lk_note', e.lk_note) order by e.key)
        from public.bc_entities e), '[]'::jsonb),
    'listings', coalesce((select jsonb_agg(jsonb_build_object('entity', l.entity_key, 'source', l.source_key, 'level', l.level, 'reason', l.reason,
        'quote', l.quote, 'checked_on', l.checked_on, 'changed_at', l.updated_at) order by l.entity_key, l.level)
        from public.bc_listings l where l.status = 'published'), '[]'::jsonb),
    'links', coalesce((select jsonb_agg(jsonb_build_object('child', k.child_key, 'parent', k.parent_key, 'relation', k.relation, 'detail', k.detail,
        'evidence_url', k.evidence_url, 'evidence_name', k.evidence_name, 'checked_on', k.checked_on) order by k.child_key, k.parent_key)
        from public.bc_links k where k.status = 'published'), '[]'::jsonb),
    'operators', coalesce((select jsonb_agg(jsonb_build_object('entity', o.entity_key, 'operator', o.operator, 'detail', o.detail,
        'evidence_url', o.evidence_url, 'evidence_name', o.evidence_name, 'as_of', o.as_of) order by o.entity_key)
        from public.bc_operators o where o.status = 'published'), '[]'::jsonb)
  );
$$;
revoke all on function public.bc_public() from public;
grant execute on function public.bc_public() to anon, authenticated, service_role;
