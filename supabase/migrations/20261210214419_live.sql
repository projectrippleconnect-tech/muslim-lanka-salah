-- Muslim Lanka LIVE, phase 1 (plan: docs/LIVE-PLAN.md). Additive: new tables and functions, plus the app setting "live".
-- NOT APPLIED until the owner approves (AGENTS.md rule 5). The collection schedule is a separate migration
-- (..._live_sync_schedule.sql), applied only after the function muslim-lanka-live-sync is deployed.
--
--  live_sources        the sources the collector checks (health, ETag, backoff). Private.
--  live_items          every collected or written item, in English, Tamil and Sinhala. Private; the public sees
--                      published, unexpired items only, through live_feed_public() and live_item_public().
--  live_reports        "this is wrong" reports from readers (a hashed device id, no personal data). Private.
--  private.live_audit  every administrator action, with the item before and after.
--
-- Writers: the collector (service role: live_sources_due, live_ingest, live_hac_digest) and an active administrator
-- with an MFA (aal2) session (live_admin_*). Readers: anon through the two public functions. Nothing else.
begin;

-- ---------- the app switch: app_settings key "live" = {"enabled": true|false}, off until the owner turns it on ----------
alter table public.app_settings drop constraint app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check check (key in ('announcement','hijri','discover','photos','fajr','live'));

create or replace function public.settings_save(p_key text, p_value jsonb, p_version integer, p_reason text)
 returns jsonb
 language plpgsql security definer set search_path='' as $$
