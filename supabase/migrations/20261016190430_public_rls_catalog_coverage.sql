
create or replace function public.public_catalog_coverage()
returns jsonb
language sql stable security invoker
set search_path=''
as $$
  select jsonb_build_object(
    'published_products',count(*) filter (where kind='product'),
    'published_restaurants',count(*) filter (where kind='outlet'),
    'last_catalog_update',max(updated_at)
  )
  from public.catalog_entries
  where status='published'
$$;
revoke all on function public.public_catalog_coverage() from public,anon,authenticated;
grant execute on function public.public_catalog_coverage() to anon,authenticated;
comment on function public.public_catalog_coverage() is 'Read-only, RLS-respecting published-catalog coverage; published is not equivalent to certified.';
