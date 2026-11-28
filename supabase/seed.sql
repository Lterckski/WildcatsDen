-- Starter catalog: the flat design mockup comes first, then photos from the shoot, then the print artwork.
-- Maroon Wildcats 1946 photos and some print art are recoloured from the white/gold originals.
-- Prices are real (Nov 2026); stock of 10 per size is a placeholder.
with p as (
  insert into public.products (slug, name, design, color, swatch, category, description, images) values
  ('all-hail-wildcats-tee-black', 'All Hail Wildcats Tee', 'all-hail', 'Black', array['#141414', '#F2B705'], 'Tees',
   'Black cotton tee with the gold-and-red "All Hail Wildcats" print and the CIT-U seal.',
   array['/products/all-hail-black-flat.webp', '/products/all-hail-black-2.webp', '/products/all-hail-black-1.webp', '/products/all-hail-print.webp']),
  ('cit-university-tee-maroon', 'CIT University Tee', 'cit-university', 'Maroon & Gold', array['#4A1219', '#F2B705'], 'Tees',
   'Maroon cotton tee with the gold "Cebu Institute of Technology University, est. 1946" print and seal.',
   array['/products/university-maroon-gold-flat.webp', '/products/university-maroon-2.webp', '/products/university-print-maroon-gold.webp']),
  ('cit-university-tee-maroon-white', 'CIT University Tee', 'cit-university', 'Maroon & White', array['#4A1219', '#FFFFFF'], 'Tees',
   'Maroon cotton tee with the white "Cebu Institute of Technology University, est. 1946" print and seal.',
   array['/products/university-maroon-white-flat.webp', '/products/university-maroon-1.webp', '/products/university-maroon-white-2.webp', '/products/university-print-maroon-white.webp']),
  ('cit-university-tee-white', 'CIT University Tee', 'cit-university', 'White', array['#F2F2F2', '#B3202C'], 'Tees',
   'White cotton tee with the maroon "Cebu Institute of Technology University, est. 1946" print and seal.',
   array['/products/university-white-flat.webp', '/products/university-white-1.webp', '/products/university-white-2.webp', '/products/university-print.webp']),
  ('wildcats-1946-tee-white', 'Wildcats 1946 Tee', 'wildcats-1946', 'White', array['#F2F2F2', '#B3202C'], 'Tees',
   'White cotton tee with the varsity "Wildcats 1946" print and seal.',
   array['/products/wildcats-1946-white-flat.webp', '/products/wildcats-1946-white-2.webp', '/products/wildcats-1946-white-1.webp', '/products/wildcats-1946-print.webp']),
  ('wildcats-1946-tee-maroon-gold', 'Wildcats 1946 Tee', 'wildcats-1946', 'Maroon & Gold', array['#4A1219', '#F2B705'], 'Tees',
   'Maroon cotton tee with the gold varsity "Wildcats 1946" print and seal.',
   array['/products/wildcats-1946-maroon-gold-flat.webp', '/products/wildcats-1946-maroon-gold-1.webp', '/products/wildcats-1946-print-maroon-gold.webp']),
  ('wildcats-1946-tee-maroon-white', 'Wildcats 1946 Tee', 'wildcats-1946', 'Maroon & White', array['#4A1219', '#FFFFFF'], 'Tees',
   'Maroon cotton tee with the white varsity "Wildcats 1946" print and seal.',
   array['/products/wildcats-1946-maroon-white-flat.webp', '/products/wildcats-1946-maroon-white-1.webp', '/products/wildcats-1946-print-maroon-white.webp']),
  ('wildcats-corduroy-tote-maroon', 'Wildcats Corduroy Tote', 'corduroy-tote', 'Maroon', array['#7B2232', '#FFFFFF'], 'Bags',
   'Maroon corduroy tote with front pockets and embroidered Wildcats script.',
   array['/products/corduroy-tote-maroon-flat.webp', '/products/corduroy-tote-1.webp', '/products/corduroy-tote-2.webp']),
  ('wildcats-corduroy-tote-cream', 'Wildcats Corduroy Tote', 'corduroy-tote', 'Cream', array['#EFE6D2', '#7B2232'], 'Bags',
   'Cream corduroy tote with front pockets and embroidered Wildcats script in maroon.',
   array['/products/corduroy-tote-cream-flat.webp', '/products/all-hail-black-3.webp'])
  returning id, category
)
insert into public.variants (product_id, size, price, stock, sort)
select p.id, s.size, s.price, 10, s.sort from p
cross join lateral (
  select * from (values ('XS', 1, 320), ('S', 2, 320), ('M', 3, 320), ('L', 4, 320), ('XL', 5, 340), ('2XL', 6, 340)) v(size, sort, price) where p.category = 'Tees'
  union all
  select 'One size', 1, 320 where p.category = 'Bags'
) s;
