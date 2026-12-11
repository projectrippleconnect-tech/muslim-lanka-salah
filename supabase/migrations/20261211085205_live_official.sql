-- Muslim Lanka LIVE, v46: official sources and localization (docs/LIVE-SOURCES.md). Additive; runs after
-- 20261211064440_live_auto_publish.sql. APPLIED 11 Dec 2026 as 20261211085205 (owner approved: "Yes, I approve").
--
--  1. More categories: laws, utilities, health, transport, welfare, tax, trade, consumer, civic.
--  2. Every source has a scope (national, a province or a district), default districts, an "official" flag and a
--     verification note (when and how its channel was checked). New kind 'rss'.
--  3. Every item has a scope: national, regional (with districts) or unknown. An item is never called national just
--     because no place was found: an item from a regional source keeps that source's districts, and an item whose place
--     cannot be decided is "unknown" and always waits for review.
--  4. A closing date is taken only when the notice states one ("closing date", "on or before" ... with a full date);
--     such items carry auto_dates = true and the app says the date comes from the notice.
--  5. Six sources checked on 11 Dec 2026 (scripts/live-sync/probe-sources.mjs): Customs, Department of Labour,
--     Northern Provincial Council, Water Board interruptions (all level A) and Police, Ministry of Health (level B, reviewed
--     first: mixed content and health).
begin;

create or replace function private.live_categories() returns text[] language sql immutable set search_path='' as
 $$ select array['official','community','local','education','jobs','halal','alerts','hajj','events','services',
                 'laws','utilities','health','transport','welfare','tax','trade','consumer','civic'] $$;

create or replace function private.live_provinces() returns text[] language sql immutable set search_path='' as
 $$ select array['western','central','southern','northern','eastern','northwestern','northcentral','uva','sabaragamuwa'] $$;

create or replace function private.live_province_districts(p text) returns text[] language sql immutable set search_path='' as $$
 select case p
   when 'western' then array['colombo','gampaha','kalutara'] when 'central' then array['kandy','matale','nuwaraeliya']
   when 'southern' then array['galle','hambantota','matara'] when 'northern' then array['jaffna','kilinochchi','mannar','mullaitivu','vavuniya']
   when 'eastern' then array['ampara','batticaloa','trincomalee'] when 'northwestern' then array['kurunegala','puttalam']
   when 'northcentral' then array['anuradhapura','polonnaruwa'] when 'uva' then array['badulla','monaragala']
   when 'sabaragamuwa' then array['kegalle','ratnapura'] else '{}'::text[] end $$;
revoke all on function private.live_provinces(), private.live_province_districts(text) from public, anon, authenticated;

-- ---------- sources ----------
alter table public.live_sources drop constraint live_sources_kind_check;
alter table public.live_sources add constraint live_sources_kind_check check (kind in ('wp_json','dmc_reports','hac','manual','rss'));
alter table public.live_sources
  add column scope text not null default 'national'
    check (scope = 'national' or scope = any (private.live_provinces()) or scope = any (private.live_districts())),
  add column default_districts text[] not null default '{}'
    check (cardinality(default_districts) <= 25 and default_districts <@ private.live_districts()),
  add column official boolean not null default true,
  add column verified_at timestamptz,
  add column verify_note text check (char_length(verify_note) <= 300),
  add constraint live_sources_regional_districts check (scope = 'national' or cardinality(default_districts) > 0);

update public.live_sources set official = false where id in ('hac', 'manual');
update public.live_sources set verified_at = '2026-12-11 08:20+00', verify_note = 'Probe 11 Dec 2026: WordPress REST API answers with current posts.'
 where id in ('acju', 'mrca');
update public.live_sources set verified_at = '2026-12-11 08:20+00', verify_note = 'Probe 11 Dec 2026: slbfe-announcement REST type answers with current posts.' where id = 'slbfe';
update public.live_sources set verified_at = '2026-12-10 21:00+00', verify_note = 'Report tables checked by hand 10-11 Dec 2026 (dry runs from the collector).' where id like 'dmc-%';
-- MRCA's Hajj category goes to Hajj & Umrah.
update public.live_sources set config = config || '{"cat_map":{"157":"hajj"}}' where id = 'mrca';

