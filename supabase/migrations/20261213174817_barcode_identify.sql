-- v62: barcodes identified for everyone.
--  barcode_products   one row per barcode: product name, brand and company, and where that came from:
--                       open_food_facts  the Open Food Facts product page (copied when a scan finds it there)
--                       label            read from a photo of the pack by an AI model, kept only when the model also read
--                                        the same barcode digits on the pack (the server checks this before saving)
--                       staff            entered or corrected by the owner (never overwritten by the other two)
--                     Private: only the server reads it (service role). The app shows where each answer came from.
--  barcode_ai_calls   label reads per device per day, to cap the AI cost (30 per device, 1000 in all, per day).
--  barcode_put()      called by the server: saves a row unless a higher-ranked source already holds that barcode.
--  barcode_ai_quota() called by the server before each label read: true while the device and the day are under the caps.
-- To correct a barcode, edit its row in the Table Editor and set source = 'staff'.

create table if not exists public.barcode_products (
  code text primary key check (code ~ '^[0-9]{8,14}$'),
  name text check (name is null or char_length(name) between 1 and 160),
  brand text check (brand is null or char_length(brand) between 1 and 100),
  company text check (company is null or char_length(company) between 1 and 200),
  source text not null check (source in ('open_food_facts', 'label', 'staff')),
  reads integer not null default 1 check (reads >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (brand is not null or company is not null)
);
create index if not exists barcode_products_prefix_idx on public.barcode_products (code text_pattern_ops);

create table if not exists public.barcode_ai_calls (
  day date not null,
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  n integer not null default 0,
  primary key (day, device_hash)
);

alter table public.barcode_products enable row level security;
alter table public.barcode_ai_calls enable row level security;
revoke all on public.barcode_products, public.barcode_ai_calls from public, anon, authenticated;

create or replace function public.barcode_put(p_code text, p_name text, p_brand text, p_company text, p_source text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text := left(nullif(btrim(p_name), ''), 160);
  v_brand text := left(nullif(btrim(p_brand), ''), 100);
  v_company text := left(nullif(btrim(p_company), ''), 200);
  v_rank int := case p_source when 'staff' then 3 when 'open_food_facts' then 2 when 'label' then 1 end;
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

create or replace function public.barcode_ai_quota(p_device_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Colombo')::date; v_n int;
begin
  if p_device_hash is null or p_device_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid device' using errcode = '22023'; end if;
  delete from public.barcode_ai_calls where day < v_day - 7;
  if (select coalesce(sum(n), 0) from public.barcode_ai_calls where day = v_day) >= 1000 then return false; end if;
  insert into public.barcode_ai_calls(day, device_hash, n) values (v_day, p_device_hash, 1)
    on conflict (day, device_hash) do update set n = public.barcode_ai_calls.n + 1 returning n into v_n;
  return v_n <= 30;
end $$;

revoke all on function public.barcode_put(text, text, text, text, text), public.barcode_ai_quota(text) from public, anon, authenticated;
grant execute on function public.barcode_put(text, text, text, text, text), public.barcode_ai_quota(text) to service_role;
grant select, insert, update, delete on public.barcode_products, public.barcode_ai_calls to service_role;
