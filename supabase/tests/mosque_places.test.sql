-- Expects one row "t|t|t|t": store, negative cache, missing, and anon/authenticated blocked.
grant usage on schema public to service_role;
set role service_role;
select public.mosque_place_put('way/123','ChIJabcdefghijk');
select public.mosque_place_put('node/9',null);
reset role;
\o /dev/null
\o
select (public.mosque_place_get('way/123')->>'place_id')='ChIJabcdefghijk',
       public.mosque_place_get('node/9')->>'place_id' is null,
       public.mosque_place_get('way/999') is null,
       not has_function_privilege('anon','public.mosque_place_get(text)','execute') and not has_function_privilege('authenticated','public.mosque_place_put(text,text)','execute');
