-- Muslim Lanka (Supabase project tkcgbjttebqqgwdmzzhm): schema reference snapshot
-- Generated 2026-12-06 from the production catalog with read-only queries (pg_get_*def, pg_policies,
-- information_schema). Schemas: public, private. Each section matches the server-side md5 shown.
--
-- THIS IS A REFERENCE, NOT A REPLAYABLE MIGRATION. Objects appear grouped by type rather than in
-- dependency order, foreign keys are shown unqualified, and extensions, sequences, defaults on
-- auth.* and PUBLIC/column grants are not included. For a replayable baseline the owner should
-- run `supabase db dump --schema public,private` with database credentials.

-- ===== tables (md5 55802e4601997dbfd8d3c039b1752090) =====
create table private.intake_keys (
  key text not null,
  payload jsonb not null,
  submission_id bigint not null,
  constraint intake_keys_pkey PRIMARY KEY (key),
  constraint intake_keys_submission_id_fkey FOREIGN KEY (submission_id) REFERENCES submission_queue(id),
  constraint intake_keys_key_check CHECK (((char_length(key) >= 16) AND (char_length(key) <= 128)))
);

create table private.source_sync_runs (
  id bigint generated always as identity not null,
  source_key text not null,
  started_at timestamp with time zone default now() not null,
  finished_at timestamp with time zone,
  outcome text not null,
  records_received integer default 0 not null,
  records_published integer default 0 not null,
  schema_version text,
  content_sha256 text,
  details text default ''::text not null,
  constraint source_sync_runs_pkey PRIMARY KEY (id),
  constraint source_sync_runs_source_key_fkey FOREIGN KEY (source_key) REFERENCES source_directory(source_key),
  constraint complete_run_has_finish CHECK (((outcome <> ALL (ARRAY['reviewed'::text, 'published'::text])) OR (finished_at IS NOT NULL))),
  constraint source_sync_runs_content_sha256_check CHECK (((content_sha256 IS NULL) OR (content_sha256 ~ '^[0-9a-f]{64}$'::text))),
  constraint source_sync_runs_details_check CHECK ((length(details) <= 1000)),
  constraint source_sync_runs_outcome_check CHECK ((outcome = ANY (ARRAY['blocked'::text, 'failed'::text, 'staged'::text, 'reviewed'::text, 'published'::text]))),
  constraint source_sync_runs_records_published_check CHECK ((records_published >= 0)),
  constraint source_sync_runs_records_received_check CHECK ((records_received >= 0))
);

create table public.boycott_campaign_reference (
  id uuid default gen_random_uuid() not null,
  source_key text not null,
  target_name text not null,
  target_key text not null,
  campaign_tier text not null,
  citation_url text not null,
  source_publication_date date not null,
  reviewed_at timestamp with time zone not null,
  explanatory_note text not null,
  status text default 'pending'::text not null,
  updated_at timestamp with time zone default now() not null,
  constraint boycott_campaign_reference_source_key_target_key_key UNIQUE (source_key, target_key),
  constraint boycott_campaign_reference_pkey PRIMARY KEY (id),
  constraint boycott_campaign_reference_source_key_fkey FOREIGN KEY (source_key) REFERENCES source_directory(source_key) ON UPDATE RESTRICT ON DELETE RESTRICT,
  constraint bds_only_first_release CHECK ((source_key = 'bds_guide'::text)),
  constraint boycott_campaign_reference_campaign_tier_check CHECK ((campaign_tier = ANY (ARRAY['consumer_priority'::text, 'grassroots_organic'::text, 'pressure'::text]))),
  constraint boycott_campaign_reference_citation_url_check CHECK ((citation_url ~ '^https://[^[:space:]]+$'::text)),
  constraint boycott_campaign_reference_explanatory_note_check CHECK (((length(explanatory_note) >= 15) AND (length(explanatory_note) <= 500))),
  constraint boycott_campaign_reference_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'published'::text, 'withdrawn'::text]))),
  constraint boycott_campaign_reference_target_key_check CHECK ((target_key ~ '^[a-z0-9][a-z0-9-]{1,119}$'::text)),
  constraint boycott_campaign_reference_target_name_check CHECK (((length(target_name) >= 2) AND (length(target_name) <= 120)))
);

create table public.catalog_audit (
  id bigint generated always as identity not null,
  entity text not null,
  entity_id uuid not null,
  actor_id uuid not null,
  reason text not null,
  before_record jsonb,
  after_record jsonb,
  created_at timestamp with time zone default now() not null,
  constraint catalog_audit_pkey PRIMARY KEY (id),
  constraint catalog_audit_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id)
);

