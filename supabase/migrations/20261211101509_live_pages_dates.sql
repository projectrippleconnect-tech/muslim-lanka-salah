-- Muslim Lanka LIVE: correct the dates of two page sources (found on the first production run, 11 Dec 2026 15:15).
--  Inland Revenue prints each date before its link, with the next row's date close after it: read the date before.
--  Colombo Municipal Council prints the item's own date at the end of the link text: read that date and cut it from the title.
-- Their items (10, all from that first run) are removed and collected again on the next run with the right dates.
-- Needs the collector with config "date" (deployed e588864). APPLIED 11 Dec 2026 15:45 Colombo as 20261211101509 (owner: "Go").
begin;
update public.live_sources set config = config || '{"date":"before"}' where id = 'ird';
update public.live_sources set config = config || '{"date":"title","max_age_days":45}' where id = 'cmc';
delete from public.live_items where source_id in ('ird', 'cmc');
update public.live_sources set items_seen = 0, etag = null, last_modified = null, next_check_at = now() where id in ('ird', 'cmc');
commit;
