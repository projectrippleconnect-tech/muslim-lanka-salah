-- HAC directory mirror (v29). Owner decision 2026-12-06: mirror the public HAC website (hac.lk) nightly.
-- Written by the nightly GitHub Action through hac_ingest (service role only); read by the app through
-- hac_directory_public (anon). Facts only: names, status, categories, outlets with map pins, excluded items.
-- NOT APPLIED until the owner approves (AGENTS.md rule 5).

create table if not exists public.hac_brands (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{0,119}$'),
  name text not null check (char_length(name) between 1 and 160),
  company text not null default '' check (char_length(company) <= 200),
  status text not null check (status in ('certified','cancelled','unknown','delisted')),
  status_text text not null default '' check (char_length(status_text) <= 80),
  categories jsonb not null default '[]'::jsonb check (jsonb_typeof(categories) = 'array'),
  excluded text[] not null default '{}',
  source_url text not null check (source_url ~ '^https://www\.hac\.lk/en/brand/[a-z0-9-]+$'),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  status_changed_at timestamptz not null default now()
);

create table if not exists public.hac_outlets (
  id bigint generated always as identity primary key,
  brand_slug text not null references public.hac_brands(slug) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  address text not null default '' check (char_length(address) <= 240),
  lat double precision check (lat is null or lat between 5.5 and 10.2),
  lng double precision check (lng is null or lng between 79.3 and 82.2),
  check ((lat is null) = (lng is null))
);
create index if not exists hac_outlets_brand_idx on public.hac_outlets(brand_slug);

create table if not exists public.hac_sync_runs (
  id bigint generated always as identity primary key,
  received_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  discovery text not null default 'seed',
  complete boolean not null default false,
  brands integer not null default 0,
  accepted boolean not null,
  changes integer not null default 0,
  note text not null default ''
);

create table if not exists public.hac_changes (
  id bigint generated always as identity primary key,
  run_id bigint not null references public.hac_sync_runs(id) on delete cascade,
  brand_slug text not null,
  change_type text not null check (change_type in ('added','status','renamed','company','categories','excluded','outlets','delisted','relisted')),
  old_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default now()
);
create index if not exists hac_changes_created_idx on public.hac_changes(created_at desc);
create index if not exists hac_changes_run_idx on public.hac_changes(run_id);

alter table public.hac_brands enable row level security;
alter table public.hac_outlets enable row level security;
alter table public.hac_sync_runs enable row level security;
alter table public.hac_changes enable row level security;

