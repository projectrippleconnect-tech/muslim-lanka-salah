-- Barcodes identified for everyone (v62). Run after 20261213174817_barcode_identify.sql (uses live_ok/live_results).
\set ON_ERROR_STOP 0
truncate public.live_results;
truncate public.barcode_products, public.barcode_ai_calls;

select public.live_ok('anon and authenticated cannot read or write the barcode table',
  not has_table_privilege('anon', 'public.barcode_products', 'select') and not has_table_privilege('anon', 'public.barcode_products', 'insert')
  and not has_table_privilege('authenticated', 'public.barcode_products', 'select') and not has_table_privilege('anon', 'public.barcode_ai_calls', 'select'));
select public.live_ok('only the service role may call the functions',
  not has_function_privilege('anon', 'public.barcode_put(text,text,text,text,text)', 'execute')
  and not has_function_privilege('authenticated', 'public.barcode_ai_quota(text)', 'execute')
  and has_function_privilege('service_role', 'public.barcode_put(text,text,text,text,text)', 'execute'));

select public.live_ok('a label read is saved', (public.barcode_put('4796027481798', 'Cola 250ml', 'Kik', 'Ceylon Beverage Can (Pvt) Ltd', 'label')->>'saved')::boolean);
create temp table r(k text, saved boolean);
insert into r select 'off', (public.barcode_put('4796027481798', 'Cola', 'Kik Cola', null, 'open_food_facts')->>'saved')::boolean;
select public.live_ok('Open Food Facts replaces a label read and keeps the company it did not give',
  (select saved from r where k = 'off')
  and (select source = 'open_food_facts' and brand = 'Kik Cola' and company = 'Ceylon Beverage Can (Pvt) Ltd' and reads = 2 from public.barcode_products where code = '4796027481798'));
insert into r select 'label2', (public.barcode_put('4796027481798', 'X', 'Other', 'Other Co', 'label')->>'saved')::boolean;
select public.live_ok('a later label read does not replace Open Food Facts',
  not (select saved from r where k = 'label2') and (select brand = 'Kik Cola' and reads = 3 from public.barcode_products where code = '4796027481798'));
insert into r select 'staff', (public.barcode_put('4796027481798', null, 'Kik', null, 'staff')->>'saved')::boolean;
insert into r select 'off2', (public.barcode_put('4796027481798', null, 'Wrong', null, 'open_food_facts')->>'saved')::boolean;
select public.live_ok('staff wins and is never replaced',
  (select saved from r where k = 'staff') and not (select saved from r where k = 'off2')
  and (select brand = 'Kik' and source = 'staff' from public.barcode_products where code = '4796027481798'));
do $$ begin
  begin perform public.barcode_put('12ab', null, 'B', null, 'label'); perform public.live_ok('bad code refused', false);
  exception when others then perform public.live_ok('bad code refused', sqlstate = '22023'); end;
  begin perform public.barcode_put('4796027481804', 'Name only', null, ' ', 'label'); perform public.live_ok('row without brand or company refused', false);
  exception when others then perform public.live_ok('row without brand or company refused', sqlstate = '22023'); end;
  begin perform public.barcode_put('4796027481804', null, 'B', null, 'reader'); perform public.live_ok('unknown source refused', false);
  exception when others then perform public.live_ok('unknown source refused', sqlstate = '22023'); end;
end $$;
insert into r select 'long', (public.barcode_put('4796027481811', repeat('n', 300), repeat('b', 300), repeat('c', 300), 'label')->>'saved')::boolean;
select public.live_ok('long text is cut to the column limits', (select saved from r where k = 'long')
  and (select char_length(name) = 160 and char_length(brand) = 100 and char_length(company) = 200 from public.barcode_products where code = '4796027481811'));

-- Quota: 30 a device a day, 1000 in all.
select public.live_ok('first 30 reads of a device are allowed',
  (select bool_and(public.barcode_ai_quota(repeat('a', 64))) from generate_series(1, 30)));
select public.live_ok('the 31st is refused', not public.barcode_ai_quota(repeat('a', 64)));
select public.live_ok('another device is still allowed', public.barcode_ai_quota(repeat('b', 64)));
update public.barcode_ai_calls set n = 1000 where device_hash = repeat('b', 64);
select public.live_ok('no device is allowed once the day reaches 1000', not public.barcode_ai_quota(repeat('c', 64)));
insert into public.barcode_ai_calls values ((now() at time zone 'Asia/Colombo')::date - 9, repeat('d', 64), 5);
insert into r select 'q', public.barcode_ai_quota(repeat('e', 64));
select public.live_ok('rows older than a week are removed', (select saved is not null from r where k = 'q')
  and not exists (select 1 from public.barcode_ai_calls where device_hash = repeat('d', 64)));
do $$ begin
  begin perform public.barcode_ai_quota('nothex'); perform public.live_ok('bad device id refused', false);
  exception when others then perform public.live_ok('bad device id refused', sqlstate = '22023'); end;
end $$;

select name, case when ok then 'PASS' else 'FAIL' end from public.live_results order by id;
