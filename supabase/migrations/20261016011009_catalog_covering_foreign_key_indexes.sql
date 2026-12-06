-- Additive covering indexes for existing foreign keys; no row or policy changes.
begin;
create index intake_keys_submission_idx on private.intake_keys(submission_id);
create index catalog_audit_actor_idx on public.catalog_audit(actor_id);
create index catalog_entries_creator_idx on public.catalog_entries(created_by);
create index catalog_evidence_reviewer_idx on public.catalog_evidence(reviewer_id);
create index catalog_evidence_source_idx on public.catalog_evidence(source_id);
create index catalog_evidence_submitter_idx on public.catalog_evidence(submitted_by);
create index catalog_sources_creator_idx on public.catalog_sources(created_by);
create index submission_reviews_actor_idx on public.submission_reviews(actor_id);
commit;
