-- Muslim Lanka v23: admin-controlled app settings (announcement banner, Hijri offset, Discover switch).
-- Additive only: one public read-only table, one private audit table, one audited save function.
-- Public clients read settings through the Edge Function `?api=settings` (anon SELECT under RLS).
-- Only an active staff administrator with an MFA (aal2) session can change a setting, with a reason,
-- optimistic version locking and a private audit record. The web app falls back to safe defaults
-- if this table does not exist, so the Edge Function can be deployed before or after this migration.
begin;

create table public.app_settings (
  key text primary key check (key in ('announcement','hijri','discover')),
  value jsonb not null check (jsonb_typeof(value)='object' and pg_column_size(value)<=4096),
  version integer not null default 1 check (version>0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.app_settings enable row level security;
create policy app_settings_public_read on public.app_settings for select to anon, authenticated using (true);
revoke all on table public.app_settings from public, anon, authenticated;
grant select on table public.app_settings to anon, authenticated;

create table private.app_settings_audit (
  id bigint generated always as identity primary key,
  key text not null,
  actor_id uuid not null references auth.users(id),
  reason text not null check (char_length(reason) between 5 and 500),
  before_value jsonb,
  after_value jsonb not null,
  created_at timestamptz not null default now()
);
alter table private.app_settings_audit enable row level security;
revoke all on table private.app_settings_audit from public, anon, authenticated;

create function public.settings_save(p_key text, p_value jsonb, p_version integer, p_reason text)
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
 elsif p_key='discover' then
   if (select array_agg(k order by k) from jsonb_object_keys(v) k) is distinct from array['enabled']
      or jsonb_typeof(v->'enabled')<>'boolean'
   then raise exception 'Invalid discover setting' using errcode='22023'; end if;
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

insert into public.app_settings(key,value) values
  ('announcement','{"enabled":false,"level":"info","text":{"en":"","ta":"","si":""},"expires_at":null}'),
  ('hijri','{"enabled":true,"offset_days":0}'),
  ('discover','{"enabled":true}')
on conflict (key) do nothing;

commit;
