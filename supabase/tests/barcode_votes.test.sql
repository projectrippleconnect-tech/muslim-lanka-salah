-- Barcodes named by readers (v62b). Run after 20261213190000_barcode_votes.sql (uses live_ok/live_results).
\set ON_ERROR_STOP 0
truncate public.live_results;
truncate public.barcode_products, public.barcode_votes;
create temp table v(k text, r jsonb);
select public.live_ok('votes are private', not has_table_privilege('anon', 'public.barcode_votes', 'select')
  and not has_function_privilege('anon', 'public.barcode_vote(text,text,text,text)', 'execute')
  and has_function_privilege('service_role', 'public.barcode_vote(text,text,text,text)', 'execute'));
insert into v select 'a1', public.barcode_vote('4796027481798', 'Kik Cola', null, repeat('a', 64));
select public.live_ok('one vote is not published', (select (r->>'votes')::int = 1 and not (r->>'published')::boolean from v where k = 'a1')
  and not exists (select 1 from public.barcode_products where code = '4796027481798'));
insert into v select 'a2', public.barcode_vote('4796027481798', 'KIK  cola', 'Ceylon Beverage Can', repeat('a', 64));
select public.live_ok('the same device voting again still counts once', (select (r->>'votes')::int = 1 from v where k = 'a2'));
insert into v select 'b1', public.barcode_vote('4796027481798', 'Kik-Cola', null, repeat('b', 64));
select public.live_ok('two devices naming the same brand publish it as reader, with the maker one of them gave',
  (select (r->>'votes')::int = 2 and (r->>'published')::boolean from v where k = 'b1')
  and (select source = 'reader' and brand = 'Kik-Cola' and company = 'Ceylon Beverage Can' from public.barcode_products where code = '4796027481798'));
insert into v select 'c1', public.barcode_vote('4796027481804', 'Alpha', null, repeat('c', 64));
insert into v select 'd1', public.barcode_vote('4796027481804', 'Beta', null, repeat('d', 64));
select public.live_ok('two different brands publish nothing', not exists (select 1 from public.barcode_products where code = '4796027481804'));
select public.barcode_put('4796027481811', 'Real', 'Real Brand', null, 'open_food_facts');
insert into v select 'e1', public.barcode_vote('4796027481811', 'Fake', null, repeat('e', 64));
insert into v select 'f1', public.barcode_vote('4796027481811', 'Fake', null, repeat('f', 64));
select public.live_ok('readers never replace Open Food Facts', (select brand = 'Real Brand' and source = 'open_food_facts' from public.barcode_products where code = '4796027481811'));
do $$ begin
  begin perform public.barcode_vote('4796027481798', ' ', null, repeat('a', 64)); perform public.live_ok('empty brand refused', false);
  exception when others then perform public.live_ok('empty brand refused', sqlstate = '22023'); end;
  begin perform public.barcode_vote('12', 'Brand', null, repeat('a', 64)); perform public.live_ok('bad code refused', false);
  exception when others then perform public.live_ok('bad code refused', sqlstate = '22023'); end;
end $$;
insert into public.barcode_votes(code, device_hash, brand, brand_key) select lpad(g::text, 13, '9'), repeat('9', 64), 'X' || g, 'x' || g from generate_series(1, 20) g;
do $$ begin
  begin perform public.barcode_vote('4796027481828', 'Brand', null, repeat('9', 64)); perform public.live_ok('21st vote in a day refused', false);
  exception when others then perform public.live_ok('21st vote in a day refused', sqlstate = '54000'); end;
end $$;
select public.live_ok('label reads and staff still work', (public.barcode_put('4796027481835', null, 'B', null, 'label')->>'saved')::boolean);
select name, case when ok then 'PASS' else 'FAIL' end from public.live_results order by id;
