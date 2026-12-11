-- Muslim Lanka LIVE: owner's decision, 11 Dec 2026 17:14 ("For now make everything automatic, no need for my approval or
-- review"). APPLIED 11 Dec 2026 as 20261211114523. Police, Ministry of Health and National Transport Commission go to level A like every other collected
-- source, so their items publish on arrival; the items waiting for review are published now.
-- To go back to review for a source: update public.live_sources set level = 'B' where id = '<id>';  (or in the staff portal)
begin;
update public.live_sources set level = 'A' where id <> 'manual' and level <> 'A';
update public.live_items set status = 'published', first_published_at = coalesce(first_published_at, now()), version = version + 1, updated_at = now()
 where status = 'review';
commit;
