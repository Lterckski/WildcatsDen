-- Who prepared and who released (handed over) each order, picked from staff names in /admin.
alter table public.orders
  add column if not exists prepared_by text,
  add column if not exists released_by text;

-- Helpers who don't have a staff login but still prepare or release orders.
create table if not exists public.handlers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

alter table public.handlers enable row level security;
create policy "staff read handlers" on public.handlers for select using (public.my_role() is not null);
create policy "admins manage handlers" on public.handlers for all
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

grant select, insert, update, delete on public.handlers to authenticated;
grant all on public.handlers to service_role;
