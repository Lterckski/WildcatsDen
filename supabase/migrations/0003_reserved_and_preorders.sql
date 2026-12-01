-- Reserved stock & advance pre-order flow:
-- 1. Placing an in-stock order reserves stock (`variants.reserved += qty`) without deducting overall `variants.stock`.
-- 2. Placing an advance order when available stock (`stock - reserved`) is 0 increments `variants.preordered += qty` and marks `order_items.is_preorder = true`.
-- 3. Confirming payment (`paid_at`) keeps stock reserved.
-- 4. Claiming at the office (`claim_order`) releases `reserved` (or `preordered`) and deducts overall `variants.stock`.
-- 5. Cancelling (`cancel_order` or 7-day `auto_cancel_orders`) releases `reserved` (or `preordered`) without changing `variants.stock`.

alter table public.products
  add column if not exists design text not null default '',
  add column if not exists color text not null default '',
  add column if not exists swatch text[] not null default '{}';

alter table public.variants
  add column if not exists reserved integer not null default 0 check (reserved >= 0),
  add column if not exists preordered integer not null default 0 check (preordered >= 0);

alter table public.order_items
  add column if not exists is_preorder boolean not null default false;

-- Places an order: reserves available stock (or records an advance pre-order if 0 available).
-- items: [{"variant_id": "...", "qty": 1, "preorder": false}]
create or replace function public.place_order(
  p_name text, p_email text, p_phone text, p_cit_student boolean, p_student_id text,
  p_payment_method text, p_gcash_ref text, p_items jsonb
) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  it jsonb;
  v record;
  q integer;
  want_preorder boolean;
  avail integer;
  t integer := 0;
begin
  if jsonb_array_length(p_items) = 0 then raise exception 'Your bag is empty'; end if;
  insert into orders (name, email, phone, cit_student, student_id, payment_method, gcash_ref, total)
  values (p_name, p_email, p_phone, p_cit_student, nullif(p_student_id, ''), p_payment_method, nullif(p_gcash_ref, ''), 0)
  returning * into o;

  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'qty')::integer;
    want_preorder := coalesce((it->>'preorder')::boolean, false);
    if q is null or q < 1 or q > 20 then raise exception 'Invalid quantity'; end if;

    select va.id, va.size, va.stock, va.reserved, va.preordered, va.price,
           p.name || case when p.color <> '' then ' — ' || p.color else '' end as name into v
      from variants va join products p on p.id = va.product_id
      where va.id = (it->>'variant_id')::uuid and p.active
      for update of va;

    if v.id is null then raise exception 'An item in your bag is no longer available'; end if;
    avail := greatest(0, v.stock - v.reserved);

    if avail >= q and not want_preorder then
      update variants set reserved = reserved + q where id = v.id;
      insert into order_items (order_id, variant_id, product_name, size, price, qty, is_preorder)
        values (o.id, v.id, v.name, v.size, v.price, q, false);
    elsif want_preorder then
      update variants set preordered = preordered + q where id = v.id;
      insert into order_items (order_id, variant_id, product_name, size, price, qty, is_preorder)
        values (o.id, v.id, v.name, v.size, v.price, q, true);
    else
      raise exception '% (%) has only % available', v.name, v.size, avail;
    end if;

    t := t + v.price * q;
  end loop;

  update orders set total = t where id = o.id returning * into o;
  return o;
end $$;

-- Claims a ready order at the office: releases reserved/preordered and deducts overall stock.
create or replace function public.claim_order(p_order uuid) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  oi record;
begin
  update orders
    set status = 'claimed',
        claimed_at = now(),
        paid_at = coalesce(paid_at, now())
    where id = p_order and status = 'ready'
    returning * into o;
  if not found then return null; end if;

  for oi in select variant_id, qty, is_preorder from order_items where order_id = p_order and variant_id is not null loop
    if oi.is_preorder then
      update variants
        set preordered = greatest(0, preordered - oi.qty),
            stock = greatest(0, stock - oi.qty)
        where id = oi.variant_id;
    else
      update variants
        set reserved = greatest(0, reserved - oi.qty),
            stock = greatest(0, stock - oi.qty)
        where id = oi.variant_id;
    end if;
  end loop;

  return o;
end $$;

-- Cancels an open order and releases its reserved or pre-ordered count (stock was never deducted).
create or replace function public.cancel_order(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  oi record;
begin
  update orders set status = 'cancelled', cancelled_at = now(), cancel_reason = p_reason
    where id = p_order and status in ('pending', 'ready');
  if not found then return; end if;

  for oi in select variant_id, qty, is_preorder from order_items where order_id = p_order and variant_id is not null loop
    if oi.is_preorder then
      update variants set preordered = greatest(0, preordered - oi.qty) where id = oi.variant_id;
    else
      update variants set reserved = greatest(0, reserved - oi.qty) where id = oi.variant_id;
    end if;
  end loop;
end $$;

-- Quick +/- stock adjustment from the admin inventory page.
create or replace function public.adjust_stock(p_variant uuid, p_delta integer) returns public.variants
language plpgsql security definer set search_path = public as $$
declare
  v public.variants;
begin
  update variants
    set stock = greatest(0, stock + p_delta)
    where id = p_variant
    returning * into v;
  return v;
end $$;

revoke execute on function public.place_order, public.claim_order, public.cancel_order, public.auto_cancel_orders, public.adjust_stock from public, anon, authenticated;
grant execute on function public.place_order, public.claim_order, public.cancel_order, public.auto_cancel_orders, public.adjust_stock to service_role;