insert into public.live_sources (id, name, kind, url, config, category, level, interval_minutes, scope, default_districts, verified_at, verify_note) values
 ('customs', 'Sri Lanka Customs', 'wp_json', 'https://www.customs.gov.lk/wp-json/wp/v2/posts',
  '{"lang":"en","categories":[36],"max_age_days":30,"home":"https://www.customs.gov.lk/"}', 'trade', 'A', 360, 'national', '{}',
  '2026-12-11 08:20+00', 'Probe 11 Dec 2026: REST API ok; only the "Notices and Announcements" category (36), not detections or news.'),
 ('labour', 'Department of Labour', 'wp_json', 'https://labourdept.gov.lk/wp-json/wp/v2/posts',
  '{"lang":"auto","categories":[93],"max_age_days":30,"home":"https://labourdept.gov.lk/"}', 'services', 'A', 360, 'national', '{}',
  '2026-12-11 08:20+00', 'Probe 11 Dec 2026: REST API ok (www redirects to labourdept.gov.lk); only the "Notices" category (93).'),
 ('np-council', 'Northern Provincial Council', 'wp_json', 'https://np.gov.lk/wp-json/wp/v2/posts',
  '{"lang":"auto","categories":[157,840],"home":"https://np.gov.lk/"}', 'local', 'A', 180, 'northern',
  private.live_province_districts('northern'),
  '2026-12-11 08:20+00', 'Probe 11 Dec 2026: REST API ok (www redirects to np.gov.lk); only the "Notices" categories (157, 840).'),
 ('nwsdb', 'National Water Supply and Drainage Board: water interruptions', 'wp_json', 'https://www.waterboard.lk/wp-json/wp/v2/posts',
  '{"lang":"auto","categories":[63,200],"max_age_days":30,"home":"https://www.waterboard.lk/water-interruptions/"}', 'utilities', 'A', 180, 'national', '{}',
  '2026-12-11 08:20+00', 'Probe 11 Dec 2026: REST API ok; only the "Water Interruptions" categories (63 English, 200 Tamil). Few posts so far.'),
 ('police', 'Sri Lanka Police: traffic and public notices', 'rss', 'https://police.lk/feed/',
  '{"lang":"en","only":"traffic|road|closure|divert|diversion|motor|insurance|licen[cs]e|public notice|warning|announcement","home":"https://police.lk/"}',
  'transport', 'B', 120, 'national', '{}',
  '2026-12-11 08:20+00', 'Probe 11 Dec 2026: WordPress RSS ok (REST API closed). Mixed with ceremonies and crime news, so filtered and reviewed (B).'),
 ('health', 'Ministry of Health', 'rss', 'https://www.health.gov.lk/feed/',
  '{"lang":"auto","max_age_days":30,"home":"https://www.health.gov.lk/"}', 'health', 'B', 720, 'national', '{}',
  '2026-12-11 08:20+00', 'Probe 11 Dec 2026: WordPress RSS ok, few posts (circulars). Health notices are reviewed before they appear (B).');

-- ---------- items ----------
alter table public.live_items
  add column scope text not null default 'national' check (scope in ('national','regional','unknown')),
  add column auto_dates boolean not null default false,
  add constraint live_items_regional_districts check (scope <> 'regional' or cardinality(districts) > 0);
-- Items that already name districts are regional.
update public.live_items set scope = 'regional' where cardinality(districts) > 0;

-- Alerts expire after 24 h (v44); utility and transport notices without an end time after 7 days.
create or replace function private.live_alert_expiry() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.expires_at is null then
    if new.category = 'alerts' then new.expires_at := coalesce(new.published_at, now()) + interval '24 hours';
    elsif new.category in ('utilities', 'transport') then new.expires_at := coalesce(new.deadline_at, coalesce(new.published_at, now()) + interval '7 days');
    end if;
  end if;
  return new;
end $$;

-- ---------- public row: scope, "date from the notice", official source ----------
create or replace function private.live_public_row(i public.live_items, s public.live_sources)
 returns jsonb language sql stable set search_path='' as $$
 select jsonb_strip_nulls(jsonb_build_object(
   'id', i.id, 'c', i.category, 'd', to_jsonb(i.districts), 'p', case when i.pinned then 1 end, 'r', nullif(i.priority,0),
   'l', i.lang, 'sc', case when i.scope = 'regional' then 'r' end, 'ad', case when i.auto_dates then 1 end,
   'of', case when s.official then 1 end,
   't', jsonb_strip_nulls(jsonb_build_object('en', i.title_en, 'ta', i.title_ta, 'si', i.title_si)),
   's', nullif(jsonb_strip_nulls(jsonb_build_object('en', i.summary_en, 'ta', i.summary_ta, 'si', i.summary_si)), '{}'::jsonb),
   'src', s.name, 'u', i.source_url,
   'at', coalesce(i.published_at, i.first_published_at), 'up', case when i.updated_at > i.first_published_at + interval '10 minutes' then i.updated_at end,
   'ev', i.event_at, 'dl', i.deadline_at, 'ex', i.expires_at))