declare prior public.app_settings; v jsonb:=p_value;
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(
   select 1 from public.staff_members s where s.user_id=auth.uid() and s.active and s.role='administrator')
 then raise insufficient_privilege; end if;
 if p_reason is null or char_length(trim(p_reason)) not between 5 and 500 then
   raise exception 'Reason required' using errcode='22023'; end if;
 if v is null or jsonb_typeof(v)<>'object' or p_version is null then
   raise exception 'Invalid value' using errcode='22023'; end if;
 if p_key='hijri' then
   if (select array_agg(k order by k) from jsonb_object_keys(v) k) is distinct from array['enabled','offset_days']
      or jsonb_typeof(v->'enabled')<>'boolean' or jsonb_typeof(v->'offset_days')<>'number'
      or (v->>'offset_days') not in ('-2','-1','0','1','2')
   then raise exception 'Invalid hijri setting' using errcode='22023'; end if;
 elsif p_key in ('discover','photos','fajr','live') then
   if (select array_agg(k order by k) from jsonb_object_keys(v) k) is distinct from array['enabled']
      or jsonb_typeof(v->'enabled')<>'boolean'
   then raise exception 'Invalid % setting', p_key using errcode='22023'; end if;
 elsif p_key='announcement' then
   if (select array_agg(k order by k) from jsonb_object_keys(v) k) is distinct from array['enabled','expires_at','level','text']
      or jsonb_typeof(v->'enabled')<>'boolean'
      or coalesce(v->>'level','') not in ('info','important')
      or jsonb_typeof(v->'text')<>'object'
      or exists(select 1 from jsonb_each(v->'text') e
                where e.key not in ('en','ta','si') or jsonb_typeof(e.value)<>'string' or char_length(e.value#>>'{}')>280)
      or jsonb_typeof(v->'expires_at') not in ('null','string')
   then raise exception 'Invalid announcement' using errcode='22023'; end if;
   if jsonb_typeof(v->'expires_at')='string' then perform (v->>'expires_at')::timestamptz; end if;
 else
   raise exception 'Unknown setting' using errcode='22023';
 end if;
 select * into prior from public.app_settings where key=p_key for update;
 if not found then raise no_data_found; end if;
 if prior.version<>p_version then raise serialization_failure; end if;
 update public.app_settings set value=v, version=version+1, updated_at=now(), updated_by=auth.uid() where key=p_key;
 insert into private.app_settings_audit(key,actor_id,reason,before_value,after_value)
   values(p_key,auth.uid(),trim(p_reason),prior.value,v);
 return jsonb_build_object('key',p_key,'version',prior.version+1);
end $$;
revoke all on function public.settings_save(text,jsonb,integer,text) from public, anon;
grant execute on function public.settings_save(text,jsonb,integer,text) to authenticated;
insert into public.app_settings(key,value) values ('live','{"enabled":false}') on conflict (key) do nothing;

-- ---------- fixed lists ----------
create function private.live_categories() returns text[] language sql immutable set search_path='' as
 $$ select array['official','community','local','education','jobs','halal','alerts','hajj','events','services'] $$;
create function private.live_districts() returns text[] language sql immutable set search_path='' as
 $$ select array['ampara','anuradhapura','badulla','batticaloa','colombo','galle','gampaha','hambantota','jaffna','kalutara',
                 'kandy','kegalle','kilinochchi','kurunegala','mannar','matale','matara','monaragala','mullaitivu',
                 'nuwaraeliya','polonnaruwa','puttalam','ratnapura','trincomalee','vavuniya'] $$;

-- ---------- tables ----------
create table public.live_sources (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 2 and 120),
  kind text not null check (kind in ('wp_json','dmc_reports','hac','manual')),
  url text check (url is null or url ~ '^https://[a-z0-9.-]+/'),
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config)='object' and pg_column_size(config)<=4096),
  category text not null check (category = any (private.live_categories())),
  level text not null default 'B' check (level in ('A','B','C')),
  interval_minutes integer not null default 60 check (interval_minutes between 5 and 10080),
  enabled boolean not null default true,
  etag text check (char_length(etag)<=300),
  last_modified text check (char_length(last_modified)<=100),
  last_checked_at timestamptz,
  last_ok_at timestamptz,
  last_error text check (char_length(last_error)<=300),
  fail_count integer not null default 0 check (fail_count>=0),
  next_check_at timestamptz not null default now(),
  items_seen integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.live_items (
  id bigint generated always as identity primary key,
  source_id text not null references public.live_sources(id),
  source_key text not null check (char_length(source_key) between 1 and 300),
  source_url text check (source_url is null or (source_url ~ '^https://[^\s<>"]+$' and char_length(source_url)<=600)),
  lang text check (lang in ('en','ta','si')),
  title_en text check (char_length(title_en) between 1 and 200),
  title_ta text check (char_length(title_ta) between 1 and 200),
  title_si text check (char_length(title_si) between 1 and 200),
  summary_en text check (char_length(summary_en) between 1 and 600),
  summary_ta text check (char_length(summary_ta) between 1 and 600),
  summary_si text check (char_length(summary_si) between 1 and 600),
  source_text text check (char_length(source_text)<=1500),
  category text not null check (category = any (private.live_categories())),
  districts text[] not null default '{}' check (cardinality(districts)<=25 and districts <@ private.live_districts()),
  published_at timestamptz,
  collected_at timestamptz not null default now(),
  event_at timestamptz,
  deadline_at timestamptz,
  expires_at timestamptz,
  level text not null default 'B' check (level in ('A','B','C')),
  status text not null default 'review' check (status in ('review','published','rejected','withdrawn')),
  pinned boolean not null default false,
  priority smallint not null default 0 check (priority between 0 and 2),
  source_changed boolean not null default false,
  hash text check (char_length(hash)<=128),
  version integer not null default 1 check (version>0),
  first_published_at timestamptz,
  updated_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id),
  unique (source_id, source_key),
  check (status <> 'published' or coalesce(title_en,title_ta,title_si) is not null)
);
create index live_items_public_idx on public.live_items (status, pinned desc, priority desc, first_published_at desc);
create index live_items_review_idx on public.live_items (status, collected_at desc);

