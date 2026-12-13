-- v62b: barcodes named by the people who scan them, shared once two agree. No account and no AI key needed.
--  barcode_votes   one vote per device per barcode: the brand (and maker) a reader typed or confirmed for a barcode we did not know.
--  barcode_vote()  called by the server: saves the vote (20 a day per device) and, when two different devices name the same
--                  brand, saves it to barcode_products as source 'reader' (never over Open Food Facts or the owner's rows).
-- The app shows these as "Named by people who scanned it. Check the pack." The owner corrects a row by setting source = 'staff'.

alter table public.barcode_products drop constraint if exists barcode_products_source_check;
alter table public.barcode_products add constraint barcode_products_source_check check (source in ('open_food_facts', 'label', 'reader', 'staff'));

create table if not exists public.barcode_votes (
  code text not null check (code ~ '^[0-9]{8,14}$'),
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  brand text not null check (char_length(brand) between 2 and 100),
  brand_key text not null check (char_length(brand_key) between 1 and 100),
  company text check (company is null or char_length(company) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (code, device_hash)
);
create index if not exists barcode_votes_device_idx on public.barcode_votes (device_hash, created_at desc);
alter table public.barcode_votes enable row level security;
revoke all on public.barcode_votes from public, anon, authenticated;
grant select, insert, update, delete on public.barcode_votes to service_role;

create or replace function public.barcode_put(p_code text, p_name text, p_brand text, p_company text, p_source text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text := left(nullif(btrim(p_name), ''), 160);
  v_brand text := left(nullif(btrim(p_brand), ''), 100);
  v_company text := left(nullif(btrim(p_company), ''), 200);
  v_rank int := case p_source when 'staff' then 3 when 'open_food_facts' then 2 when 'label' then 1 when 'reader' then 1 end;
  v_old text; v_saved boolean := false;
begin
  if p_code is null or p_code !~ '^[0-9]{8,14}$' or v_rank is null or (v_brand is null and v_company is null)
  then raise exception 'Invalid barcode row' using errcode = '22023'; end if;
  select source into v_old from public.barcode_products where code = p_code for update;
  if v_old is null then
    insert into public.barcode_products(code, name, brand, company, source) values (p_code, v_name, v_brand, v_company, p_source);
    v_saved := true;
  elsif v_rank >= (case v_old when 'staff' then 3 when 'open_food_facts' then 2 else 1 end) then
    update public.barcode_products set name = coalesce(v_name, name), brand = coalesce(v_brand, brand), company = coalesce(v_company, company),
      source = p_source, reads = reads + 1, updated_at = now() where code = p_code;
    v_saved := true;
  else
    update public.barcode_products set reads = reads + 1 where code = p_code;
  end if;
  return jsonb_build_object('saved', v_saved);
end $$;

create or replace function public.barcode_vote(p_code text, p_brand text, p_company text, p_device_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_brand text := left(btrim(regexp_replace(coalesce(p_brand, ''), '\s+', ' ', 'g')), 100);
  v_company text := left(nullif(btrim(regexp_replace(coalesce(p_company, ''), '\s+', ' ', 'g')), ''), 200);
  v_key text; v_n int; v_published boolean := false;
begin
  v_key := left(regexp_replace(lower(v_brand), '[^[:alnum:]]', '', 'g'), 100);
  if p_code is null or p_code !~ '^[0-9]{8,14}$' or char_length(v_brand) < 2 or v_key = '' or p_device_hash is null or p_device_hash !~ '^[0-9a-f]{64}$'
  then raise exception 'Invalid vote' using errcode = '22023'; end if;
  if (select count(*) from public.barcode_votes where device_hash = p_device_hash and created_at > now() - interval '1 day') >= 20
  then raise exception 'Too many votes' using errcode = '54000'; end if;
  insert into public.barcode_votes(code, device_hash, brand, brand_key, company) values (p_code, p_device_hash, v_brand, v_key, v_company)
    on conflict (code, device_hash) do update set brand = excluded.brand, brand_key = excluded.brand_key, company = excluded.company, created_at = now();
  select count(*) into v_n from public.barcode_votes where code = p_code and brand_key = v_key;
  if v_n >= 2 then
    v_published := coalesce((public.barcode_put(p_code, null, v_brand,
      (select company from public.barcode_votes where code = p_code and brand_key = v_key and company is not null order by created_at desc limit 1), 'reader')->>'saved')::boolean, false);
  end if;
  return jsonb_build_object('votes', v_n, 'published', v_published);
end $$;

revoke all on function public.barcode_vote(text, text, text, text), public.barcode_put(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.barcode_vote(text, text, text, text), public.barcode_put(text, text, text, text, text) to service_role;
