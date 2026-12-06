-- Pending migration: only apply after owner provisions the same dedicated randomly generated
-- 256-bit hex token in Vault (salah_hac_sync_secret) and Edge Function secret (HAC_SYNC_SECRET).
-- Never put the token into migration text, cron commands, logs, or GitHub.
do $$
begin
  if (select count(*) from vault.decrypted_secrets
      where name = 'salah_hac_sync_secret' and decrypted_secret ~ '^[a-f0-9]{64}$') <> 1 then
    raise exception 'Missing or invalid dedicated HAC scheduler credential in Vault';
  end if;
end $$;
-- Preserve the existing nightly window exactly. pg_cron replaces a named job for the same user.
select cron.schedule(
  'hac-directory-sync',
  '*/5 21-22 * * *',
  $job$
  select net.http_post(
    url := 'https://tkcgbjttebqqgwdmzzhm.supabase.co/functions/v1/muslim-lanka-hac-sync',
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-ml-hac-sync-secret', s.decrypted_secret
    ),
    timeout_milliseconds := 10000
  )
  from vault.decrypted_secrets s
  where s.name = 'salah_hac_sync_secret' and s.decrypted_secret ~ '^[a-f0-9]{64}$'
  $job$
);