create table public.live_reports (
  id bigint generated always as identity primary key,
  item_id bigint not null references public.live_items(id) on delete cascade,
  reason text not null check (reason in ('wrong','outdated','offensive','other')),
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
create index live_reports_item_idx on public.live_reports (item_id);
create index live_reports_device_idx on public.live_reports (device_hash, created_at desc);

create table private.live_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id),
  item_id bigint,
  source_id text,
  action text not null check (char_length(action) between 2 and 30),
  before_value jsonb,
  after_value jsonb,
  created_at timestamptz not null default now()
);

alter table public.live_sources enable row level security;
alter table public.live_items enable row level security;
alter table public.live_reports enable row level security;
alter table private.live_audit enable row level security;
revoke all on table public.live_sources, public.live_items, public.live_reports from public, anon, authenticated;
revoke all on table private.live_audit from public, anon, authenticated;

-- ---------- sources (phase 1). The collector honours url, config, interval and level; the owner can switch any off. ----------
insert into public.live_sources (id, name, kind, url, config, category, level, interval_minutes) values
 ('acju', 'All Ceylon Jamiyyathul Ulama (ACJU)', 'wp_json', 'https://www.acju.lk/wp-json/wp/v2/posts',
  '{"langs":{"150":"en","80":"en","170":"ta","158":"ta","164":"si","160":"si"},"only_categories":true,"home":"https://www.acju.lk/"}', 'official', 'B', 60),
 ('mrca', 'Department of Muslim Religious and Cultural Affairs', 'wp_json', 'https://muslimaffairs.gov.lk/wp-json/wp/v2/posts',
  '{"lang":"en","home":"https://muslimaffairs.gov.lk/"}', 'official', 'B', 180),
 ('slbfe', 'Sri Lanka Bureau of Foreign Employment', 'wp_json', 'https://www.slbfe.lk/wp-json/wp/v2/slbfe-announcement',
  '{"lang":"en","home":"https://www.slbfe.lk/"}', 'jobs', 'B', 360),
 ('dmc-weather', 'Disaster Management Centre: weather warnings', 'dmc_reports', 'https://www.dmc.gov.lk/index.php?option=com_dmcreports&view=reports&Itemid=273&report_type_id=2&lang=en',
  '{"only":"\\b(warning|advisory|alert|cyclon\\w*|depression|red|amber)\\b","skip":"^(weather (report|forecast)( \\(tamil language\\))?)$","home":"https://www.dmc.gov.lk/"}', 'alerts', 'C', 15),
 ('dmc-landslide', 'Disaster Management Centre: landslide warnings', 'dmc_reports', 'https://www.dmc.gov.lk/index.php?option=com_dmcreports&view=reports&Itemid=276&report_type_id=5&lang=en',
  '{"home":"https://www.dmc.gov.lk/"}', 'alerts', 'C', 15),
 ('dmc-flood', 'Disaster Management Centre: river and flood warnings', 'dmc_reports', 'https://www.dmc.gov.lk/index.php?option=com_dmcreports&view=reports&Itemid=277&report_type_id=6&lang=en',
  '{"home":"https://www.dmc.gov.lk/"}', 'alerts', 'C', 15),
 ('hac', 'HAC halal list changes (our copy of hac.lk)', 'hac', null, '{"home":"https://www.hac.lk/en/certified-brands/consumer"}', 'halal', 'C', 1440),
 ('manual', 'Muslim Lanka', 'manual', null, '{}', 'community', 'B', 10080);