-- Public read of the mirrored facts; no public writes anywhere. Sync runs stay private.
drop policy if exists hac_brands_public_read on public.hac_brands;
create policy hac_brands_public_read on public.hac_brands for select to anon, authenticated using (true);
drop policy if exists hac_outlets_public_read on public.hac_outlets;
create policy hac_outlets_public_read on public.hac_outlets for select to anon, authenticated using (true);
drop policy if exists hac_changes_public_read on public.hac_changes;
create policy hac_changes_public_read on public.hac_changes for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.hac_brands, public.hac_outlets, public.hac_changes, public.hac_sync_runs from anon, authenticated;
revoke all on public.hac_sync_runs from anon, authenticated;
grant select on public.hac_brands, public.hac_outlets, public.hac_changes to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- hac_ingest: compare one snapshot with the stored mirror, record changes, apply. Refuses snapshots
-- that look broken (a site redesign, an outage) so the app keeps the last good data.
create or replace function public.hac_ingest(p_snapshot jsonb, p_force boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_run bigint;
  v_brands jsonb := p_snapshot->'brands';
  v_complete boolean := coalesce((p_snapshot->>'complete')::boolean, false);
  v_discovery text := coalesce(p_snapshot->>'discovery', 'seed');
  v_current int;
  v_incoming int;
  v_flips int := 0;
  v_was_certified int := 0;
  v_changes int := 0;
  b jsonb;
  v_slug text;
  v_old public.hac_brands%rowtype;
  v_found boolean;
  v_status text;
  v_cats jsonb;
  v_excl text[];
  v_outlets jsonb;
  v_old_outlets jsonb;
  v_company text;
  v_note text := '';
begin
  if p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object' or coalesce(p_snapshot->>'format','') <> '1'
     or v_brands is null or jsonb_typeof(v_brands) <> 'array' then
    raise exception 'hac_ingest: malformed snapshot';
  end if;
  v_incoming := jsonb_array_length(v_brands);
  if v_incoming = 0 or v_incoming > 5000 then raise exception 'hac_ingest: brand count out of range'; end if;
  if v_discovery not in ('seed','list','list_failed') then raise exception 'hac_ingest: bad discovery'; end if;

  -- Validate every brand before touching anything.
  for b in select * from jsonb_array_elements(v_brands) loop
    if jsonb_typeof(b) <> 'object'
       or coalesce(b->>'slug','') !~ '^[a-z0-9][a-z0-9-]{0,119}$'
       or char_length(coalesce(b->>'name','')) not between 1 and 160
       or coalesce(b->>'status','') not in ('certified','cancelled','unknown')
       or jsonb_typeof(coalesce(b->'categories','[]'::jsonb)) <> 'array'
       or jsonb_typeof(coalesce(b->'outlets','[]'::jsonb)) <> 'array'
       or jsonb_typeof(coalesce(b->'excluded','[]'::jsonb)) <> 'array'
       or jsonb_array_length(coalesce(b->'outlets','[]'::jsonb)) > 500 then
      raise exception 'hac_ingest: invalid brand %', left(coalesce(b->>'slug','?'), 120);
    end if;
  end loop;
  if (select count(distinct x->>'slug') from jsonb_array_elements(v_brands) x) <> v_incoming then
    raise exception 'hac_ingest: duplicate slugs';
  end if;

  -- Safety checks (skipped only with p_force, which the nightly job never sets).
  select count(*) into v_current from public.hac_brands where status <> 'delisted';
  select count(*) filter (where h.status = 'certified'),
         count(*) filter (where h.status = 'certified' and x->>'status' <> 'certified')
    into v_was_certified, v_flips
    from jsonb_array_elements(v_brands) x join public.hac_brands h on h.slug = x->>'slug';
  if not p_force then
    if v_complete and v_current >= 20 and v_incoming < v_current * 0.8 then
      v_note := format('refused: complete snapshot has %s brands, mirror has %s', v_incoming, v_current);
    elsif v_was_certified >= 10 and v_flips > v_was_certified * 0.3 then
      v_note := format('refused: %s of %s certified brands would lose certified status at once', v_flips, v_was_certified);
    end if;
    if v_note <> '' then
      insert into public.hac_sync_runs(started_at, finished_at, discovery, complete, brands, accepted, note)
        values ((p_snapshot->>'started_at')::timestamptz, (p_snapshot->>'finished_at')::timestamptz, v_discovery, v_complete, v_incoming, false, v_note)
        returning id into v_run;
      return jsonb_build_object('ok', false, 'run_id', v_run, 'note', v_note);
    end if;
  end if;

  insert into public.hac_sync_runs(started_at, finished_at, discovery, complete, brands, accepted)
    values ((p_snapshot->>'started_at')::timestamptz, (p_snapshot->>'finished_at')::timestamptz, v_discovery, v_complete, v_incoming, true)
    returning id into v_run;

  for b in select * from jsonb_array_elements(v_brands) loop
    v_slug := b->>'slug';
    v_status := b->>'status';
    v_company := left(coalesce(b->>'company',''), 200);
    select coalesce(jsonb_agg(jsonb_build_object('type', c->>'type', 'slug', c->>'slug', 'name', left(coalesce(c->>'name',''), 80)) order by c->>'type', c->>'slug'), '[]'::jsonb)
      into v_cats
      from jsonb_array_elements(coalesce(b->'categories','[]'::jsonb)) c
      where c->>'type' in ('consumer','industrial') and coalesce(c->>'slug','') ~ '^[a-z0-9-]{1,120}$';
    select coalesce(array_agg(left(e, 80) order by ord), '{}') into v_excl
      from jsonb_array_elements_text(coalesce(b->'excluded','[]'::jsonb)) with ordinality t(e, ord) where ord <= 30 and e <> '';
    select coalesce(jsonb_agg(jsonb_build_object('name', left(o->>'name',160), 'address', left(coalesce(o->>'address',''),240),
             'lat', case when jsonb_typeof(o->'lat') = 'number' and jsonb_typeof(o->'lng') = 'number' and (o->>'lat')::float8 between 5.5 and 10.2 and (o->>'lng')::float8 between 79.3 and 82.2 then round((o->>'lat')::numeric, 6) end,
             'lng', case when jsonb_typeof(o->'lat') = 'number' and jsonb_typeof(o->'lng') = 'number' and (o->>'lat')::float8 between 5.5 and 10.2 and (o->>'lng')::float8 between 79.3 and 82.2 then round((o->>'lng')::numeric, 6) end)
             order by o->>'name', o->>'address'), '[]'::jsonb)
      into v_outlets
      from jsonb_array_elements(coalesce(b->'outlets','[]'::jsonb)) o where char_length(coalesce(o->>'name','')) between 1 and 160;

    select * into v_old from public.hac_brands where slug = v_slug;
    v_found := found;
    if not v_found then
      insert into public.hac_brands(slug, name, company, status, status_text, categories, excluded, source_url)
        values (v_slug, b->>'name', v_company, v_status, left(coalesce(b->>'status_text',''),80), v_cats, v_excl, 'https://www.hac.lk/en/brand/' || v_slug);
      insert into public.hac_changes(run_id, brand_slug, change_type, new_value) values (v_run, v_slug, 'added', jsonb_build_object('status', v_status, 'name', b->>'name'));
      v_changes := v_changes + 1;
    else
      if v_old.status <> v_status then
        insert into public.hac_changes(run_id, brand_slug, change_type, old_value, new_value)
          values (v_run, v_slug, case when v_old.status = 'delisted' then 'relisted' else 'status' end, to_jsonb(v_old.status), to_jsonb(v_status));
        v_changes := v_changes + 1;
      end if;
      if v_old.name <> b->>'name' then
        insert into public.hac_changes(run_id, brand_slug, change_type, old_value, new_value) values (v_run, v_slug, 'renamed', to_jsonb(v_old.name), to_jsonb(b->>'name'));
        v_changes := v_changes + 1;
      end if;
      if v_company <> '' and v_old.company <> v_company then
        if v_old.company <> '' then
          insert into public.hac_changes(run_id, brand_slug, change_type, old_value, new_value) values (v_run, v_slug, 'company', to_jsonb(v_old.company), to_jsonb(v_company));
          v_changes := v_changes + 1;
        end if;
      end if;
      if v_old.categories <> v_cats then
        insert into public.hac_changes(run_id, brand_slug, change_type, old_value, new_value) values (v_run, v_slug, 'categories', v_old.categories, v_cats);
        v_changes := v_changes + 1;
      end if;
      if v_old.excluded <> v_excl then
        insert into public.hac_changes(run_id, brand_slug, change_type, old_value, new_value) values (v_run, v_slug, 'excluded', to_jsonb(v_old.excluded), to_jsonb(v_excl));
        v_changes := v_changes + 1;
      end if;
      update public.hac_brands set
        name = b->>'name',
        company = case when v_company <> '' then v_company else company end,
        status = v_status,
        status_text = left(coalesce(b->>'status_text',''),80),
        categories = v_cats,
        excluded = v_excl,
        last_seen_at = now(),
        status_changed_at = case when status <> v_status then now() else status_changed_at end
      where slug = v_slug;
    end if;

    select coalesce(jsonb_agg(jsonb_build_object('name', name, 'address', address, 'lat', round(lat::numeric, 6), 'lng', round(lng::numeric, 6)) order by name, address), '[]'::jsonb)
      into v_old_outlets from public.hac_outlets where brand_slug = v_slug;
    if v_old_outlets <> v_outlets then
      if v_found then
        insert into public.hac_changes(run_id, brand_slug, change_type, old_value, new_value)
          values (v_run, v_slug, 'outlets', jsonb_build_object('count', jsonb_array_length(v_old_outlets)), jsonb_build_object('count', jsonb_array_length(v_outlets)));
        v_changes := v_changes + 1;
      end if;
      delete from public.hac_outlets where brand_slug = v_slug;
      insert into public.hac_outlets(brand_slug, name, address, lat, lng)
        select v_slug, o->>'name', o->>'address', (o->>'lat')::float8, (o->>'lng')::float8 from jsonb_array_elements(v_outlets) o;
    end if;
  end loop;

  -- A brand page that now answers "not found" is no longer listed by HAC.
  for v_slug in select jsonb_array_elements_text(coalesce(p_snapshot->'missing','[]'::jsonb)) loop
    update public.hac_brands set status = 'delisted', status_changed_at = now() where slug = v_slug and status <> 'delisted';
    if found then
      insert into public.hac_changes(run_id, brand_slug, change_type, new_value) values (v_run, v_slug, 'delisted', to_jsonb('not found on hac.lk'::text));
      v_changes := v_changes + 1;
    end if;
  end loop;

  -- Only a complete listing may conclude that brands it did not contain are gone.
  if v_complete then
    for v_slug in
      select h.slug from public.hac_brands h
      where h.status <> 'delisted' and not exists (select 1 from jsonb_array_elements(v_brands) x where x->>'slug' = h.slug)
    loop
      update public.hac_brands set status = 'delisted', status_changed_at = now() where slug = v_slug;
      insert into public.hac_changes(run_id, brand_slug, change_type, new_value) values (v_run, v_slug, 'delisted', to_jsonb('not in HAC listing'::text));
      v_changes := v_changes + 1;
    end loop;
  end if;

  update public.hac_sync_runs set changes = v_changes where id = v_run;
  return jsonb_build_object('ok', true, 'run_id', v_run, 'brands', v_incoming, 'changes', v_changes);
end;
$$;

revoke all on function public.hac_ingest(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.hac_ingest(jsonb, boolean) to service_role;

-- ---------------------------------------------------------------------------------------------
-- hac_directory_public: the whole mirror in one compact object for the app (cached by the Edge Function).
-- Brands delisted more than 180 days ago are left out.
create or replace function public.hac_directory_public()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'format', 1,
    'source', 'https://www.hac.lk',
    'synced_at', (select max(finished_at) from public.hac_sync_runs where accepted),
    'checked_at', (select max(received_at) from public.hac_sync_runs),
    'brands', coalesce((
      select jsonb_agg(jsonb_build_object(
        's', h.slug, 'n', h.name, 'c', h.company, 'st', h.status,
        'cat', coalesce((select jsonb_agg(c->>'slug') from jsonb_array_elements(h.categories) c), '[]'::jsonb),
        'x', to_jsonb(h.excluded),
        'o', coalesce((select jsonb_agg(jsonb_build_array(o.name, o.address, o.lat, o.lng) order by o.name) from public.hac_outlets o where o.brand_slug = h.slug), '[]'::jsonb),
        'ch', h.status_changed_at
      ) order by lower(h.name))
      from public.hac_brands h
      where h.status <> 'delisted' or h.status_changed_at > now() - interval '180 days'
    ), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_object_agg(slug, name) from (
        select distinct on (c->>'slug') c->>'slug' as slug, c->>'name' as name
        from public.hac_brands h, jsonb_array_elements(h.categories) c
        where h.status <> 'delisted' order by c->>'slug', c->>'name') t
    ), '{}'::jsonb),
    'changes', coalesce((
      select jsonb_agg(jsonb_build_object('s', x.brand_slug, 't', x.change_type, 'v', x.new_value, 'at', x.created_at) order by x.created_at desc)
      from (select * from public.hac_changes where created_at > now() - interval '30 days' and change_type in ('added','status','delisted','relisted','excluded') order by created_at desc limit 60) x
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.hac_directory_public() from public;
grant execute on function public.hac_directory_public() to anon, authenticated, service_role;