create table public.catalog_entries (
  id uuid default gen_random_uuid() not null,
  kind text not null,
  name text not null,
  brand text default ''::text not null,
  category text not null,
  pack_size text default ''::text not null,
  gtin text,
  city text default ''::text not null,
  address text default ''::text not null,
  latitude double precision,
  longitude double precision,
  description text default ''::text not null,
  status text default 'draft'::text not null,
  version integer default 1 not null,
  created_by uuid not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  search_document tsvector generated always as (to_tsvector('simple'::regconfig, ((((((((name || ' '::text) || brand) || ' '::text) || category) || ' '::text) || city) || ' '::text) || COALESCE(gtin, ''::text)))) stored,
  constraint catalog_entries_gtin_key UNIQUE (gtin),
  constraint catalog_entries_pkey PRIMARY KEY (id),
  constraint catalog_entries_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id),
  constraint catalog_entries_address_check CHECK ((char_length(address) <= 300)),
  constraint catalog_entries_brand_check CHECK ((char_length(brand) <= 160)),
  constraint catalog_entries_category_check CHECK (((char_length(TRIM(BOTH FROM category)) >= 2) AND (char_length(TRIM(BOTH FROM category)) <= 100))),
  constraint catalog_entries_check CHECK ((((latitude IS NULL) AND (longitude IS NULL)) OR ((latitude IS NOT NULL) AND (longitude IS NOT NULL) AND ((latitude >= ('-90'::integer)::double precision) AND (latitude <= (90)::double precision)) AND ((longitude >= ('-180'::integer)::double precision) AND (longitude <= (180)::double precision))))),
  constraint catalog_entries_check1 CHECK (((kind = 'product'::text) OR ((gtin IS NULL) AND (pack_size = ''::text) AND (city <> ''::text)))),
  constraint catalog_entries_check2 CHECK (((kind = 'outlet'::text) OR ((latitude IS NULL) AND (longitude IS NULL)))),
  constraint catalog_entries_city_check CHECK ((char_length(city) <= 100)),
  constraint catalog_entries_description_check CHECK ((char_length(description) <= 2000)),
  constraint catalog_entries_gtin_check CHECK (((gtin IS NULL) OR valid_gtin14(gtin))),
  constraint catalog_entries_kind_check CHECK ((kind = ANY (ARRAY['product'::text, 'outlet'::text]))),
  constraint catalog_entries_name_check CHECK (((char_length(TRIM(BOTH FROM name)) >= 3) AND (char_length(TRIM(BOTH FROM name)) <= 160))),
  constraint catalog_entries_pack_size_check CHECK ((char_length(pack_size) <= 80)),
  constraint catalog_entries_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text])))
);

create table public.catalog_evidence (
  id uuid default gen_random_uuid() not null,
  entry_id uuid not null,
  source_id uuid not null,
  claim_type text not null,
  reference text not null,
  assessment text not null,
  source_url text not null,
  scope_note text not null,
  scope_confirmed boolean default false not null,
  publication_authorized boolean default false not null,
  checked_at timestamp with time zone not null,
  valid_from date,
  valid_until date,
  consent_at timestamp with time zone,
  consent_withdrawn_at timestamp with time zone,
  snapshot_complete boolean default false not null,
  compatibility_reviewed boolean default false not null,
  review_status text default 'pending'::text not null,
  submitted_by uuid not null,
  reviewer_id uuid,
  reviewed_at timestamp with time zone,
  reviewed boolean generated always as (((reviewer_id IS NOT NULL) AND (reviewed_at IS NOT NULL))) stored,
  version integer default 1 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint catalog_evidence_entry_id_source_id_claim_type_reference_key UNIQUE (entry_id, source_id, claim_type, reference),
  constraint catalog_evidence_pkey PRIMARY KEY (id),
  constraint catalog_evidence_entry_id_fkey FOREIGN KEY (entry_id) REFERENCES catalog_entries(id),
  constraint catalog_evidence_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES auth.users(id),
  constraint catalog_evidence_source_id_fkey FOREIGN KEY (source_id) REFERENCES catalog_sources(id),
  constraint catalog_evidence_submitted_by_fkey FOREIGN KEY (submitted_by) REFERENCES auth.users(id),
  constraint catalog_evidence_check CHECK (((valid_until IS NULL) OR (valid_from IS NULL) OR (valid_until >= valid_from))),
  constraint catalog_evidence_check1 CHECK ((((claim_type = 'certification'::text) AND (assessment = ANY (ARRAY['verified_current'::text, 'revoked'::text, 'suspended'::text, 'needs_recheck'::text]))) OR ((claim_type = 'halal_operator'::text) AND (assessment = 'operator_declared'::text)) OR ((claim_type = 'muslim_owned'::text) AND (assessment = 'business_declared'::text)) OR ((claim_type = 'origin'::text) AND (assessment = ANY (ARRAY['sri_lankan_manufactured'::text, 'sri_lankan_owned'::text, 'imported'::text, 'unknown'::text]))) OR ((claim_type = 'boycott'::text) AND (assessment = ANY (ARRAY['listed'::text, 'no_match'::text, 'unknown'::text]))))),
  constraint catalog_evidence_check2 CHECK (((review_status <> 'approved'::text) OR ((reviewer_id IS NOT NULL) AND (reviewer_id <> submitted_by) AND (reviewed_at IS NOT NULL) AND publication_authorized AND scope_confirmed))),
  constraint catalog_evidence_check3 CHECK (((review_status <> 'approved'::text) OR (claim_type <> 'certification'::text) OR ((valid_from IS NOT NULL) AND (valid_until IS NOT NULL)))),
  constraint catalog_evidence_check4 CHECK (((review_status <> 'approved'::text) OR (claim_type <> ALL (ARRAY['halal_operator'::text, 'muslim_owned'::text])) OR ((consent_at IS NOT NULL) AND (consent_withdrawn_at IS NULL)))),
  constraint catalog_evidence_claim_type_check CHECK ((claim_type = ANY (ARRAY['certification'::text, 'halal_operator'::text, 'muslim_owned'::text, 'origin'::text, 'boycott'::text]))),
  constraint catalog_evidence_reference_check CHECK (((char_length(TRIM(BOTH FROM reference)) >= 3) AND (char_length(TRIM(BOTH FROM reference)) <= 160))),
  constraint catalog_evidence_review_status_check CHECK ((review_status = ANY (ARRAY['pending'::text, 'approved'::text, 'withdrawn'::text, 'rejected'::text]))),
  constraint catalog_evidence_scope_note_check CHECK (((char_length(TRIM(BOTH FROM scope_note)) >= 5) AND (char_length(TRIM(BOTH FROM scope_note)) <= 1000))),
  constraint catalog_evidence_source_url_check CHECK ((source_url ~ '^https://[^[:space:]@]+$'::text))
);

