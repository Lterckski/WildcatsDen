-- Explicit table privileges for Supabase roles (RLS policies enforce row-level access).
grant usage on schema public to anon, authenticated, service_role;

grant select on public.products, public.variants to anon;

grant select, insert, update, delete on
  public.profiles,
  public.products,
  public.variants,
  public.orders,
  public.order_items
to authenticated;

grant all on
  public.profiles,
  public.products,
  public.variants,
  public.orders,
  public.order_items
to service_role;

grant execute on function public.my_role() to anon, authenticated, service_role;
