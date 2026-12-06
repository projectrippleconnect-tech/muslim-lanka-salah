-- Muslim Lanka v31: "My Masjid" (Rijal Al-Fajr phase 2). Masjid announcements and Jama'ah times.
-- Owner decisions 2026-12-06: masjid admins sign in with a private invite link from the owner (no passwords,
-- no Google/email); followers need no account; alerts are in-app only.
--  * Masjids are the OpenStreetMap mosques in the app's own directory, keyed "node/123", "way/456"...
--  * An invite link carries a random secret. Only its SHA-256 is stored here; the link itself is never stored.
--  * Everything except masjid_public is callable only by the Edge Function (service role), which checks
--    the secret (admins) or the owner console key (owner) before calling.
--  * Posts are plain text (max 500 characters), expire after 14 days (Janazah: 3), at most 5 per masjid
--    per day. Three reports hide a post until the owner looks at it.
-- NOT APPLIED: needs the owner's written approval (AGENTS.md rule 5).
begin;

create table private.masjid_admins (
  id uuid primary key default gen_random_uuid(),
  osm_key text not null check (osm_key ~ '^(node|way|relation)/[0-9]{1,15}$'),
  masjid_name text not null check (char_length(masjid_name) between 1 and 200),
  label text not null check (char_length(label) between 1 and 80),
  role text not null check (role in ('admin','helper')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid references private.masjid_admins(id) on delete set null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index masjid_admins_osm_key on private.masjid_admins(osm_key);

create table private.masjid_posts (
  id uuid primary key default gen_random_uuid(),
  osm_key text not null check (osm_key ~ '^(node|way|relation)/[0-9]{1,15}$'),
  category text not null check (category in ('general','jamaah','jummah','ramadan','eid','event','janazah')),
  body text not null check (char_length(body) between 1 and 500),
  author_id uuid references private.masjid_admins(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  removed_at timestamptz,
  hidden_at timestamptz,
  hidden_reason text check (hidden_reason in ('reports','owner')),
  report_count integer not null default 0
);
create index masjid_posts_live on private.masjid_posts(osm_key, created_at desc);

create table private.masjid_times (
  osm_key text primary key check (osm_key ~ '^(node|way|relation)/[0-9]{1,15}$'),
  times jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references private.masjid_admins(id) on delete set null
);

create table private.masjid_reports (
  id bigint generated always as identity primary key,
  post_id uuid not null references private.masjid_posts(id) on delete cascade,
  reason text not null check (reason in ('wrong','offensive','spam','private')),
  created_at timestamptz not null default now()
);

alter table private.masjid_admins enable row level security;
alter table private.masjid_posts enable row level security;
alter table private.masjid_times enable row level security;
alter table private.masjid_reports enable row level security;
revoke all on table private.masjid_admins, private.masjid_posts, private.masjid_times, private.masjid_reports from public, anon, authenticated;

-- ------------------------------------------------------------------ helpers (private)
create function private.masjid_admin_for(p_token_hash text)
 returns private.masjid_admins language plpgsql security definer set search_path='' as $$
declare a private.masjid_admins;
begin
 if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'Not allowed' using errcode='42501'; end if;
 select * into a from private.masjid_admins where token_hash=p_token_hash and revoked_at is null;
 if not found then raise exception 'Not allowed' using errcode='42501'; end if;
 update private.masjid_admins set last_used_at=now() where id=a.id;
 return a;
end $$;
revoke all on function private.masjid_admin_for(text) from public, anon, authenticated;

create function private.masjid_post_json(p private.masjid_posts)
 returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('id',p.id,'cat',p.category,'body',p.body,'at',p.created_at,'exp',p.expires_at)
$$;
revoke all on function private.masjid_post_json(private.masjid_posts) from public, anon, authenticated;

-- ------------------------------------------------------------------ public read (anon)
create function public.masjid_public(p_keys text[])
 returns jsonb language plpgsql stable security definer set search_path='' as $$
declare out jsonb:='[]'::jsonb; k text;
begin
 if p_keys is null or cardinality(p_keys)>20 then raise exception 'Too many masjids' using errcode='22023'; end if;
 foreach k in array p_keys loop
  if k !~ '^(node|way|relation)/[0-9]{1,15}$' then continue; end if;
  out:=out||jsonb_build_array(jsonb_build_object(
   'k',k,
   'active',exists(select 1 from private.masjid_admins a where a.osm_key=k and a.revoked_at is null),
   'times',(select t.times from private.masjid_times t where t.osm_key=k),
   'posts',coalesce((select jsonb_agg(private.masjid_post_json(p) order by p.created_at desc) from (
      select * from private.masjid_posts p where p.osm_key=k and p.removed_at is null and p.hidden_at is null and p.expires_at>now()
      order by p.created_at desc limit 5) p),'[]'::jsonb)));
 end loop;
 return out;
end $$;
revoke all on function public.masjid_public(text[]) from public;
grant execute on function public.masjid_public(text[]) to anon, authenticated, service_role;

-- ------------------------------------------------------------------ admins and helpers (service role only)
create function public.masjid_admin_whoami(p_token_hash text)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.masjid_admins:=private.masjid_admin_for(p_token_hash);
begin
 return jsonb_build_object('id',a.id,'k',a.osm_key,'masjid',a.masjid_name,'label',a.label,'role',a.role,
  'times',(select t.times from private.masjid_times t where t.osm_key=a.osm_key),
  'posts',coalesce((select jsonb_agg(private.masjid_post_json(p)||jsonb_build_object('hidden',p.hidden_at is not null) order by p.created_at desc) from (
     select * from private.masjid_posts p where p.osm_key=a.osm_key and p.removed_at is null and p.expires_at>now() order by p.created_at desc limit 20) p),'[]'::jsonb));
end $$;

create function public.masjid_admin_post(p_token_hash text, p_category text, p_body text)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.masjid_admins:=private.masjid_admin_for(p_token_hash); b text:=btrim(coalesce(p_body,'')); p private.masjid_posts;
begin
 if p_category not in ('general','jamaah','jummah','ramadan','eid','event','janazah') then raise exception 'Invalid category' using errcode='22023'; end if;
 if char_length(b) not between 1 and 500 or b ~ '[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]' then raise exception 'Invalid text' using errcode='22023'; end if;
 if (select count(*) from private.masjid_posts x where x.osm_key=a.osm_key and x.created_at>now()-interval '24 hours')>=5 then
  raise exception 'Daily limit reached' using errcode='P0001'; end if;
 insert into private.masjid_posts(osm_key,category,body,author_id,expires_at)
  values(a.osm_key,p_category,b,a.id,now()+case when p_category='janazah' then interval '3 days' else interval '14 days' end)
  returning * into p;
 return private.masjid_post_json(p);
end $$;

create function public.masjid_admin_remove(p_token_hash text, p_post_id uuid)
 returns boolean language plpgsql security definer set search_path='' as $$
declare a private.masjid_admins:=private.masjid_admin_for(p_token_hash);
begin
 update private.masjid_posts set removed_at=now() where id=p_post_id and osm_key=a.osm_key and removed_at is null;
 return found;
end $$;

create function public.masjid_admin_times(p_token_hash text, p_times jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.masjid_admins:=private.masjid_admin_for(p_token_hash); e record;
begin
 if p_times is null or jsonb_typeof(p_times)<>'object' then raise exception 'Invalid times' using errcode='22023'; end if;
 for e in select * from jsonb_each(p_times) loop
  if e.key not in ('fajr','dhuhr','asr','maghrib','isha','jummah')
     or not (jsonb_typeof(e.value)='null' or (jsonb_typeof(e.value)='string' and (e.value#>>'{}') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'))
  then raise exception 'Invalid times' using errcode='22023'; end if;
 end loop;
 insert into private.masjid_times(osm_key,times,updated_at,updated_by) values(a.osm_key,jsonb_strip_nulls(p_times),now(),a.id)
  on conflict (osm_key) do update set times=excluded.times, updated_at=now(), updated_by=a.id;
 return jsonb_strip_nulls(p_times);
end $$;

create function public.masjid_admin_helpers(p_token_hash text)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.masjid_admins:=private.masjid_admin_for(p_token_hash);
begin
 if a.role<>'admin' then raise exception 'Not allowed' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'label',h.label,'at',h.created_at,'used',h.last_used_at) order by h.created_at)
  from private.masjid_admins h where h.osm_key=a.osm_key and h.role='helper' and h.revoked_at is null),'[]'::jsonb);
end $$;

create function public.masjid_admin_add_helper(p_token_hash text, p_label text, p_new_hash text)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.masjid_admins:=private.masjid_admin_for(p_token_hash); l text:=btrim(coalesce(p_label,'')); h private.masjid_admins;
begin
 if a.role<>'admin' then raise exception 'Not allowed' using errcode='42501'; end if;
 if char_length(l) not between 1 and 80 or l ~ '[\x00-\x1f\x7f]' then raise exception 'Invalid name' using errcode='22023'; end if;
 if (select count(*) from private.masjid_admins x where x.osm_key=a.osm_key and x.role='helper' and x.revoked_at is null)>=10 then
  raise exception 'Too many helpers' using errcode='P0001'; end if;
 insert into private.masjid_admins(osm_key,masjid_name,label,role,token_hash,created_by)
  values(a.osm_key,a.masjid_name,l,'helper',p_new_hash,a.id) returning * into h;
 return jsonb_build_object('id',h.id,'label',h.label);
end $$;

create function public.masjid_admin_revoke_helper(p_token_hash text, p_helper_id uuid)
 returns boolean language plpgsql security definer set search_path='' as $$
declare a private.masjid_admins:=private.masjid_admin_for(p_token_hash);
begin
 if a.role<>'admin' then raise exception 'Not allowed' using errcode='42501'; end if;
 update private.masjid_admins set revoked_at=now() where id=p_helper_id and osm_key=a.osm_key and role='helper' and revoked_at is null;
 return found;
end $$;

-- ------------------------------------------------------------------ reports (service role, called for anonymous users)
create function public.masjid_report(p_post_id uuid, p_reason text)
 returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if p_reason not in ('wrong','offensive','spam','private') then raise exception 'Invalid reason' using errcode='22023'; end if;
 if not exists(select 1 from private.masjid_posts where id=p_post_id and removed_at is null) then return false; end if;
 if (select count(*) from private.masjid_reports where post_id=p_post_id)>=50 then return true; end if;
 insert into private.masjid_reports(post_id,reason) values(p_post_id,p_reason);
 update private.masjid_posts set report_count=report_count+1 where id=p_post_id returning report_count into n;
 if n>=3 then update private.masjid_posts set hidden_at=coalesce(hidden_at,now()), hidden_reason=coalesce(hidden_reason,'reports') where id=p_post_id; end if;
 return true;
end $$;

-- ------------------------------------------------------------------ owner console (service role, after the owner key check)
create function public.masjid_owner_overview()
 returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'admins',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'k',a.osm_key,'masjid',a.masjid_name,'label',a.label,'role',a.role,'at',a.created_at,'used',a.last_used_at) order by a.masjid_name,a.role,a.created_at)
     from private.masjid_admins a where a.revoked_at is null),'[]'::jsonb),
  'posts',coalesce((select jsonb_agg(private.masjid_post_json(p)||jsonb_build_object('k',p.osm_key,'reports',p.report_count,'hidden',p.hidden_at is not null,'removed',p.removed_at is not null)
       order by (p.hidden_at is not null or p.report_count>0) desc, p.created_at desc)
     from (select * from private.masjid_posts order by created_at desc limit 100) p),'[]'::jsonb))
