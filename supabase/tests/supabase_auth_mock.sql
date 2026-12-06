-- Minimal stand-in for Supabase auth helpers (roles anon/authenticated must already exist).
-- Minimal stand-in for Supabase roles and the auth helpers the migration relies on.

create schema auth; create schema private;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('test.jwt',true),''),'{}')::jsonb $$;
grant usage on schema auth, public to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
create table public.staff_members(user_id uuid primary key references auth.users(id), role text not null, active boolean not null default true);
grant select on public.staff_members to authenticated;
insert into auth.users values ('11111111-1111-1111-1111-111111111111'),('22222222-2222-2222-2222-222222222222');
insert into public.staff_members values ('11111111-1111-1111-1111-111111111111','administrator',true),('22222222-2222-2222-2222-222222222222','reviewer',true);