-- ---------- public reads (anon) ----------
create function private.live_public_row(i public.live_items, s public.live_sources)
 returns jsonb language sql stable set search_path='' as $$
 select jsonb_strip_nulls(jsonb_build_object(
   'id', i.id, 'c', i.category, 'd', to_jsonb(i.districts), 'p', case when i.pinned then 1 end, 'r', nullif(i.priority,0),
   'l', i.lang,
   't', jsonb_strip_nulls(jsonb_build_object('en', i.title_en, 'ta', i.title_ta, 'si', i.title_si)),
   's', nullif(jsonb_strip_nulls(jsonb_build_object('en', i.summary_en, 'ta', i.summary_ta, 'si', i.summary_si)), '{}'::jsonb),
   'src', s.name, 'u', i.source_url,
   'at', coalesce(i.published_at, i.first_published_at), 'up', case when i.updated_at > i.first_published_at + interval '10 minutes' then i.updated_at end,
   'ev', i.event_at, 'dl', i.deadline_at, 'ex', i.expires_at))
$$;

create function public.live_feed_public()
 returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('format', 1, 'as_of', now(), 'items', coalesce((
   select jsonb_agg(q.j order by q.rn)
   from (select private.live_public_row(x, s) as j,
                row_number() over (order by x.pinned desc, x.priority desc, coalesce(x.published_at, x.first_published_at) desc, x.id desc) as rn
         from public.live_items x join public.live_sources s on s.id = x.source_id
         where x.status = 'published' and (x.expires_at is null or x.expires_at > now())
         order by rn limit 300) q), '[]'::jsonb))
$$;
revoke all on function public.live_feed_public() from public;
grant execute on function public.live_feed_public() to anon, authenticated, service_role;

-- One item for a shared link. Expired items stay readable (marked by "ex"); withdrawn and unpublished ones do not.
create function public.live_item_public(p_id bigint)
 returns jsonb language sql stable security definer set search_path='' as $$
 select private.live_public_row(i, s) from public.live_items i join public.live_sources s on s.id = i.source_id
 where i.id = p_id and i.status = 'published'
$$;
revoke all on function public.live_item_public(bigint) from public;
grant execute on function public.live_item_public(bigint) to anon, authenticated, service_role;

-- A reader's "this is wrong" report, sent through the Edge Function (service role) with a hashed device id.
-- At most 5 reports per device per day and one per device per item.
create function public.live_report(p_item bigint, p_reason text, p_device_hash text)
 returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_reason is null or p_reason not in ('wrong','outdated','offensive','other') or p_device_hash is null or p_device_hash !~ '^[0-9a-f]{64}$'
 then raise exception 'Invalid report' using errcode='22023'; end if;
 if not exists (select 1 from public.live_items where id = p_item and status = 'published') then raise no_data_found; end if;
 if (select count(*) from public.live_reports where device_hash = p_device_hash and created_at > now() - interval '1 day') >= 5
 then raise exception 'Too many reports' using errcode='54000'; end if;
 if exists (select 1 from public.live_reports where device_hash = p_device_hash and item_id = p_item) then return jsonb_build_object('saved', false); end if;
 insert into public.live_reports(item_id, reason, device_hash) values (p_item, p_reason, p_device_hash);
 return jsonb_build_object('saved', true);
end $$;
revoke all on function public.live_report(bigint, text, text) from public, anon, authenticated;
grant execute on function public.live_report(bigint, text, text) to service_role;

-- ---------- the collector (service role) ----------
create function public.live_sources_due(p_limit integer default 8)
 returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'url', s.url, 'config', s.config, 'etag', s.etag,
          'last_modified', s.last_modified, 'last_ok_at', s.last_ok_at) order by s.next_check_at), '[]'::jsonb)
 from (select * from public.live_sources where enabled and kind <> 'manual' and next_check_at <= now()
       order by next_check_at limit greatest(1, least(coalesce(p_limit, 8), 20))) s
$$;
revoke all on function public.live_sources_due(integer) from public, anon, authenticated;
grant execute on function public.live_sources_due(integer) to service_role;

