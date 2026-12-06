
create table if not exists public.boycott_campaign_reference (
 id uuid primary key default gen_random_uuid(),
 source_key text not null references public.source_directory(source_key) on update restrict on delete restrict,
 target_name text not null check (length(target_name) between 2 and 120),
 target_key text not null check (target_key ~ '^[a-z0-9][a-z0-9-]{1,119}$'),
 campaign_tier text not null check (campaign_tier in ('consumer_priority','grassroots_organic','pressure')),
 citation_url text not null check (citation_url ~ '^https://[^[:space:]]+$'),
 source_publication_date date not null,
 reviewed_at timestamptz not null,
 explanatory_note text not null check (length(explanatory_note) between 15 and 500),
 status text not null default 'pending' check (status in ('pending','published','withdrawn')),
 updated_at timestamptz not null default now(),
 unique (source_key,target_key),
 constraint bds_only_first_release check (source_key='bds_guide')
);
alter table public.boycott_campaign_reference enable row level security;
drop policy if exists public_campaign_references on public.boycott_campaign_reference;
create policy public_campaign_references on public.boycott_campaign_reference
 for select to anon,authenticated using (
   status='published' and exists(
     select 1 from public.source_directory s
     where s.source_key=boycott_campaign_reference.source_key and s.is_visible
   )
 );
revoke all on public.boycott_campaign_reference from public,anon,authenticated;
grant select on public.boycott_campaign_reference to anon,authenticated;
create index if not exists boycott_campaign_target_idx
 on public.boycott_campaign_reference(target_key) where status='published';

insert into public.boycott_campaign_reference
(source_key,target_name,target_key,campaign_tier,citation_url,source_publication_date,reviewed_at,explanatory_note,status)
values
 ('bds_guide','SodaStream','sodastream','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Listed by the BDS movement as a consumer boycott priority in its cited guide.','published'),
 ('bds_guide','RE/MAX','remax','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Listed by the BDS movement as a consumer boycott priority in its cited guide.','published'),
 ('bds_guide','McDonald''s','mcdonalds','grassroots_organic','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Listed as an organic campaign target supported by BDS; not a BDS-launched priority campaign.','published'),
 ('bds_guide','Coca-Cola','coca-cola','grassroots_organic','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Listed as an organic campaign target supported by BDS; not a BDS-launched priority campaign.','published'),
 ('bds_guide','Burger King','burger-king','grassroots_organic','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Listed as an organic campaign target supported by BDS; not a BDS-launched priority campaign.','published'),
 ('bds_guide','Papa John''s','papa-johns','grassroots_organic','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Listed as an organic campaign target supported by BDS; not a BDS-launched priority campaign.','published'),
 ('bds_guide','Pizza Hut','pizza-hut','grassroots_organic','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Listed as an organic campaign target supported by BDS; not a BDS-launched priority campaign.','published'),
 ('bds_guide','Domino''s Pizza','dominos-pizza','grassroots_organic','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Listed as an organic campaign target supported by BDS; not a BDS-launched priority campaign.','published'),
 ('bds_guide','Wix','wix','grassroots_organic','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Listed as an organic campaign target supported by BDS; not a BDS-launched priority campaign.','published')
on conflict (source_key,target_key) do nothing;
