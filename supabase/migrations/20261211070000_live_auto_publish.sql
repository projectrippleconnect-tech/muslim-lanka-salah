-- Muslim Lanka LIVE: owner's decision (11 Dec 2026, "for now make all approvals automatic").
-- 1. Every collected source goes to level A, so new items are published as they arrive (live_ingest and
--    live_hac_digest publish level A items). 'manual' items are created by an administrator and are published then.
--    To go back to review: update public.live_sources set level = 'B' where id <> 'manual';  (or per source in the staff portal)
-- 2. Items already waiting in review are published now.
-- 3. Safety net for automatic alerts: a weather, flood or landslide warning without an end time expires 24 hours after
--    the time the source gave it, so an old warning never stays in the feed as if it were current. Staff can set a
--    different end time on any item.
update public.live_sources set level = 'A' where id <> 'manual';

create function private.live_alert_expiry() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.category = 'alerts' and new.expires_at is null then
    new.expires_at := coalesce(new.published_at, now()) + interval '24 hours';
  end if;
  return new;
end $$;
revoke all on function private.live_alert_expiry() from public, anon, authenticated;
create trigger live_alert_expiry before insert on public.live_items for each row execute function private.live_alert_expiry();

update public.live_items set expires_at = coalesce(published_at, collected_at) + interval '24 hours'
 where category = 'alerts' and expires_at is null;

update public.live_items set status = 'published', first_published_at = coalesce(first_published_at, now()), version = version + 1, updated_at = now()
 where status = 'review';
