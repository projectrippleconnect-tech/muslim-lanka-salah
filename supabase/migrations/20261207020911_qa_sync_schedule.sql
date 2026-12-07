-- Ask a Scholar (v37): schedule for the IslamQA index sync. Apply only after the owner has approved it and a
-- dry run (?dry=1&wait=1) of muslim-lanka-qa-sync has parsed islamqa.info correctly.
-- pg_cron calls the function every 5 minutes from 20:00 to 20:55 UTC (01:30-02:25 Asia/Colombo). The function
-- starts a new run only when the last complete accepted run is more than 6 days old, so islamqa.info is read
-- about once a week (roughly 300 pages, 2 seconds apart); the other calls skip without touching the site.
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'qa-index-sync';
select cron.schedule(
  'qa-index-sync',
  '*/5 20 * * *',
  $job$select net.http_post(url := 'https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-qa-sync', body := '{}'::jsonb, headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 10000)$job$
);