$$;

create function public.masjid_owner_invite(p_osm_key text, p_masjid_name text, p_label text, p_hash text)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare l text:=btrim(coalesce(p_label,'')); a private.masjid_admins;
begin
 if char_length(l) not between 1 and 80 or l ~ '[\x00-\x1f\x7f]' then raise exception 'Invalid name' using errcode='22023'; end if;
 insert into private.masjid_admins(osm_key,masjid_name,label,role,token_hash) values(p_osm_key,btrim(p_masjid_name),l,'admin',p_hash) returning * into a;
 return jsonb_build_object('id',a.id,'k',a.osm_key,'masjid',a.masjid_name,'label',a.label);
end $$;

create function public.masjid_owner_revoke(p_admin_id uuid)
 returns boolean language plpgsql security definer set search_path='' as $$
begin
 update private.masjid_admins set revoked_at=now() where id=p_admin_id and revoked_at is null;
 return found;
end $$;

create function public.masjid_owner_hide(p_post_id uuid, p_hidden boolean)
 returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_hidden then update private.masjid_posts set hidden_at=coalesce(hidden_at,now()), hidden_reason='owner' where id=p_post_id;
 else update private.masjid_posts set hidden_at=null, hidden_reason=null, report_count=0 where id=p_post_id; end if;
 return found;
end $$;

do $$ declare f text; begin
 foreach f in array array['masjid_admin_whoami(text)','masjid_admin_post(text,text,text)','masjid_admin_remove(text,uuid)','masjid_admin_times(text,jsonb)',
   'masjid_admin_helpers(text)','masjid_admin_add_helper(text,text,text)','masjid_admin_revoke_helper(text,uuid)','masjid_report(uuid,text)',
   'masjid_owner_overview()','masjid_owner_invite(text,text,text,text)','masjid_owner_revoke(uuid)','masjid_owner_hide(uuid,boolean)'] loop
  execute format('revoke all on function public.%s from public, anon, authenticated', f);
  execute format('grant execute on function public.%s to service_role', f);
 end loop;
end $$;

commit;