-- p_result: {"ok":true,"not_modified":false,"etag":..,"last_modified":..,"items":[{"key","url","lang","title","text","published_at","category"}]}
--        or {"ok":false,"error":"..."}. New items go in as review (or published at level A). A changed item that is
-- still in review is updated; a published one is only flagged source_changed for the administrator.
create function public.live_ingest(p_source text, p_result jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.live_sources; x jsonb; v_new integer := 0; v_changed integer := 0; v_lang text; v_cat text; v_url text; v_title text; v_text text; v_hash text; v_key text; v_at timestamptz; v_id bigint; v_status text; v_old text;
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
   v_hash := md5(coalesce(v_title, '') || '|' || coalesce(v_text, '') || '|' || coalesce(v_url, ''));
   select id, status, hash into v_id, v_status, v_old from public.live_items where source_id = p_source and source_key = v_key;
   if v_id is null then
     insert into public.live_items (source_id, source_key, source_url, lang, title_en, title_ta, title_si, source_text, category, published_at,
                                    level, status, first_published_at, hash)
     values (p_source, v_key, v_url, v_lang,
             case when v_lang = 'en' then v_title end, case when v_lang = 'ta' then v_title end, case when v_lang = 'si' then v_title end,
             v_text, v_cat, v_at, s.level, case when s.level = 'A' then 'published' else 'review' end,
             case when s.level = 'A' then now() end, v_hash);
     v_new := v_new + 1;
   elsif v_old is distinct from v_hash then
     if v_status = 'review' then
       update public.live_items set source_url = v_url, source_text = v_text, hash = v_hash, updated_at = now(), version = version + 1,
         title_en = case when v_lang = 'en' then v_title else title_en end,
         title_ta = case when v_lang = 'ta' then v_title else title_ta end,
         title_si = case when v_lang = 'si' then v_title else title_si end
       where id = v_id;
     else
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

-- One "HAC list update" item per Colombo day with changes, from our own HAC mirror (facts only, linked to hac.lk).
-- A day with more than 60 additions (a first full copy) is skipped. Always reviewed (level C) unless the owner changes the source.
create function public.live_hac_digest()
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
          string_agg(distinct b.name, ', ') filter (where c.change_type in ('added','status','relisted','delisted')) as names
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
           'halal', (d.day::timestamp + time '20:00') at time zone 'Asia/Colombo', s.level,
           case when s.level = 'A' then 'published' else 'review' end, case when s.level = 'A' then now() end, md5('hac:' || d.day));
   v_made := v_made + 1;
 end loop;
 update public.live_sources set last_checked_at = now(), last_ok_at = now(), fail_count = 0, last_error = null,
   items_seen = items_seen + v_made, next_check_at = now() + make_interval(mins => interval_minutes) where id = 'hac';
 return jsonb_build_object('made', v_made);
end $$;
revoke all on function public.live_hac_digest() from public, anon, authenticated;
grant execute on function public.live_hac_digest() to service_role;

-- ---------- the administrator (staff portal) ----------
create function private.live_admin_check() returns void language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'aal','') <> 'aal2' or not exists(
   select 1 from public.staff_members s where s.user_id = auth.uid() and s.active and s.role = 'administrator')
 then raise insufficient_privilege; end if;
end $$;
revoke all on function private.live_admin_check() from public, anon, authenticated;

create function private.live_admin_row(i public.live_items) returns jsonb language sql stable set search_path='' as $$
 select to_jsonb(i) - 'hash' || jsonb_build_object(
   'source_name', (select s.name from public.live_sources s where s.id = i.source_id),
   'reports', (select count(*) from public.live_reports r where r.item_id = i.id and not r.handled))
$$;
revoke all on function private.live_admin_row(public.live_items) from public, anon, authenticated;

-- p_view: 'review' (default), 'published', 'reported', 'all'.
create function public.live_admin_list(p_view text default 'review')
 returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform private.live_admin_check();
 return coalesce((select jsonb_agg(q.j order by q.rn) from (
   select private.live_admin_row(x) as j, row_number() over (order by x.pinned desc, x.collected_at desc, x.id desc) as rn
   from public.live_items x
   where case coalesce(p_view, 'review')
     when 'review' then x.status = 'review'
     when 'published' then x.status = 'published'
     when 'reported' then exists (select 1 from public.live_reports r where r.item_id = x.id and not r.handled)
     else true end
   order by rn limit 200) q), '[]'::jsonb);
