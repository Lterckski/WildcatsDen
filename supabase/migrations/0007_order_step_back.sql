-- Admins can move an order back one step (e.g. a payment confirmed by mistake). Each move is logged.
create table if not exists public.order_reverts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_step text not null,
  to_step text not null,
  reason text not null check (length(trim(reason)) between 3 and 300),
  by_name text not null,
  created_at timestamptz not null default now()
);
create index if not exists order_reverts_order_idx on public.order_reverts (order_id, created_at);

alter table public.order_reverts enable row level security;
create policy "staff read order reverts" on public.order_reverts for select using (public.my_role() is not null);
grant select on public.order_reverts to authenticated;
grant all on public.order_reverts to service_role;

-- One step back:
--   claimed            -> ready for pickup  (stock goes back on the shelf and is reserved again; a cash payment is undone)
--   ready for pickup   -> to prepare
--   GCash paid, pending -> GCash to verify
-- Cancelled orders and orders with nothing to undo are refused. Returns the order, or null if nothing changed.
create or replace function public.step_back_order(p_order uuid, p_reason text, p_by text) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  oi record;
  from_step text;
  to_step text;
begin
  select * into o from orders where id = p_order for update;
  if not found then return null; end if;

  if o.status = 'claimed' then
    from_step := 'Claimed'; to_step := 'Ready for pickup';
    update orders
      set status = 'ready', claimed_at = null, released_by = null,
          paid_at = case when payment_method = 'cash' then null else paid_at end
      where id = p_order returning * into o;
    for oi in select variant_id, qty, is_preorder from order_items where order_id = p_order and variant_id is not null loop
      if oi.is_preorder then
        update variants set preordered = preordered + oi.qty, stock = stock + oi.qty where id = oi.variant_id;
      else
        update variants set reserved = reserved + oi.qty, stock = stock + oi.qty where id = oi.variant_id;
      end if;
    end loop;
  elsif o.status = 'ready' then
    from_step := 'Ready for pickup'; to_step := 'To prepare';
    update orders set status = 'pending', ready_at = null, prepared_by = null where id = p_order returning * into o;
  elsif o.status = 'pending' and o.payment_method = 'gcash' and o.paid_at is not null then
    from_step := 'Payment confirmed'; to_step := 'GCash to verify';
    update orders set paid_at = null where id = p_order returning * into o;
  else
    return null;
  end if;

  insert into order_reverts (order_id, from_step, to_step, reason, by_name)
    values (p_order, from_step, to_step, trim(p_reason), left(trim(p_by), 80));
  return o;
end $$;

revoke execute on function public.step_back_order from public, anon, authenticated;
grant execute on function public.step_back_order to service_role;
