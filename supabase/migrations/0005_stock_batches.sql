-- Delivered stock batches (bulk restock log mirroring the "Delivered Batches" spreadsheet tab).

create table if not exists public.stock_batches (
  id uuid primary key default gen_random_uuid(),
  batch_no text not null,
  date_received date not null default current_date,
  received_by text not null default '',
  status text not null default 'Received by SSG',
  remarks text not null default '',
  total_qty integer not null default 0 check (total_qty >= 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.stock_batch_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.stock_batches(id) on delete cascade,
  variant_id uuid references public.variants(id) on delete set null,
  product_name text not null,
  size text not null,
  qty integer not null check (qty > 0)
);

create index if not exists stock_batches_date_idx on public.stock_batches (date_received desc, created_at desc);
create index if not exists stock_batch_items_batch_idx on public.stock_batch_items (batch_id);

alter table public.stock_batches enable row level security;
alter table public.stock_batch_items enable row level security;

drop policy if exists "staff manage stock batches" on public.stock_batches;
create policy "staff manage stock batches" on public.stock_batches for all
  using (public.my_role() is not null) with check (public.my_role() is not null);

drop policy if exists "staff manage stock batch items" on public.stock_batch_items;
create policy "staff manage stock batch items" on public.stock_batch_items for all
  using (public.my_role() is not null) with check (public.my_role() is not null);

grant select, insert, update, delete on public.stock_batches, public.stock_batch_items to authenticated;
grant all on public.stock_batches, public.stock_batch_items to service_role;

-- Atomically records a delivered stock batch and increments variants.stock for every item.
-- p_items: [{"variant_id": "...", "qty": 10}]
create or replace function public.record_stock_batch(
  p_batch_no text,
  p_date_received date,
  p_received_by text,
  p_status text,
  p_remarks text,
  p_created_by uuid,
  p_items jsonb
) returns public.stock_batches
language plpgsql security definer set search_path = public as $$
declare
  b public.stock_batches;
  it jsonb;
  v record;
  q integer;
  total integer := 0;
begin
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one item with a quantity greater than 0';
  end if;

  insert into public.stock_batches (batch_no, date_received, received_by, status, remarks, total_qty, created_by)
  values (
    trim(p_batch_no),
    coalesce(p_date_received, current_date),
    trim(coalesce(p_received_by, '')),
    coalesce(nullif(trim(p_status), ''), 'Received by SSG'),
    trim(coalesce(p_remarks, '')),
    0,
    p_created_by
  )
  returning * into b;

  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'qty')::integer;
    if q is null or q < 1 or q > 5000 then
      raise exception 'Invalid batch quantity';
    end if;

    select va.id, va.size,
           p.name || case when p.color <> '' then ' — ' || p.color else '' end as name
      into v
      from public.variants va
      join public.products p on p.id = va.product_id
      where va.id = (it->>'variant_id')::uuid
      for update of va;

    if v.id is null then
      raise exception 'A selected product size no longer exists';
    end if;

    update public.variants set stock = stock + q where id = v.id;
    insert into public.stock_batch_items (batch_id, variant_id, product_name, size, qty)
      values (b.id, v.id, v.name, v.size, q);
    total := total + q;
  end loop;

  update public.stock_batches set total_qty = total where id = b.id returning * into b;
  return b;
end $$;

revoke execute on function public.record_stock_batch from public, anon, authenticated;
grant execute on function public.record_stock_batch to service_role;