create table public.catalog_sources (
  id uuid default gen_random_uuid() not null,
  name text not null,
  url text not null,
  source_type text default 'certification'::text not null,
  status text default 'disabled'::text not null,
  publication_authorized boolean default false not null,
  version integer default 1 not null,
  created_by uuid not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint catalog_sources_pkey PRIMARY KEY (id),
  constraint catalog_sources_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id),
  constraint catalog_sources_name_check CHECK (((char_length(TRIM(BOTH FROM name)) >= 3) AND (char_length(TRIM(BOTH FROM name)) <= 160))),
  constraint catalog_sources_source_type_check CHECK ((source_type = ANY (ARRAY['certification'::text, 'operator'::text, 'origin'::text, 'boycott'::text]))),
  constraint catalog_sources_status_check CHECK ((status = ANY (ARRAY['disabled'::text, 'approved'::text]))),
  constraint catalog_sources_url_check CHECK ((url ~ '^https://[^[:space:]@]+$'::text))
);

create table public.source_directory (
  source_key text not null,
  display_name text not null,
  publisher_name text not null,
  source_family text not null,
  official_url text not null,
  lookup_url text not null,
  access_mode text not null,
  publication_permission_confirmed boolean default false not null,
  feed_status text default 'not_connected'::text not null,
  last_successful_sync_at timestamp with time zone,
  last_reviewed_at timestamp with time zone,
  latest_snapshot_count integer default 0 not null,
  freshness_hours integer default 168 not null,
  sort_order integer default 100 not null,
  is_visible boolean default true not null,
  status_message text default ''::text not null,
  updated_at timestamp with time zone default now() not null,
  constraint source_directory_pkey PRIMARY KEY (source_key),
  constraint no_unlicensed_published_records CHECK ((publication_permission_confirmed OR (latest_snapshot_count = 0))),
  constraint only_authorized_live_feed CHECK (((feed_status <> 'connected'::text) OR (publication_permission_confirmed AND (last_successful_sync_at IS NOT NULL)))),
  constraint source_directory_access_mode_check CHECK ((access_mode = ANY (ARRAY['manual_official_lookup'::text, 'official_readable_page'::text, 'partner_feed_required'::text]))),
  constraint source_directory_display_name_check CHECK (((length(display_name) >= 3) AND (length(display_name) <= 120))),
  constraint source_directory_feed_status_check CHECK ((feed_status = ANY (ARRAY['not_connected'::text, 'pending_review'::text, 'connected'::text, 'stale'::text, 'blocked'::text]))),
  constraint source_directory_freshness_hours_check CHECK (((freshness_hours >= 1) AND (freshness_hours <= 8760))),
  constraint source_directory_latest_snapshot_count_check CHECK ((latest_snapshot_count >= 0)),
  constraint source_directory_lookup_url_check CHECK ((lookup_url ~ '^https://[^[:space:]]+$'::text)),
  constraint source_directory_official_url_check CHECK ((official_url ~ '^https://[^[:space:]]+$'::text)),
  constraint source_directory_publisher_name_check CHECK (((length(publisher_name) >= 3) AND (length(publisher_name) <= 140))),
  constraint source_directory_source_family_check CHECK ((source_family = ANY (ARRAY['halal_certification'::text, 'boycott_reference'::text]))),
  constraint source_directory_source_key_check CHECK ((source_key ~ '^[a-z][a-z0-9_]{2,49}$'::text)),
  constraint source_directory_status_message_check CHECK ((length(status_message) <= 600))
);

create table public.staff_members (
  user_id uuid not null,
  role text not null,
  active boolean default true not null,
  constraint staff_members_pkey PRIMARY KEY (user_id),
  constraint staff_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id),
  constraint staff_members_role_check CHECK ((role = ANY (ARRAY['reviewer'::text, 'administrator'::text])))
);

