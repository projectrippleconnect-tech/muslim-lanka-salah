-- v59 hardening.
-- 1. LIVE: the daily "HAC halal list update" item was dated 8 pm Colombo time on the day of the change. The HAC copy runs
--    at about 3 am, so the item was dated in the future and sorted above newer news. It now takes the time of the last
--    change it reports (never later than now), and items already dated in the future are moved back to when they were made.
-- 2. Indexes for two boycott foreign keys the database advisor flagged.
create or replace function public.live_hac_digest()
 returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.live_sources; d record; v_made integer := 0; parts_en text[]; parts_ta text[]; parts_si text[]; v_names text; v_title text;
begin
 select * into s from public.live_sources where id = 'hac';
 if not found or not s.enabled then return jsonb_build_object('made', 0); end if;
 for d in
   select (c.created_at at time zone 'Asia/Colombo')::date as day,
          count(*) filter (where c.change_type = 'added') as added,
          count(*) filter (where c.change_type = 'status' and c.new_value #>> '{}' = 'cancelled') as cancelled,
          count(*) filter (where (c.change_type = 'status' and c.new_value #>> '{}' = 'certified') or c.change_type = 'relisted') as again,
          count(*) filter (where c.change_type = 'delisted') as gone,
          string_agg(distinct b.name, ', ') filter (where c.change_type in ('added','status','relisted','delisted')) as names,
          max(c.created_at) as last_at
   from public.hac_changes c left join public.hac_brands b on b.slug = c.brand_slug
   where c.created_at > now() - interval '3 days' and c.change_type in ('added','status','relisted','delisted')
   group by 1
 loop
   continue when d.added > 60 or (d.added + d.cancelled + d.again + d.gone) = 0;
   continue when exists (select 1 from public.live_items where source_id = 'hac' and source_key = 'hac:' || d.day);
   parts_en := '{}'; parts_ta := '{}'; parts_si := '{}';
   if d.added > 0 then parts_en := parts_en || (d.added || ' added'); parts_ta := parts_ta || (d.added || ' சேர்க்கப்பட்டது'); parts_si := parts_si || (d.added || ' එක් කළා'); end if;
   if d.cancelled > 0 then parts_en := parts_en || (d.cancelled || ' cancelled by HAC'); parts_ta := parts_ta || (d.cancelled || ' HAC ரத்து செய்தது'); parts_si := parts_si || (d.cancelled || ' HAC අවලංගු කළ'); end if;
   if d.again > 0 then parts_en := parts_en || (d.again || ' HAC certified again'); parts_ta := parts_ta || (d.again || ' மீண்டும் HAC சான்றளிக்கப்பட்டது'); parts_si := parts_si || (d.again || ' නැවත HAC සහතික කළ'); end if;
   if d.gone > 0 then parts_en := parts_en || (d.gone || ' no longer listed by HAC'); parts_ta := parts_ta || (d.gone || ' HAC பட்டியலில் இனி இல்லை'); parts_si := parts_si || (d.gone || ' HAC ලැයිස්තුවේ තවදුරටත් නැත'); end if;
   v_names := left(coalesce(d.names, ''), 380);
   insert into public.live_items (source_id, source_key, source_url, lang, title_en, title_ta, title_si, summary_en, summary_ta, summary_si,
                                  category, published_at, level, status, first_published_at, hash)
   values ('hac', 'hac:' || d.day, s.config->>'home', 'en',
           'HAC halal list update: ' || array_to_string(parts_en, ', '),
           'HAC ஹலால் பட்டியல் புதுப்பிப்பு: ' || array_to_string(parts_ta, ', '),
           'HAC හලාල් ලැයිස්තු යාවත්කාලීනය: ' || array_to_string(parts_si, ', '),
           left(v_names || '. Copied from hac.lk; check the pack for the HAC logo.', 600),
           left(v_names || '. hac.lk இலிருந்து; பொதியில் HAC சின்னத்தைச் சரிபார்க்கவும்.', 600),
           left(v_names || '. hac.lk වෙතින්; ඇසුරුමේ HAC ලාංඡනය පරීක්ෂා කරන්න.', 600),
           'halal', least(d.last_at, now()), s.level,
           case when s.level = 'A' then 'published' else 'review' end, case when s.level = 'A' then now() end, md5('hac:' || d.day));
   v_made := v_made + 1;
 end loop;
 update public.live_sources set last_checked_at = now(), last_ok_at = now(), fail_count = 0, last_error = null,
   items_seen = items_seen + v_made, next_check_at = now() + make_interval(mins => interval_minutes) where id = 'hac';
 return jsonb_build_object('made', v_made);
end $$;
revoke all on function public.live_hac_digest() from public, anon, authenticated;
grant execute on function public.live_hac_digest() to service_role;

update public.live_items set published_at = least(coalesce(first_published_at, collected_at, now()), now())
 where source_id = 'hac' and published_at > now();

do $$ begin
 if to_regclass('public.bc_links') is not null then
  create index if not exists bc_links_parent_idx on public.bc_links (parent_key);
  create index if not exists bc_listings_source_idx on public.bc_listings (source_key);
 end if;
end $$;