end $$;
revoke all on function public.live_admin_list(text) from public, anon, authenticated;
grant execute on function public.live_admin_list(text) to authenticated;

create function private.live_apply_patch(i public.live_items, p jsonb) returns public.live_items language plpgsql stable set search_path='' as $$
declare k text; v text; d text[];
begin
 if p is null then return i; end if;
 if jsonb_typeof(p) <> 'object' then raise exception 'Invalid fields' using errcode='22023'; end if;
 for k in select jsonb_object_keys(p) loop
   if k not in ('title_en','title_ta','title_si','summary_en','summary_ta','summary_si','category','districts','event_at','deadline_at','expires_at','priority','source_url')
   then raise exception 'Unknown field %', k using errcode='22023'; end if;
 end loop;
 for k in select unnest(array['title_en','title_ta','title_si','summary_en','summary_ta','summary_si']) loop
   if p ? k then
     if jsonb_typeof(p->k) not in ('string','null') then raise exception 'Invalid %', k using errcode='22023'; end if;
     v := nullif(btrim(regexp_replace(coalesce(p->>k, ''), '[\r\n\t]+', ' ', 'g')), '');
     if k like 'title_%' and char_length(v) > 200 or k like 'summary_%' and char_length(v) > 600 then raise exception '% too long', k using errcode='22023'; end if;
     i := jsonb_populate_record(i, jsonb_build_object(k, v));
   end if;
 end loop;
 if p ? 'category' then
   if p->>'category' is null or not (p->>'category' = any (private.live_categories())) then raise exception 'Invalid category' using errcode='22023'; end if;
   i.category := p->>'category';
 end if;
 if p ? 'districts' then
   if jsonb_typeof(p->'districts') <> 'array' then raise exception 'Invalid districts' using errcode='22023'; end if;
   select coalesce(array_agg(distinct e order by e), '{}') into d from jsonb_array_elements_text(p->'districts') e;
   if not d <@ private.live_districts() or cardinality(d) > 25 then raise exception 'Invalid districts' using errcode='22023'; end if;
   i.districts := d;
 end if;
 for k in select unnest(array['event_at','deadline_at','expires_at']) loop
   if p ? k then
     if jsonb_typeof(p->k) not in ('string','null') then raise exception 'Invalid %', k using errcode='22023'; end if;
     i := jsonb_populate_record(i, jsonb_build_object(k, (p->>k)::timestamptz));
   end if;
 end loop;
 if p ? 'priority' then
   if jsonb_typeof(p->'priority') <> 'number' or (p->>'priority') not in ('0','1','2') then raise exception 'Invalid priority' using errcode='22023'; end if;
   i.priority := (p->>'priority')::smallint;
 end if;
 if p ? 'source_url' then
   v := nullif(btrim(coalesce(p->>'source_url', '')), '');
   if v is not null and (v !~ '^https://[^\s<>"]+$' or char_length(v) > 600) then raise exception 'Invalid link' using errcode='22023'; end if;
   i.source_url := v;
 end if;
 return i;
end $$;
revoke all on function private.live_apply_patch(public.live_items, jsonb) from public, anon, authenticated;