$$;

-- ---------- ingest: districts, scope and stated closing dates ----------
-- Items may now carry "districts" (names found in the text) and "deadline_at" (a stated closing date).
create or replace function public.live_ingest(p_source text, p_result jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.live_sources; x jsonb; v_new integer := 0; v_changed integer := 0; v_lang text; v_cat text; v_url text; v_title text; v_text text;
        v_hash text; v_key text; v_at timestamptz; v_dl timestamptz; v_id bigint; v_status text; v_old text; v_d text[]; v_scope text;
begin
 select * into s from public.live_sources where id = p_source for update;
 if not found then raise no_data_found; end if;
 if p_result is null or jsonb_typeof(p_result) <> 'object' or jsonb_typeof(p_result->'ok') <> 'boolean' then raise exception 'Invalid result' using errcode='22023'; end if;
 if not (p_result->>'ok')::boolean then
   update public.live_sources set last_checked_at = now(), fail_count = fail_count + 1,
     last_error = left(coalesce(p_result->>'error', 'error'), 300),
     next_check_at = now() + make_interval(mins => least(interval_minutes * power(2, least(fail_count + 1, 6))::integer, 1440))
   where id = p_source;
   return jsonb_build_object('source', p_source, 'ok', false);
 end if;
 if jsonb_typeof(coalesce(p_result->'items', '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_result->'items', '[]'::jsonb)) > 60 then
   raise exception 'Invalid items' using errcode='22023'; end if;
 for x in select * from jsonb_array_elements(coalesce(p_result->'items', '[]'::jsonb)) loop
   v_key := left(x->>'key', 300); v_title := left(nullif(btrim(regexp_replace(coalesce(x->>'title', ''), '\s+', ' ', 'g')), ''), 200);
   v_url := x->>'url'; v_text := left(nullif(btrim(coalesce(x->>'text', '')), ''), 1500);
   v_lang := case when x->>'lang' in ('en','ta','si') then x->>'lang' end;
   v_cat := case when x->>'category' = any (private.live_categories()) then x->>'category' else s.category end;
   if v_key is null or v_title is null or v_lang is null then continue; end if;
   if v_url is not null and (v_url !~ '^https://[^\s<>"]+$' or char_length(v_url) > 600) then v_url := null; end if;
   begin v_at := (x->>'published_at')::timestamptz; exception when others then v_at := null; end;
   if v_at > now() + interval '1 day' then v_at := null; end if;
   begin v_dl := (x->>'deadline_at')::timestamptz; exception when others then v_dl := null; end;
   if v_dl < now() - interval '1 day' or v_dl > now() + interval '400 days' then v_dl := null; end if;
   -- districts named in the item, kept only if they are real districts
   v_d := '{}';
   if jsonb_typeof(x->'districts') = 'array' then
     select coalesce(array_agg(distinct e order by e), '{}') into v_d
     from jsonb_array_elements_text(x->'districts') e where e = any (private.live_districts());
   end if;
   if s.scope = 'national' then
     v_scope := case when cardinality(v_d) > 0 then 'regional' else 'national' end;
   elsif cardinality(v_d) > 0 and v_d <@ s.default_districts then
     v_scope := 'regional';                                  -- a place inside the source's own area
   elsif cardinality(s.default_districts) > 0 then
     v_d := s.default_districts; v_scope := 'regional';      -- the source's whole area
   else
     v_scope := 'unknown';
   end if;
   v_hash := md5(coalesce(v_title, '') || '|' || coalesce(v_text, '') || '|' || coalesce(v_url, ''));
   select id, status, hash into v_id, v_status, v_old from public.live_items where source_id = p_source and source_key = v_key;
   if v_id is null then
     insert into public.live_items (source_id, source_key, source_url, lang, title_en, title_ta, title_si, source_text, category, published_at,
                                    deadline_at, auto_dates, districts, scope, level, status, first_published_at, hash)
     values (p_source, v_key, v_url, v_lang,
             case when v_lang = 'en' then v_title end, case when v_lang = 'ta' then v_title end, case when v_lang = 'si' then v_title end,
             v_text, v_cat, v_at, v_dl, v_dl is not null, v_d, v_scope, s.level,
             case when s.level = 'A' and v_scope <> 'unknown' then 'published' else 'review' end,
             case when s.level = 'A' and v_scope <> 'unknown' then now() end, v_hash);
     v_new := v_new + 1;
   elsif v_old is distinct from v_hash then
     if v_status = 'review' then
       update public.live_items set source_url = v_url, source_text = v_text, hash = v_hash, updated_at = now(), version = version + 1,
         title_en = case when v_lang = 'en' then v_title else title_en end,
         title_ta = case when v_lang = 'ta' then v_title else title_ta end,
         title_si = case when v_lang = 'si' then v_title else title_si end,
         deadline_at = coalesce(v_dl, deadline_at), auto_dates = auto_dates or v_dl is not null
       where id = v_id;
     else
       -- A published item that changed at the source (for example an extended closing date) is flagged for the administrator.
       update public.live_items set source_changed = true, source_text = v_text, hash = v_hash where id = v_id;
     end if;
     v_changed := v_changed + 1;
   end if;
 end loop;
 update public.live_sources set last_checked_at = now(), last_ok_at = now(), fail_count = 0, last_error = null,
   etag = left(coalesce(p_result->>'etag', etag), 300), last_modified = left(coalesce(p_result->>'last_modified', last_modified), 100),
   items_seen = items_seen + v_new, next_check_at = now() + make_interval(mins => interval_minutes)
 where id = p_source;
 return jsonb_build_object('source', p_source, 'ok', true, 'new', v_new, 'changed', v_changed);
end $$;
revoke all on function public.live_ingest(text, jsonb) from public, anon, authenticated;
grant execute on function public.live_ingest(text, jsonb) to service_role;

-- When an administrator sets districts on an item, its scope follows: districts make it regional, none make it national.
-- Publishing an item whose place was unknown is the administrator's decision on its place, read the same way.
create function private.live_scope_follow() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.districts is distinct from old.districts
     or (new.scope = 'unknown' and new.status = 'published' and old.status <> 'published') then
    new.scope := case when cardinality(new.districts) > 0 then 'regional' else 'national' end;
  end if;
  return new;
end $$;
revoke all on function private.live_scope_follow() from public, anon, authenticated;
create trigger live_scope_follow before update on public.live_items for each row execute function private.live_scope_follow();

-- ---------- source health for the staff portal: scope, official, verification ----------
create or replace function public.live_admin_sources_v2()
 returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform private.live_admin_check();
 return jsonb_build_object(
   'sources', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'kind', s.kind, 'category', s.category, 'level', s.level,
       'enabled', s.enabled, 'scope', s.scope, 'official', s.official, 'verified_at', s.verified_at, 'verify_note', s.verify_note,
       'interval', s.interval_minutes, 'last_ok_at', s.last_ok_at, 'last_error', s.last_error, 'fail_count', s.fail_count,
       'items_seen', s.items_seen) order by s.id) from public.live_sources s), '[]'::jsonb),
   'totals', jsonb_build_object(
     'sources', (select count(*) from public.live_sources where kind <> 'manual'),
     'active', (select count(*) from public.live_sources where kind <> 'manual' and enabled and fail_count = 0 and last_ok_at is not null),
     'failing', (select count(*) from public.live_sources where fail_count > 0),
     'collected_today', (select count(*) from public.live_items where collected_at >= date_trunc('day', now() at time zone 'Asia/Colombo') at time zone 'Asia/Colombo'),
     'published', (select count(*) from public.live_items where status = 'published' and (expires_at is null or expires_at > now())),
     'review', (select count(*) from public.live_items where status = 'review'),
     'unknown_place', (select count(*) from public.live_items where status = 'review' and scope = 'unknown'),
     'expired', (select count(*) from public.live_items where status = 'published' and expires_at <= now()),
     'with_deadline', (select count(*) from public.live_items where status = 'published' and deadline_at > now())),
   'by_district', coalesce((select jsonb_object_agg(d, n) from (select unnest(districts) d, count(*) n from public.live_items
       where status = 'published' and (expires_at is null or expires_at > now()) group by 1) q), '{}'::jsonb),
   'by_category', coalesce((select jsonb_object_agg(category, n) from (select category, count(*) n from public.live_items
       where status = 'published' and (expires_at is null or expires_at > now()) group by 1) q), '{}'::jsonb));
end $$;
revoke all on function public.live_admin_sources_v2() from public, anon;
grant execute on function public.live_admin_sources_v2() to authenticated;

commit;