create table public.submission_queue (
  id bigint generated always as identity not null,
  kind text not null,
  name text not null,
  email text,
  message text not null,
  consent boolean default false not null,
  status text default 'pending'::text not null,
  version integer default 1 not null,
  created_at timestamp with time zone default now() not null,
  constraint submission_queue_pkey PRIMARY KEY (id),
  constraint submission_queue_check CHECK (((kind <> 'business'::text) OR consent)),
  constraint submission_queue_email_check CHECK (((email IS NULL) OR ((char_length(email) <= 150) AND (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'::text)))),
  constraint submission_queue_kind_check CHECK ((kind = ANY (ARRAY['business'::text, 'product'::text, 'correction'::text]))),
  constraint submission_queue_message_check CHECK (((char_length(message) >= 10) AND (char_length(message) <= 2000))),
  constraint submission_queue_name_check CHECK (((char_length(name) >= 3) AND (char_length(name) <= 120))),
  constraint submission_queue_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'reviewed'::text, 'rejected'::text]))),
  constraint submission_queue_version_check CHECK ((version > 0))
);

create table public.submission_reviews (
  id bigint generated always as identity not null,
  submission_id bigint not null,
  previous_status text not null,
  new_status text not null,
  actor_id uuid not null,
  reason text not null,
  reviewed_at timestamp with time zone default now() not null,
  constraint submission_reviews_pkey PRIMARY KEY (id),
  constraint submission_reviews_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id),
  constraint submission_reviews_submission_id_fkey FOREIGN KEY (submission_id) REFERENCES submission_queue(id),
  constraint submission_reviews_reason_check CHECK (((char_length(reason) >= 5) AND (char_length(reason) <= 500)))
);

-- ===== indexes (md5 49e5db86a21bca780383faaeda7d569c) =====
CREATE INDEX intake_keys_submission_idx ON private.intake_keys USING btree (submission_id);
CREATE INDEX source_sync_runs_source_time_idx ON private.source_sync_runs USING btree (source_key, started_at DESC);
CREATE INDEX boycott_campaign_target_idx ON public.boycott_campaign_reference USING btree (target_key) WHERE (status = 'published'::text);
CREATE INDEX catalog_audit_actor_idx ON public.catalog_audit USING btree (actor_id);
CREATE INDEX catalog_coordinates_idx ON public.catalog_entries USING btree (latitude, longitude) WHERE ((status = 'published'::text) AND (kind = 'outlet'::text));
CREATE INDEX catalog_entries_creator_idx ON public.catalog_entries USING btree (created_by);
CREATE INDEX catalog_outlet_geography_idx ON public.catalog_entries USING gist (((st_setsrid(st_makepoint(longitude, latitude), 4326))::geography)) WHERE ((status = 'published'::text) AND (kind = 'outlet'::text) AND (latitude IS NOT NULL) AND (longitude IS NOT NULL));
CREATE INDEX catalog_public_keyset_idx ON public.catalog_entries USING btree (kind, status, id);
CREATE INDEX catalog_search_idx ON public.catalog_entries USING gin (search_document);
CREATE INDEX catalog_evidence_reviewer_idx ON public.catalog_evidence USING btree (reviewer_id);
CREATE INDEX catalog_evidence_source_idx ON public.catalog_evidence USING btree (source_id);
CREATE INDEX catalog_evidence_submitter_idx ON public.catalog_evidence USING btree (submitted_by);
CREATE INDEX evidence_entry_idx ON public.catalog_evidence USING btree (entry_id, review_status, claim_type);
CREATE INDEX catalog_sources_creator_idx ON public.catalog_sources USING btree (created_by);
CREATE INDEX source_directory_visible_sort_idx ON public.source_directory USING btree (sort_order, source_key) WHERE is_visible;
CREATE INDEX intake_pending_idx ON public.submission_queue USING btree (status, id DESC);
CREATE INDEX reviews_intake_idx ON public.submission_reviews USING btree (submission_id, id DESC);
CREATE INDEX submission_reviews_actor_idx ON public.submission_reviews USING btree (actor_id);

-- ===== views (md5 6ea13685ae7e91ba54dc411705b8d727) =====
create view public.directory_entries with (security_invoker=true) as
 SELECT id,
    kind,
    name,
    brand,
    category,
    pack_size,
    gtin,
    city,
    address,
    latitude,
    longitude,
    description,
    status,
    version,
    updated_at
   FROM catalog_entries;

-- ===== rls (md5 657367652d5c969753b19af874c47b69) =====
alter table private.intake_keys enable row level security;
alter table private.source_sync_runs enable row level security;
alter table public.boycott_campaign_reference enable row level security;
alter table public.catalog_audit enable row level security;
alter table public.catalog_entries enable row level security;
alter table public.catalog_evidence enable row level security;
alter table public.catalog_sources enable row level security;
alter table public.source_directory enable row level security;
alter table public.staff_members enable row level security;
alter table public.submission_queue enable row level security;
alter table public.submission_reviews enable row level security;

