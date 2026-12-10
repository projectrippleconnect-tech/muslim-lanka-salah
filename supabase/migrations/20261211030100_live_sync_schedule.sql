-- Muslim Lanka LIVE: schedule for the collector. Apply only after the owner has approved it, the function
-- muslim-lanka-live-sync is deployed, and a dry run (?dry=1&source=acju, ...) has parsed each source correctly.
-- pg_cron calls the function every 15 minutes. Each call checks only the sources that are due (each source has its own
-- interval: DMC warnings 15 min, ACJU 60, MRCA 180, SLBFE 360, HAC changes daily), so most calls touch no website.
-- To stop collecting: select cron.unschedule(jobid) from cron.job where jobname = 'live-sync';
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'live-sync';
select cron.schedule(
  'live-sync',
  '*/15 * * * *',
  $job$select net.http_post(url := 'https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-live-sync', body := '{}'::jsonb, headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 10000)$job$
);
