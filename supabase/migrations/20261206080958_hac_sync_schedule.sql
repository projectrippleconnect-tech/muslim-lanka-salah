-- Nightly HAC directory sync (v29), hosted in Supabase. Owner approved 2026-12-06.
-- pg_cron calls the Edge Function muslim-lanka-hac-sync at 21:15 UTC (02:45 Asia/Colombo).
-- The function itself refuses to run more than once per 20 hours, so extra calls are harmless.
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'hac-directory-sync';
select cron.schedule(
  'hac-directory-sync',
  '15 21 * * *',
  $job$select net.http_post(url := 'https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-hac-sync', body := '{}'::jsonb, headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 10000)$job$
);
