-- Muslim Lanka push (v53): pg_cron calls the app's sender every minute. Each call sends only what is due (each item once),
-- queues new official LIVE notices for browsers that asked for them, and drops prayer reminders more than 15 minutes late.
-- To stop sending: select cron.unschedule(jobid) from cron.job where jobname = 'push-send';
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'push-send';
select cron.schedule(
  'push-send',
  '* * * * *',
  $job$select net.http_post(url := 'https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-web?api=push-send', body := '{}'::jsonb, headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 30000)$job$
);