-- p_action: 'save', 'publish', 'reject', 'withdraw', 'pin', 'unpin', 'seen' (clears source_changed and handles reports).
create function public.live_admin_save(p_id bigint, p_version integer, p_fields jsonb, p_action text)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare prior public.live_items; nxt public.live_items;
begin
 perform private.live_admin_check();
 if p_action is null or p_action not in ('save','publish','reject','withdraw','pin','unpin','seen') then raise exception 'Invalid action' using errcode='22023'; end if;
 select * into prior from public.live_items where id = p_id for update;
 if not found then raise no_data_found; end if;
 if prior.version <> p_version then raise serialization_failure; end if;
 nxt := private.live_apply_patch(prior, p_fields);
 if p_action = 'publish' then
   if coalesce(nxt.title_en, nxt.title_ta, nxt.title_si) is null then raise exception 'A title is needed' using errcode='22023'; end if;
   nxt.status := 'published'; nxt.first_published_at := coalesce(prior.first_published_at, now());
 elsif p_action = 'reject' then nxt.status := 'rejected'; nxt.pinned := false;
 elsif p_action = 'withdraw' then nxt.status := 'withdrawn'; nxt.pinned := false;
 elsif p_action = 'pin' then nxt.pinned := true;
 elsif p_action = 'unpin' then nxt.pinned := false;
 elsif p_action = 'seen' then nxt.source_changed := false;
   update public.live_reports set handled = true where item_id = p_id and not handled;
 end if;
 if nxt.status = 'published' and coalesce(nxt.title_en, nxt.title_ta, nxt.title_si) is null then raise exception 'A title is needed' using errcode='22023'; end if;
 update public.live_items set title_en = nxt.title_en, title_ta = nxt.title_ta, title_si = nxt.title_si,
   summary_en = nxt.summary_en, summary_ta = nxt.summary_ta, summary_si = nxt.summary_si, category = nxt.category, districts = nxt.districts,
   event_at = nxt.event_at, deadline_at = nxt.deadline_at, expires_at = nxt.expires_at, priority = nxt.priority, source_url = nxt.source_url,
   status = nxt.status, pinned = nxt.pinned, source_changed = nxt.source_changed, first_published_at = nxt.first_published_at,
   version = prior.version + 1, updated_at = now(), reviewed_by = auth.uid()
 where id = p_id;
 insert into private.live_audit (actor_id, item_id, action, before_value, after_value)
 values (auth.uid(), p_id, p_action, to_jsonb(prior) - 'source_text', to_jsonb(nxt) - 'source_text');
 return jsonb_build_object('id', p_id, 'version', prior.version + 1, 'status', nxt.status);
end $$;
revoke all on function public.live_admin_save(bigint, integer, jsonb, text) from public, anon, authenticated;
grant execute on function public.live_admin_save(bigint, integer, jsonb, text) to authenticated;

-- An item written by the administrator (source "manual"). p_publish false keeps it in review.
create function public.live_admin_create(p_fields jsonb, p_publish boolean)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare i public.live_items; v_id bigint;
begin
 perform private.live_admin_check();
 i.category := 'community'; i.districts := '{}'; i.priority := 0;
 i := private.live_apply_patch(i, p_fields);
 if coalesce(i.title_en, i.title_ta, i.title_si) is null then raise exception 'A title is needed' using errcode='22023'; end if;
 insert into public.live_items (source_id, source_key, source_url, lang, title_en, title_ta, title_si, summary_en, summary_ta, summary_si, category, districts,
                                event_at, deadline_at, expires_at, priority, level, status, published_at, first_published_at, reviewed_by)
 values ('manual', 'm:' || gen_random_uuid(), i.source_url, case when i.title_en is not null then 'en' when i.title_ta is not null then 'ta' else 'si' end,
         i.title_en, i.title_ta, i.title_si, i.summary_en, i.summary_ta, i.summary_si, i.category, i.districts,
         i.event_at, i.deadline_at, i.expires_at, i.priority, 'B', case when coalesce(p_publish, false) then 'published' else 'review' end,
         now(), case when coalesce(p_publish, false) then now() end, auth.uid())
 returning id into v_id;
 insert into private.live_audit (actor_id, item_id, action, after_value)
 values (auth.uid(), v_id, 'create', (select to_jsonb(x) from public.live_items x where x.id = v_id));
 return jsonb_build_object('id', v_id);
