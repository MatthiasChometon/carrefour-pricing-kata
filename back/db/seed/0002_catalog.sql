-- 12 French grocery categories x 5 product types x 6 brands x 6 pack sizes = 2,160 products.
-- Prices grow with the pack size, with a random spread, and end in 9 like shelf prices.
select setseed(0.2026);
set local max_parallel_workers_per_gather = 0;

create or replace function pg_temp.with_ean13_check_digit(body text) returns text
language sql immutable strict
as $$
  select body || (10 - (
    select sum(substr(body, pos, 1)::int * case when pos % 2 = 0 then 3 else 1 end)
    from generate_series(1, 12) as pos
  ) % 10) % 10
$$;

create temp table catalog_spec on commit drop as
select *
from (values
  (1, 'coffee-tea', 'Café et thé',
    array['Café moulu', 'Café en grains', 'Capsules de café', 'Café soluble', 'Dosettes de café'],
    array['Carte Noire', 'Lavazza', 'L''Or', 'Malongo', 'Grand''Mère', 'Carrefour Bio'],
    array['250 g', '500 g', '1 kg', 'x10', 'x20', 'x36'], 199, 1590),
  (2, 'dairy', 'Produits laitiers',
    array['Yaourt nature', 'Yaourt aux fruits', 'Yaourt à la grecque', 'Fromage blanc', 'Crème dessert vanille'],
    array['Danone', 'Yoplait', 'Activia', 'Les 2 Vaches', 'Lactel', 'Carrefour'],
    array['4 x 125 g', '8 x 125 g', '12 x 125 g', '16 x 125 g', '500 g', '1 kg'], 89, 590),
  (3, 'cheese', 'Fromages',
    array['Camembert', 'Comté AOP', 'Emmental râpé', 'Roquefort AOP', 'Chèvre frais'],
    array['Président', 'Entremont', 'Société', 'Soignon', 'Reflets de France', 'Carrefour Original'],
    array['125 g', '200 g', '250 g', '400 g', '500 g', '1 kg'], 159, 2490),
  (4, 'fruits-vegetables', 'Fruits et légumes',
    array['Pommes Golden', 'Bananes', 'Tomates grappe', 'Carottes', 'Pommes de terre'],
    array['Filière Qualité Carrefour', 'Carrefour Bio', 'Bio Village', 'Reflets de France', 'Origine France', 'Producteurs locaux'],
    array['500 g', '1 kg', '1,5 kg', '2 kg', '2,5 kg', '5 kg'], 99, 790),
  (5, 'bakery', 'Boulangerie et viennoiserie',
    array['Baguette tradition', 'Pain de mie', 'Croissants', 'Pains au chocolat', 'Brioche tranchée'],
    array['Harrys', 'Pasquier', 'La Boulangère', 'Jacquet', 'Fournil Carrefour', 'Carrefour'],
    array['x1', 'x2', 'x4', 'x6', 'x10', '500 g'], 59, 590),
  (6, 'drinks', 'Boissons',
    array['Eau minérale', 'Eau gazeuse', 'Jus d''orange', 'Soda cola', 'Thé glacé pêche'],
    array['Evian', 'Badoit', 'Tropicana', 'Coca-Cola', 'Lipton', 'Carrefour'],
    array['50 cl', '1 L', '1,5 L', '4 x 1 L', '6 x 50 cl', '6 x 1,5 L'], 59, 890),
  (7, 'biscuits-snacks', 'Biscuits et apéritif',
    array['Biscuits au chocolat', 'Madeleines', 'Chips nature', 'Cacahuètes grillées', 'Crackers'],
    array['LU', 'St Michel', 'Lay''s', 'Bénénuts', 'Belin', 'Carrefour'],
    array['125 g', '150 g', '200 g', '300 g', '500 g', 'x12'], 89, 590),
  (8, 'frozen', 'Surgelés',
    array['Pizza 4 fromages', 'Haricots verts extra-fins', 'Frites', 'Glace vanille', 'Poisson pané'],
    array['Picard', 'Buitoni', 'McCain', 'Carte d''Or', 'Findus', 'Carrefour'],
    array['400 g', '600 g', '750 g', '1 kg', '2,5 kg', 'x12'], 149, 1190),
  (9, 'pasta-rice', 'Pâtes, riz et légumes secs',
    array['Spaghetti', 'Penne rigate', 'Riz basmati', 'Riz long grain', 'Lentilles vertes'],
    array['Panzani', 'Barilla', 'Lustucru', 'Taureau Ailé', 'Ben''s Original', 'Carrefour Bio'],
    array['500 g', '1 kg', '2 kg', '3 kg', '5 kg', '4 x 125 g'], 69, 1190),
  (10, 'detergents', 'Entretien de la maison',
    array['Lessive liquide', 'Lessive capsules', 'Liquide vaisselle', 'Pastilles lave-vaisselle', 'Nettoyant multi-surfaces'],
    array['Ariel', 'Skip', 'Le Chat', 'Persil', 'Mir', 'Carrefour Expert'],
    array['1 L', '1,5 L', '2 L', 'x20', 'x40', 'x60'], 149, 2490),
  (11, 'hygiene', 'Hygiène et beauté',
    array['Gel douche', 'Shampooing', 'Dentifrice', 'Déodorant', 'Savon liquide'],
    array['Dove', 'Le Petit Marseillais', 'Elseve', 'Signal', 'Nivea', 'Carrefour Soft'],
    array['75 ml', '250 ml', '400 ml', '500 ml', 'lot de 2', 'lot de 3'], 119, 1190),
  (12, 'baby', 'Bébé',
    array['Petits pots légumes', 'Lait de croissance', 'Compotes en gourde', 'Couches taille 3', 'Lingettes'],
    array['Blédina', 'Gallia', 'Guigoz', 'Pampers', 'Nestlé', 'Carrefour Baby'],
    array['x2', 'x4', 'x12', 'x24', 'x60', '800 g'], 149, 2990)
) as spec (position, code, label, product_types, brands, pack_sizes, min_cents, max_cents);

insert into category (code, label)
select code, label from catalog_spec order by position;

-- random() is drawn over a fenced, ordered subquery (offset 0) so the values never depend on the plan.
insert into product (ean, label, category_id, base_price_cents, created_at)
select
  pg_temp.with_ean13_check_digit(ean_body),
  label,
  category_id,
  floor((min_cents + (max_cents - min_cents) * ((pack_rank - 1) * 0.14 + random() * 0.3)) / 10)::int
    * 10 + 9,
  timestamptz '2026-08-01 06:00 Europe/Paris'
from (
  select
    '3' || lpad(spec.position::text, 3, '0') || lpad(brand.position::text, 3, '0')
      || lpad(((product_type.position - 1) * 6 + pack_size.position)::text, 5, '0') as ean_body,
    product_type.name || ' ' || brand.name || ' ' || pack_size.name as label,
    category.id as category_id,
    spec.min_cents,
    spec.max_cents,
    pack_size.position as pack_rank
  from catalog_spec as spec
  join category on category.code = spec.code
  cross join lateral unnest(spec.product_types) with ordinality as product_type (name, position)
  cross join lateral unnest(spec.brands) with ordinality as brand (name, position)
  cross join lateral unnest(spec.pack_sizes) with ordinality as pack_size (name, position)
  order by spec.position, product_type.position, brand.position, pack_size.position
  offset 0
) as catalog_entry;
