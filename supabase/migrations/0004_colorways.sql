-- Brings in design groups, colour names, split-tone swatches, and all 9 colourways from origin/main (redesign)
-- without losing existing orders or stock counts.

alter table public.products
  add column if not exists design text not null default '',
  add column if not exists color text not null default '',
  add column if not exists swatch text[] not null default '{}';

-- Update existing 6 products in place
update public.products set
  name = 'All Hail Wildcats Tee', design = 'all-hail', color = 'Black', swatch = array['#141414', '#F2B705'],
  description = 'Black cotton tee with the gold-and-red "All Hail Wildcats" print and the CIT-U seal.',
  images = array['/products/all-hail-black-flat.webp', '/products/all-hail-black-2.webp', '/products/all-hail-black-1.webp']
where slug = 'all-hail-wildcats-tee-black';

update public.products set
  name = 'CIT University Tee', design = 'cit-university', color = 'Maroon & Gold', swatch = array['#4A1219', '#F2B705'],
  description = 'Maroon cotton tee with the gold "Cebu Institute of Technology University, est. 1946" print and seal.',
  images = array['/products/university-maroon-gold-flat.webp', '/products/university-maroon-2.webp']
where slug = 'cit-university-tee-maroon';

update public.products set
  name = 'CIT University Tee', design = 'cit-university', color = 'White', swatch = array['#F2F2F2', '#B3202C'],
  description = 'White cotton tee with the maroon "Cebu Institute of Technology University, est. 1946" print and seal.',
  images = array['/products/university-white-flat.webp', '/products/university-white-1.webp', '/products/university-white-2.webp']
where slug = 'cit-university-tee-white';

update public.products set
  name = 'Wildcats 1946 Tee', design = 'wildcats-1946', color = 'White', swatch = array['#F2F2F2', '#B3202C'],
  description = 'White cotton tee with the varsity "Wildcats 1946" print and seal.',
  images = array['/products/wildcats-1946-white-flat.webp', '/products/wildcats-1946-white-2.webp', '/products/wildcats-1946-white-1.webp']
where slug = 'wildcats-1946-tee-white';

update public.products set
  name = 'Wildcats Corduroy Tote', design = 'corduroy-tote', color = 'Maroon', swatch = array['#7B2232', '#FFFFFF'],
  description = 'Maroon corduroy tote with front pockets and embroidered Wildcats script.',
  images = array['/products/corduroy-tote-maroon-flat.webp', '/products/corduroy-tote-1.webp', '/products/corduroy-tote-2.webp']
where slug = 'wildcats-corduroy-tote-maroon';

update public.products set
  slug = 'wildcats-corduroy-tote-cream',
  name = 'Wildcats Corduroy Tote', design = 'corduroy-tote', color = 'Cream', swatch = array['#EFE6D2', '#7B2232'],
  description = 'Cream corduroy tote with front pockets and embroidered Wildcats script in maroon.',
  images = array['/products/corduroy-tote-cream.webp', '/products/all-hail-black-3.webp']
where slug in ('wildcats-canvas-tote-cream', 'wildcats-corduroy-tote-cream');

-- Insert the 3 additional tee colourways and their XS–2XL variants
with inserted as (
  insert into public.products (slug, name, design, color, swatch, category, description, images) values
  ('cit-university-tee-maroon-white', 'CIT University Tee', 'cit-university', 'Maroon & White', array['#4A1219', '#FFFFFF'], 'Tees',
   'Maroon cotton tee with the white "Cebu Institute of Technology University, est. 1946" print and seal.',
   array['/products/university-maroon-white-flat.webp', '/products/university-maroon-1.webp']),
  ('wildcats-1946-tee-maroon-gold', 'Wildcats 1946 Tee', 'wildcats-1946', 'Maroon & Gold', array['#4A1219', '#F2B705'], 'Tees',
   'Maroon cotton tee with the gold varsity "Wildcats 1946" print and seal.',
   array['/products/wildcats-1946-maroon-gold-flat.webp']),
  ('wildcats-1946-tee-maroon-white', 'Wildcats 1946 Tee', 'wildcats-1946', 'Maroon & White', array['#4A1219', '#FFFFFF'], 'Tees',
   'Maroon cotton tee with the white varsity "Wildcats 1946" print and seal.',
   array['/products/wildcats-1946-maroon-white-flat.webp'])
  on conflict (slug) do nothing
  returning id
)
insert into public.variants (product_id, size, price, stock, sort)
select i.id, s.size, s.price, 10, s.sort
from inserted i
cross join (values ('XS', 1, 320), ('S', 2, 320), ('M', 3, 320), ('L', 4, 320), ('XL', 5, 340), ('2XL', 6, 340)) s(size, sort, price)
on conflict (product_id, size) do nothing;

-- Keep place_order including the colour name on order_items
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