end $$;
revoke all on function public.live_admin_create(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.live_admin_create(jsonb, boolean) to authenticated;

-- Merge the same announcement in another language (ACJU posts English, Tamil and Sinhala separately):
-- copies p_from's titles and summaries into p_into where p_into has none, then rejects p_from.
create function public.live_admin_merge(p_into bigint, p_from bigint)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.live_items; b public.live_items;
begin
 perform private.live_admin_check();
 if p_into = p_from then raise exception 'Same item' using errcode='22023'; end if;
 select * into a from public.live_items where id = p_into for update;
 select * into b from public.live_items where id = p_from for update;
 if a.id is null or b.id is null then raise no_data_found; end if;
 if b.status = 'published' then raise exception 'Withdraw the other item first' using errcode='22023'; end if;
 update public.live_items set
   title_en = coalesce(title_en, b.title_en), title_ta = coalesce(title_ta, b.title_ta), title_si = coalesce(title_si, b.title_si),
   summary_en = coalesce(summary_en, b.summary_en), summary_ta = coalesce(summary_ta, b.summary_ta), summary_si = coalesce(summary_si, b.summary_si),
   version = version + 1, updated_at = now(), reviewed_by = auth.uid()
 where id = p_into;
 update public.live_items set status = 'rejected', version = version + 1, updated_at = now(), reviewed_by = auth.uid() where id = p_from;
 insert into private.live_audit (actor_id, item_id, action, before_value, after_value)
 values (auth.uid(), p_into, 'merge', to_jsonb(a) - 'source_text', jsonb_build_object('merged_from', p_from));
 return jsonb_build_object('id', p_into);
end $$;
revoke all on function public.live_admin_merge(bigint, bigint) from public, anon, authenticated;
grant execute on function public.live_admin_merge(bigint, bigint) to authenticated;

create function public.live_admin_sources()
 returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform private.live_admin_check();
 return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'kind', s.kind, 'url', s.url, 'category', s.category, 'level', s.level,
   'interval_minutes', s.interval_minutes, 'enabled', s.enabled, 'last_checked_at', s.last_checked_at, 'last_ok_at', s.last_ok_at,
   'last_error', s.last_error, 'fail_count', s.fail_count, 'next_check_at', s.next_check_at, 'items_seen', s.items_seen,
   'waiting', (select count(*) from public.live_items i where i.source_id = s.id and i.status = 'review')) order by s.id)
   from public.live_sources s), '[]'::jsonb);
end $$;
revoke all on function public.live_admin_sources() from public, anon, authenticated;
grant execute on function public.live_admin_sources() to authenticated;

create function public.live_admin_source_set(p_id text, p_enabled boolean, p_level text, p_interval integer)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare prior public.live_sources;
begin
 perform private.live_admin_check();
 if p_enabled is null or p_level is null or p_level not in ('A','B','C') or p_interval is null or p_interval not between 5 and 10080
 then raise exception 'Invalid source setting' using errcode='22023'; end if;
 select * into prior from public.live_sources where id = p_id for update;
 if not found then raise no_data_found; end if;
 update public.live_sources set enabled = p_enabled, level = p_level, interval_minutes = p_interval,
   next_check_at = case when p_enabled and not prior.enabled then now() else next_check_at end where id = p_id;
 insert into private.live_audit (actor_id, source_id, action, before_value, after_value)
 values (auth.uid(), p_id, 'source', jsonb_build_object('enabled', prior.enabled, 'level', prior.level, 'interval', prior.interval_minutes),
         jsonb_build_object('enabled', p_enabled, 'level', p_level, 'interval', p_interval));
 return jsonb_build_object('id', p_id);
end $$;
revoke all on function public.live_admin_source_set(text, boolean, text, integer) from public, anon, authenticated;
grant execute on function public.live_admin_source_set(text, boolean, text, integer) to authenticated;

commit;
