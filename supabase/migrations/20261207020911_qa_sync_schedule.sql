-- Ask a Scholar (v37): schedule for the IslamQA index sync. Apply only after the owner has approved it and a
-- dry run (?dry=1&wait=1) of muslim-lanka-qa-sync has parsed islamqa.info correctly.
-- pg_cron calls the function every 5 minutes from 20:00 to 21:55 UTC (01:30-03:25 Asia/Colombo), 24 calls of up to
-- 35 pages. A new run starts only when the last complete accepted run is more than 6 days old, so islamqa.info is
-- read about once a week (the first run, 2026-12-07, needed over 1,000 pages, 2 seconds apart: about two nights);
-- the other calls skip without touching the site. A run left unfinished for 6 days is discarded.
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'qa-index-sync';
select cron.schedule(
  'qa-index-sync',
  '*/5 20,21 * * *',
  $job$select net.http_post(url := 'https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-qa-sync', body := '{}'::jsonb, headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 10000)$job$
);
