-- Muslim Lanka: owner review of masjid facility suggestions from the staff portal.
-- Additive only: one private audit table and two functions. Nothing existing is changed.
--
--  public.facility_review_queue()                       pending suggestions grouped by masjid + facility, with Yes/No counts
--  public.facility_review(osm_key, facility, decision)  'yes' or 'no' publishes that answer; 'reject' discards all pending reports
--
-- Both need an active staff administrator with an MFA (aal2) session, like settings_save. Publishing reuses the
-- existing review triggers: approving one report copies it into masjid_facilities and approves the identical ones.
-- The Supabase Table Editor review described in docs/MASJID-FACILITIES.md keeps working.
begin;

create table private.masjid_facility_review_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id),
  osm_key text not null,
  facility text not null,
  decision text not null check (decision in ('yes','no','reject')),
  approved integer not null,
  rejected integer not null,
  created_at timestamptz not null default now()
);
alter table private.masjid_facility_review_audit enable row level security;
revoke all on table private.masjid_facility_review_audit from public, anon, authenticated;

create function public.facility_review_queue()
 returns jsonb
 language plpgsql stable security definer set search_path = '' as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'aal','') <> 'aal2' or not exists(
   select 1 from public.staff_members s where s.user_id = auth.uid() and s.active and s.role = 'administrator')
 then raise insufficient_privilege; end if;
 return coalesce((
  select jsonb_agg(jsonb_build_object(
    'osm_key', g.osm_key, 'mosque_name', g.mosque_name, 'facility', g.facility,
    'yes', g.yes, 'no', g.no, 'first_report', g.first_report, 'last_report', g.last_report,
    'published', f.available) order by g.first_report)
  from (
   select s.osm_key, s.facility,
          (array_agg(s.mosque_name order by s.created_at desc))[1] as mosque_name,
          count(*) filter (where s.available) as yes,
          count(*) filter (where not s.available) as no,
          min(s.created_at) as first_report, max(s.created_at) as last_report
   from public.masjid_facility_suggestions s
   where s.status = 'pending'
   group by s.osm_key, s.facility
   limit 500
  ) g
  left join public.masjid_facilities f on f.osm_key = g.osm_key and f.facility = g.facility
 ), '[]'::jsonb);
end $$;
revoke all on function public.facility_review_queue() from public, anon, authenticated;
grant execute on function public.facility_review_queue() to authenticated;

create function public.facility_review(p_osm_key text, p_facility text, p_decision text)
 returns jsonb
 language plpgsql security definer set search_path = '' as $$
declare v_avail boolean; v_id bigint; n_rej integer := 0; n_app integer := 0;
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'aal','') <> 'aal2' or not exists(
   select 1 from public.staff_members s where s.user_id = auth.uid() and s.active and s.role = 'administrator')
 then raise insufficient_privilege; end if;
 if p_decision is null or p_decision not in ('yes','no','reject')
    or p_facility is null or p_facility not in ('ladies_prayer','vehicle_parking','wheelchair_access','ladies_washroom')
    or p_osm_key is null or p_osm_key !~ '^(node|way|relation)/[0-9]{1,15}$'
 then raise exception 'Invalid review' using errcode = '22023'; end if;
 perform 1 from public.masjid_facility_suggestions
  where osm_key = p_osm_key and facility = p_facility and status = 'pending' for update;
 if not found then raise exception 'Nothing pending for this masjid and facility' using errcode = 'P0002'; end if;

 if p_decision = 'reject' then
  update public.masjid_facility_suggestions set status = 'rejected'
   where osm_key = p_osm_key and facility = p_facility and status = 'pending';
  get diagnostics n_rej = row_count;
 else
  v_avail := p_decision = 'yes';
  update public.masjid_facility_suggestions set status = 'rejected'
   where osm_key = p_osm_key and facility = p_facility and status = 'pending' and available <> v_avail;
  get diagnostics n_rej = row_count;
  select id into v_id from public.masjid_facility_suggestions
   where osm_key = p_osm_key and facility = p_facility and status = 'pending' and available = v_avail
   order by created_at limit 1;
  if v_id is not null then
   select count(*) into n_app from public.masjid_facility_suggestions
    where osm_key = p_osm_key and facility = p_facility and status = 'pending' and available = v_avail;
   -- The existing triggers publish this answer and approve the identical pending reports.
   update public.masjid_facility_suggestions set status = 'approved' where id = v_id;
  else
   -- Nobody reported this answer: the owner's own decision.
   insert into public.masjid_facilities (osm_key, facility, available, checked_on, source, updated_at)
    values (p_osm_key, p_facility, v_avail, (now() at time zone 'Asia/Colombo')::date, 'owner', now())
    on conflict (osm_key, facility) do update
    set available = excluded.available, checked_on = excluded.checked_on, source = 'owner', updated_at = now();
  end if;
 end if;
 insert into private.masjid_facility_review_audit (actor_id, osm_key, facility, decision, approved, rejected)
  values (auth.uid(), p_osm_key, p_facility, p_decision, n_app, n_rej);
 return jsonb_build_object('approved', n_app, 'rejected', n_rej);
end $$;
revoke all on function public.facility_review(text, text, text) from public, anon, authenticated;
grant execute on function public.facility_review(text, text, text) to authenticated;
commit;
