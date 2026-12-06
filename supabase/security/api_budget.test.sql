-- Isolated scratch database only. No production data or external network calls.
begin;
do $$
begin
  if has_function_privilege('anon', 'public.salah_take_budget(text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.salah_take_budget(text)', 'EXECUTE')
     or has_table_privilege('anon','private.salah_api_budget','SELECT')
     or has_table_privilege('authenticated','private.salah_api_budget','SELECT') then
    raise exception 'Unauthorized budget access';
  end if;
end $$;
set local role service_role;
do $$
declare i integer;
begin
  if public.salah_take_budget('unknown') then raise exception 'Invalid bucket accepted'; end if;
  if not public.salah_take_budget('photo') then raise exception 'First request denied'; end if;
  -- Force both caps without relying on test timing at clock boundaries.
  update private.salah_api_budget set day_count=1200 where bucket='photo';
  if public.salah_take_budget('photo') then raise exception 'Daily cap bypassed'; end if;
  update private.salah_api_budget set day_key=day_key-1, minute_key=minute_key-1 where bucket='photo';
  if not public.salah_take_budget('photo') then raise exception 'Expired windows not reset'; end if;
  if not public.salah_take_budget('lookup') then raise exception 'Separate bucket denied'; end if;
end $$;
reset role;
rollback;
