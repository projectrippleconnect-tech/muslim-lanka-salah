-- HAC full list: HAC's paging repeats and skips a few brands, so the sync also reads the consumer and
-- industrial lists and combines them. Owner approved 2026-12-06.
alter table public.hac_listing_stage drop constraint if exists hac_listing_stage_kind_check;
alter table public.hac_listing_stage add constraint hac_listing_stage_kind_check check (kind in ('all','consumer','industrial','cancelled'));