-- ===== policies (md5 4a12738d4fcb5bbb724a4b999bac5dd4) =====
create policy public_campaign_references on public.boycott_campaign_reference as PERMISSIVE for SELECT to anon, authenticated
  using (((status = 'published'::text) AND (EXISTS ( SELECT 1
   FROM source_directory s
  WHERE ((s.source_key = boycott_campaign_reference.source_key) AND s.is_visible)))));

create policy staff_catalog_audit on public.catalog_audit as PERMISSIVE for SELECT to authenticated
  using (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy published_entries on public.catalog_entries as PERMISSIVE for SELECT to anon
  using ((status = 'published'::text));

create policy staff_catalog_insert on public.catalog_entries as PERMISSIVE for INSERT to authenticated
  with check (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy staff_catalog_read on public.catalog_entries as PERMISSIVE for SELECT to authenticated
  using (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy staff_catalog_update on public.catalog_entries as PERMISSIVE for UPDATE to authenticated
  using (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))))
  with check (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy reviewed_evidence on public.catalog_evidence as PERMISSIVE for SELECT to anon
  using (((review_status = 'approved'::text) AND publication_authorized AND (EXISTS ( SELECT 1
   FROM catalog_sources s
  WHERE ((s.id = catalog_evidence.source_id) AND (s.status = 'approved'::text) AND s.publication_authorized))) AND (EXISTS ( SELECT 1
   FROM catalog_entries e
  WHERE ((e.id = catalog_evidence.entry_id) AND (e.status = 'published'::text))))));

create policy staff_catalog_insert on public.catalog_evidence as PERMISSIVE for INSERT to authenticated
  with check (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy staff_catalog_read on public.catalog_evidence as PERMISSIVE for SELECT to authenticated
  using (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy staff_catalog_update on public.catalog_evidence as PERMISSIVE for UPDATE to authenticated
  using (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))))
  with check (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy approved_sources on public.catalog_sources as PERMISSIVE for SELECT to anon
  using (((status = 'approved'::text) AND publication_authorized));

create policy staff_catalog_insert on public.catalog_sources as PERMISSIVE for INSERT to authenticated
  with check (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy staff_catalog_read on public.catalog_sources as PERMISSIVE for SELECT to authenticated
  using (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy staff_catalog_update on public.catalog_sources as PERMISSIVE for UPDATE to authenticated
  using (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))))
  with check (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy source_directory_public_read on public.source_directory as PERMISSIVE for SELECT to anon, authenticated
  using (is_visible);

create policy staff_self on public.staff_members as PERMISSIVE for SELECT to authenticated
  using (((user_id = ( SELECT auth.uid() AS uid)) AND active AND (( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text)));

create policy staff_intake_read on public.submission_queue as PERMISSIVE for SELECT to authenticated
  using (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy staff_intake_update on public.submission_queue as PERMISSIVE for UPDATE to authenticated
  using (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))))
  with check (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

create policy staff_review_read on public.submission_reviews as PERMISSIVE for SELECT to authenticated
  using (((( SELECT (( SELECT auth.jwt() AS jwt) ->> 'aal'::text)) = 'aal2'::text) AND (EXISTS ( SELECT 1
   FROM staff_members s
  WHERE ((s.user_id = ( SELECT auth.uid() AS uid)) AND s.active)))));

-- ===== functions (md5 902e1aa4b3b36f54969dfa559030482b) =====
CREATE OR REPLACE FUNCTION private.audit_intake_review()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare reason text:=current_setting('app.review_reason',true);
begin
 if new.status is not distinct from old.status then
   if new.version<>old.version then raise exception 'Version cannot change without review';end if;
   return new;
 end if;
 if auth.uid() is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(select 1 from public.staff_members s where s.user_id=auth.uid() and s.active) then raise insufficient_privilege;end if;
 if reason is null or char_length(reason) not between 5 and 500 then raise exception 'Review reason required';end if;
 if new.version<>old.version+1 then raise exception 'Invalid version';end if;
 insert into public.submission_reviews(submission_id,previous_status,new_status,actor_id,reason) values(old.id,old.status,new.status,auth.uid(),reason);
 return new;
end $function$
;

CREATE OR REPLACE FUNCTION private.catalog_audit_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 insert into public.catalog_audit(entity,entity_id,actor_id,reason,before_record,after_record) values(TG_TABLE_NAME,new.id,auth.uid(),current_setting('app.catalog_reason'),case when TG_OP='UPDATE' then to_jsonb(old) else null end,to_jsonb(new));
 return new;
end $function$
;

CREATE OR REPLACE FUNCTION private.catalog_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare reason text:=current_setting('app.catalog_reason',true); member_role text; changed_identity boolean;
begin
 select role into member_role from public.staff_members where user_id=auth.uid() and active;
 if member_role is null or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise insufficient_privilege;end if;
 if reason is null or char_length(trim(reason)) not between 5 and 500 then raise exception 'Review reason required' using errcode='22023';end if;
 if TG_OP='UPDATE' and new.id<>old.id then raise exception 'Immutable identity' using errcode='22023';end if;
 if TG_OP='UPDATE' then new.version:=old.version+1;new.created_at:=old.created_at;else new.version:=1;new.created_at:=now();end if;
 new.updated_at:=now();
 if TG_TABLE_NAME='catalog_sources' then
  if member_role<>'administrator' then raise insufficient_privilege;end if;
  if TG_OP='INSERT' then new.created_by:=auth.uid();else
   new.created_by:=old.created_by;
   if row(new.url,new.source_type) is distinct from row(old.url,old.source_type) and exists(select 1 from public.catalog_evidence where source_id=old.id and review_status='approved') then raise exception 'Withdraw approved evidence before changing source identity' using errcode='22023';end if;
  end if;
 elsif TG_TABLE_NAME='catalog_entries' then
  if TG_OP='INSERT' then new.created_by:=auth.uid();else
   new.created_by:=old.created_by;
   if new.kind<>old.kind then raise exception 'Immutable entry kind' using errcode='22023';end if;
   changed_identity:=row(new.name,new.brand,new.category,new.pack_size,new.gtin,new.city,new.address,new.latitude,new.longitude) is distinct from row(old.name,old.brand,old.category,old.pack_size,old.gtin,old.city,old.address,old.latitude,old.longitude);
   if changed_identity and exists(select 1 from public.catalog_evidence where entry_id=old.id and review_status='approved') then raise exception 'Withdraw approved evidence before changing item identity' using errcode='22023';end if;
  end if;
 elsif TG_TABLE_NAME='catalog_evidence' then
  if TG_OP='INSERT' then new.submitted_by:=auth.uid();new.review_status:='pending';new.reviewer_id:=null;new.reviewed_at:=null;
  else
   new.submitted_by:=old.submitted_by;
   if row(new.entry_id,new.source_id,new.claim_type,new.reference) is distinct from row(old.entry_id,old.source_id,old.claim_type,old.reference) then raise exception 'Immutable evidence scope identity' using errcode='22023';end if;
   -- Any substantive edit requires fresh independent review, even if an old approval is submitted.
   if (to_jsonb(new)-array['version','updated_at','review_status','reviewer_id','reviewed_at','reviewed']) is distinct from (to_jsonb(old)-array['version','updated_at','review_status','reviewer_id','reviewed_at','reviewed']) then
    new.review_status:='pending';new.reviewer_id:=null;new.reviewed_at:=null;new.submitted_by:=auth.uid();
   elsif new.review_status='approved' then
    if new.submitted_by=auth.uid() then raise exception 'A second staff reviewer is required' using errcode='42501';end if;
    new.reviewer_id:=auth.uid();new.reviewed_at:=now();
   else new.reviewer_id:=null;new.reviewed_at:=null;
   end if;
  end if;
  if new.claim_type in('halal_operator','muslim_owned') and not exists(select 1 from public.catalog_entries e where e.id=new.entry_id and e.kind='outlet') then raise exception 'Operator declarations apply to an exact outlet, not a product' using errcode='22023';end if;
  if new.claim_type='origin' and not exists(select 1 from public.catalog_entries e where e.id=new.entry_id and e.kind='product') then raise exception 'Product origin evidence requires a product' using errcode='22023';end if;
  if new.checked_at>now() or (new.consent_at is not null and new.consent_at>now()) then raise exception 'Future checks or consent are invalid' using errcode='22023';end if;
  if not exists(select 1 from public.catalog_sources s where s.id=new.source_id and s.source_type=case when new.claim_type in('halal_operator','muslim_owned') then 'operator' else new.claim_type end) then raise exception 'Source type does not match evidence' using errcode='22023';end if;
  if new.review_status='approved' and not exists(select 1 from public.catalog_sources s where s.id=new.source_id and s.status='approved' and s.publication_authorized) then raise exception 'Source permission is required' using errcode='22023';end if;
 end if;
 return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.catalog_nearby(p_lat double precision, p_lng double precision, p_radius double precision DEFAULT 25000, p_query text DEFAULT ''::text, p_city text DEFAULT ''::text, p_limit integer DEFAULT 31, p_after_distance double precision DEFAULT NULL::double precision, p_after_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(entry jsonb, distance_m double precision)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION public.catalog_save(p_entity text, p_id uuid, p_version integer, p_record jsonb, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare table_name text; allowed text[]; columns_sql text; select_sql text; update_sql text; key text; prior jsonb; result jsonb; record jsonb;
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise insufficient_privilege;end if;
 if jsonb_typeof(p_record)<>'object' or p_record='{}'::jsonb or p_record is null or p_version is null or p_version<0 then raise exception 'Invalid record' using errcode='22023';end if;
 case p_entity
 when 'entry' then table_name:='catalog_entries';allowed:=array['kind','name','brand','category','pack_size','gtin','city','address','latitude','longitude','description','status'];
 when 'source' then table_name:='catalog_sources';allowed:=array['name','url','source_type','status','publication_authorized'];
 when 'evidence' then table_name:='catalog_evidence';allowed:=array['entry_id','source_id','claim_type','reference','assessment','source_url','scope_note','scope_confirmed','publication_authorized','checked_at','valid_from','valid_until','consent_at','consent_withdrawn_at','snapshot_complete','compatibility_reviewed','review_status'];
 else raise exception 'Unknown entity' using errcode='22023';end case;
 for key in select jsonb_object_keys(p_record) loop
  if not(key=any(allowed)) then raise exception 'Field is not editable' using errcode='22023';end if;
 end loop;
 perform set_config('app.catalog_reason',p_reason,true);
 if p_version=0 then
  p_id:=coalesce(p_id,gen_random_uuid());record:=p_record||jsonb_build_object('id',p_id);
  select string_agg(format('%I',x),','),string_agg(format('v.%I',x),',') into columns_sql,select_sql from jsonb_object_keys(record) x;
  execute format('insert into public.%1$I(%2$s) select %3$s from jsonb_populate_record(null::public.%1$I,$1) v returning to_jsonb(%1$I.*)',table_name,columns_sql,select_sql) using record into result;
 else
  execute format('select to_jsonb(t) from public.%I t where id=$1 for update',table_name) using p_id into prior;
  if prior is null then raise no_data_found;end if;
  if (prior->>'version')::integer<>p_version then raise serialization_failure;end if;
  select string_agg(format('%1$I=v.%1$I',x),',') into update_sql from jsonb_object_keys(p_record) x;
  record:=prior||p_record;
  execute format('update public.%1$I t set %2$s from jsonb_populate_record(null::public.%1$I,$1) v where t.id=$2 returning to_jsonb(t.*)',table_name,update_sql) using record,p_id into result;
 end if;
 return result;
end $function$
;

CREATE OR REPLACE FUNCTION public.catalog_search(p_kind text DEFAULT NULL::text, p_query text DEFAULT ''::text, p_after uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 30, p_category text DEFAULT NULL::text)
 RETURNS SETOF directory_entries
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select v.* from public.catalog_entries e join public.directory_entries v on v.id=e.id
 where e.status='published' and (p_kind is null or e.kind=p_kind) and (p_after is null or e.id>p_after)
 and (p_category is null or e.category=p_category)
 and (trim(p_query)='' or e.gtin=lpad(p_query,14,'0') or e.search_document @@ (
  select to_tsquery('simple',string_agg(quote_literal(t)||':*',' & ')) from unnest(tsvector_to_array(to_tsvector('simple',left(p_query,120)))) t))
 order by e.id limit least(greatest(p_limit,1),50)
 $function$
;

CREATE OR REPLACE FUNCTION public.catalog_snapshot(p_entries uuid[], p_sources uuid[] DEFAULT '{}'::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
 if p_entries is null or cardinality(p_entries)>30 or cardinality(p_sources)>20 then raise exception 'Snapshot bounds exceeded' using errcode='22023';end if;
 return jsonb_build_object(
 'entries',(select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) from public.directory_entries v where v.id=any(p_entries) and v.status='published'),
 'evidence',(select coalesce(jsonb_agg(data),'[]'::jsonb) from (
  select jsonb_build_object('id',e.id,'entry_id',e.entry_id,'source_id',e.source_id,'claim_type',e.claim_type,'reference',e.reference,'assessment',e.assessment,'source_url',e.source_url,'scope_note',e.scope_note,'scope_confirmed',e.scope_confirmed,'publication_authorized',e.publication_authorized,'checked_at',e.checked_at,'valid_from',e.valid_from,'valid_until',e.valid_until,'consent_at',e.consent_at,'consent_withdrawn_at',e.consent_withdrawn_at,'snapshot_complete',e.snapshot_complete,'compatibility_reviewed',e.compatibility_reviewed,'review_status',e.review_status,'reviewed',e.reviewed,'reviewed_at',e.reviewed_at,'version',e.version,'updated_at',e.updated_at) as data from public.catalog_evidence e
  where e.entry_id=any(p_entries) and e.review_status='approved'
   and exists(select 1 from public.directory_entries v where v.id=e.entry_id and v.status='published')
  order by e.id limit 1000) evidence_rows),
 'sources',(select coalesce(jsonb_agg(data),'[]'::jsonb) from (
  select jsonb_build_object('id',s.id,'name',s.name,'url',s.url,'source_type',s.source_type,'status',s.status,'publication_authorized',s.publication_authorized,'version',s.version) as data
  from public.catalog_sources s where s.status='approved' and s.publication_authorized and (s.id=any(p_sources) or exists(select 1 from public.catalog_evidence e where e.entry_id=any(p_entries) and e.source_id=s.id and e.review_status='approved'))
  order by s.id limit 101) source_rows));
end $function$
;

CREATE OR REPLACE FUNCTION public.intake_ready()
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO ''
AS $function$select true$function$
;

CREATE OR REPLACE FUNCTION public.public_catalog_coverage()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'published_products',count(*) filter (where kind='product'),
    'published_restaurants',count(*) filter (where kind='outlet'),
    'last_catalog_update',max(updated_at)
  )
  from public.catalog_entries
  where status='published'
$function$
;

CREATE OR REPLACE FUNCTION public.review_intake(p_id bigint, p_status text, p_version integer, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item public.submission_queue;
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise insufficient_privilege;end if;
 if p_status not in('pending','reviewed','rejected') or p_status is null or p_version is null or p_reason is null or char_length(p_reason) not between 5 and 500 then raise exception 'Invalid review';end if;
 select * into item from public.submission_queue where id=p_id for update;
 if not found then raise no_data_found;end if;
 if item.version<>p_version then raise serialization_failure;end if;
 if item.status=p_status then return jsonb_build_object('changed',0,'status',item.status,'version',item.version);end if;
 perform set_config('app.review_reason',p_reason,true);
 update public.submission_queue set status=p_status,version=version+1 where id=p_id;
 return jsonb_build_object('changed',1,'status',p_status,'version',item.version+1);
end $function$
;

CREATE OR REPLACE FUNCTION public.submit_intake(p_kind text, p_name text, p_email text, p_message text, p_consent boolean, p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare prior private.intake_keys; new_id bigint; payload jsonb:=jsonb_build_array(p_kind,p_name,p_email,p_message,p_consent);
begin
 if char_length(p_key) not between 16 and 128 or p_key is null then raise exception 'Invalid idempotency key';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_key,0));
 select * into prior from private.intake_keys where key=p_key;
 if found then
  if prior.payload<>payload then raise unique_violation;end if;
  return jsonb_build_object('id',prior.submission_id,'status',(select status from public.submission_queue where id=prior.submission_id),'duplicate',true);
 end if;
 insert into public.submission_queue(kind,name,email,message,consent) values(p_kind,p_name,p_email,p_message,p_consent) returning id into new_id;
 insert into private.intake_keys(key,payload,submission_id) values(p_key,payload,new_id);
 return jsonb_build_object('id',new_id,'status','pending','duplicate',false);
end $function$
;

CREATE OR REPLACE FUNCTION public.valid_gtin14(value text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO ''
AS $function$
 select case when value ~ '^[0-9]{14}$' then
 (select sum(substring(value from i for 1)::integer*case when i%2=1 then 3 else 1 end) from generate_series(1,14) i)%10=0 else false end
 $function$
;

-- ===== triggers (md5 c2bf52aa991e69ccce1156e05d799684) =====
CREATE TRIGGER catalog_audit AFTER INSERT OR UPDATE ON public.catalog_entries FOR EACH ROW EXECUTE FUNCTION private.catalog_audit_write();
CREATE TRIGGER catalog_guard BEFORE INSERT OR UPDATE ON public.catalog_entries FOR EACH ROW EXECUTE FUNCTION private.catalog_guard();
CREATE TRIGGER catalog_audit AFTER INSERT OR UPDATE ON public.catalog_evidence FOR EACH ROW EXECUTE FUNCTION private.catalog_audit_write();
CREATE TRIGGER catalog_guard BEFORE INSERT OR UPDATE ON public.catalog_evidence FOR EACH ROW EXECUTE FUNCTION private.catalog_guard();
CREATE TRIGGER catalog_audit AFTER INSERT OR UPDATE ON public.catalog_sources FOR EACH ROW EXECUTE FUNCTION private.catalog_audit_write();
CREATE TRIGGER catalog_guard BEFORE INSERT OR UPDATE ON public.catalog_sources FOR EACH ROW EXECUTE FUNCTION private.catalog_guard();
CREATE TRIGGER intake_review_audit AFTER UPDATE ON public.submission_queue FOR EACH ROW EXECUTE FUNCTION private.audit_intake_review();

-- ===== grants (md5 7b4f2da71c715b167691f4981ba045e3) =====
grant SELECT on table public.boycott_campaign_reference to anon;
grant SELECT on table public.boycott_campaign_reference to authenticated;
grant SELECT on table public.catalog_audit to authenticated;
grant INSERT, SELECT, UPDATE on table public.catalog_entries to authenticated;
grant INSERT, SELECT, UPDATE on table public.catalog_evidence to authenticated;
grant execute on function catalog_nearby(double precision,double precision,double precision,text,text,integer,double precision,uuid) to anon;
grant execute on function catalog_nearby(double precision,double precision,double precision,text,text,integer,double precision,uuid) to authenticated;
grant execute on function catalog_save(text,uuid,integer,jsonb,text) to authenticated;
grant execute on function catalog_search(text,text,uuid,integer,text) to anon;
grant execute on function catalog_search(text,text,uuid,integer,text) to authenticated;
grant execute on function catalog_snapshot(uuid[],uuid[]) to anon;
grant execute on function catalog_snapshot(uuid[],uuid[]) to authenticated;
grant INSERT, SELECT, UPDATE on table public.catalog_sources to authenticated;
grant SELECT on table public.directory_entries to anon;
grant SELECT on table public.directory_entries to authenticated;
grant execute on function public_catalog_coverage() to anon;
grant execute on function public_catalog_coverage() to authenticated;
grant execute on function review_intake(bigint,text,integer,text) to authenticated;
grant SELECT on table public.source_directory to anon;
grant SELECT on table public.source_directory to authenticated;
grant SELECT on table public.staff_members to authenticated;
grant SELECT on table public.submission_queue to authenticated;
grant SELECT on table public.submission_reviews to authenticated;
grant execute on function valid_gtin14(text) to anon;
grant execute on function valid_gtin14(text) to authenticated;
