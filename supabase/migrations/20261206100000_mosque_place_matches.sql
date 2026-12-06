-- Muslim Lanka v26: remember which Google place matches each OpenStreetMap mosque.
-- Stores only Google place IDs (allowed to be kept indefinitely) and "no match" results,
-- never Google photos or other Places content. Only the Edge Function (service role) can use it.
begin;

create table private.mosque_place_matches (
  osm_key text primary key check (osm_key ~ '^(node|way|relation)/[0-9]{1,15}$'),
  place_id text check (place_id is null or place_id ~ '^[A-Za-z0-9_-]{10,255}$'),
  checked_at timestamptz not null default now()
);
alter table private.mosque_place_matches enable row level security;
revoke all on table private.mosque_place_matches from public, anon, authenticated;

create function public.mosque_place_get(p_osm_key text)
 returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('place_id',m.place_id,'checked_at',m.checked_at)
  from private.mosque_place_matches m where m.osm_key=p_osm_key
$$;

create function public.mosque_place_put(p_osm_key text, p_place_id text)
 returns void language sql security definer set search_path='' as $$
  insert into private.mosque_place_matches(osm_key,place_id,checked_at) values(p_osm_key,p_place_id,now())
  on conflict (osm_key) do update set place_id=excluded.place_id, checked_at=now()
$$;

revoke all on function public.mosque_place_get(text) from public, anon, authenticated;
revoke all on function public.mosque_place_put(text,text) from public, anon, authenticated;
grant execute on function public.mosque_place_get(text) to service_role;
grant execute on function public.mosque_place_put(text,text) to service_role;

commit;
