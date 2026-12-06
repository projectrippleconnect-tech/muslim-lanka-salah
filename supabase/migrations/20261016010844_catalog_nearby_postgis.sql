-- Muslim Lanka additive nearby search. Apply once after the installed catalog.
-- No records or permissions on private information are added.
-- Returns only the existing published directory projection under caller RLS.
begin;
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
grant usage on schema extensions to anon,authenticated;
create index catalog_outlet_geography_idx on public.catalog_entries using gist
 ((extensions.st_setsrid(extensions.st_makepoint(longitude,latitude),4326)::extensions.geography))
 where status='published' and kind='outlet' and latitude is not null and longitude is not null;
create function public.catalog_nearby(
 p_lat double precision,p_lng double precision,p_radius double precision default 25000,
 p_query text default '',p_city text default '',p_limit integer default 31,
 p_after_distance double precision default null,p_after_id uuid default null)
 returns table(entry jsonb,distance_m double precision)
 language plpgsql stable security invoker set search_path='' as $$
begin
 if p_lat is null or not(p_lat between -90 and 90) or p_lng is null or not(p_lng between -180 and 180)
 or p_radius is null or not(p_radius between 100 and 100000) or p_limit is null or p_limit<1 or p_limit>31
 or p_query is null or char_length(p_query)>120 or p_city is null or char_length(p_city)>100
 or (p_after_distance is null)<>(p_after_id is null)
 or (p_after_distance is not null and not(p_after_distance between 0 and p_radius))
 then raise exception 'Invalid nearby search bounds' using errcode='22023';end if;
 return query
 with candidates as (
 select e.id,extensions.st_distance(
 extensions.st_setsrid(extensions.st_makepoint(e.longitude,e.latitude),4326)::extensions.geography,
 extensions.st_setsrid(extensions.st_makepoint(p_lng,p_lat),4326)::extensions.geography) as meters
 from public.catalog_entries e
 where e.status='published' and e.kind='outlet' and e.latitude is not null and e.longitude is not null
 and extensions.st_dwithin(
 extensions.st_setsrid(extensions.st_makepoint(e.longitude,e.latitude),4326)::extensions.geography,
 extensions.st_setsrid(extensions.st_makepoint(p_lng,p_lat),4326)::extensions.geography,p_radius)
 and (trim(p_city)='' or lower(e.city)=lower(p_city))
 and (trim(p_query)='' or e.search_document @@ (
 select to_tsquery('simple',string_agg(quote_literal(t)||':*',' & '))
 from unnest(tsvector_to_array(to_tsvector('simple',p_query))) t)))
 select to_jsonb(v),c.meters from candidates c join public.directory_entries v on v.id=c.id
 where p_after_distance is null or (c.meters,c.id)>(p_after_distance,p_after_id)
 order by c.meters,c.id limit p_limit;
end $$;
revoke all on function public.catalog_nearby(double precision,double precision,double precision,text,text,integer,double precision,uuid) from public;
grant execute on function public.catalog_nearby(double precision,double precision,double precision,text,text,integer,double precision,uuid) to anon,authenticated;
commit;
