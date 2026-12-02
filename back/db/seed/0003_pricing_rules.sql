-- 33 hand-written promotions; every validity instant is a Europe/Paris wall-clock time, written
-- for a seed run on 2026-12-01 and translated by pg_temp.seed_at (see 0001_clear.sql). Active
-- rules still running on that day end on 2027-03-01, three months later.
select set_config('oneprice.actor', 'seed', true);

create temp table rule_spec on commit drop as
select row_number() over () as position, *
from (values
  ('Carte fidélité : -30 % sur le café', 'Offre réservée aux porteurs de la carte Carrefour.',
    'percentage', 30.00, null, null, null, null, 'coffee-tea', 'loyalty',
    '2026-09-01', '2027-03-01', 100, false, 'active'),
  ('Café : -10 % pour tous', null,
    'percentage', 10.00, null, null, null, null, 'coffee-tea', null,
    '2026-09-15', '2026-10-15', 10, false, 'active'),
  ('Capsules Lavazza x36 : -20 %', 'Mise en avant fournisseur, tête de gondole.',
    'percentage', 20.00, null, null, null, 'Capsules de café Lavazza x36', null, null,
    '2026-10-01', '2026-11-01', 50, false, 'active'),
  ('2 pour 1 : yaourt nature Danone', 'Un pack acheté, le deuxième offert.',
    'buy_x_get_y', null, null, 1, 1, 'Yaourt nature Danone 4 x 125 g', null, null,
    '2026-09-01', '2027-03-01', 80, false, 'active'),
  ('2 pour 1 : yaourt aux fruits Yoplait', null,
    'buy_x_get_y', null, null, 1, 1, 'Yaourt aux fruits Yoplait 8 x 125 g', null, null,
    '2026-10-01', '2026-11-01', 80, false, 'active'),
  ('3 pour 2 : yaourt à la grecque Activia', null,
    'buy_x_get_y', null, null, 2, 1, 'Yaourt à la grecque Activia 4 x 125 g', null, null,
    '2026-09-01', '2027-03-01', 70, false, 'active'),
  ('Lessives et entretien : -1 € par article', null,
    'fixed_amount', null, 100, null, null, null, 'detergents', null,
    '2026-09-01', '2027-03-01', 20, false, 'active'),
  ('Pass : -2 € sur les pastilles lave-vaisselle x60', 'Avantage Carrefour Pass.',
    'fixed_amount', null, 200, null, null, 'Pastilles lave-vaisselle Carrefour Expert x60', null, 'pass',
    '2026-09-01', '2027-03-01', 60, false, 'active'),
  ('Pass : -15 % sur les capsules de lessive Ariel x40', null,
    'percentage', 15.00, null, null, null, 'Lessive capsules Ariel x40', null, 'pass',
    '2026-10-01', '2027-03-01', 120, true, 'active'),
  ('Week-end boissons : -10 %', 'Samedi et dimanche toute la journée.',
    'percentage', 10.00, null, null, null, null, 'drinks', null,
    '2026-09-01', '2027-03-01', 30, false, 'active'),
  ('Happy hour anti-gaspi boulangerie : -30 %', 'Du lundi au samedi de 17 h à 19 h.',
    'percentage', 30.00, null, null, null, null, 'bakery', null,
    '2026-09-01', '2027-03-01', 90, false, 'active'),
  ('Happy hour fruits et légumes : -20 %', 'Du lundi au samedi de 17 h à 19 h.',
    'percentage', 20.00, null, null, null, null, 'fruits-vegetables', null,
    '2026-09-01', '2027-03-01', 40, false, 'active'),
  ('Matinales boulangerie : -15 %', 'Tous les jours de 8 h 30 à 10 h 30.',
    'percentage', 15.00, null, null, null, null, 'bakery', null,
    '2026-09-01', '2027-03-01', 95, false, 'active'),
  ('Apéro du vendredi : chips Lay''s, 2 achetés + 1 offert', 'Le vendredi de 18 h à 21 h.',
    'buy_x_get_y', null, null, 2, 1, 'Chips nature Lay''s 150 g', null, null,
    '2026-09-01', '2027-03-01', 60, false, 'active'),
  ('Halloween : -25 % biscuits et apéritif', null,
    'percentage', 25.00, null, null, null, null, 'biscuits-snacks', null,
    '2026-10-24', '2026-11-02', 50, false, 'active'),
  ('Rentrée : -15 % pâtes, riz et légumes secs', null,
    'percentage', 15.00, null, null, null, null, 'pasta-rice', null,
    '2026-09-01', '2026-09-22', 20, false, 'active'),
  ('Spaghetti Panzani 500 g : -0,50 €', null,
    'fixed_amount', null, 50, null, null, 'Spaghetti Panzani 500 g', null, null,
    '2026-09-01', '2027-03-01', 25, true, 'active'),
  ('Carte fidélité : -20 % sur le Comté Entremont', null,
    'percentage', 20.00, null, null, null, 'Comté AOP Entremont 400 g', null, 'loyalty',
    '2026-10-01', '2027-03-01', 70, false, 'active'),
  ('Pass : -10 % sur les surgelés', null,
    'percentage', 10.00, null, null, null, null, 'frozen', 'pass',
    '2026-09-01', '2027-03-01', 15, true, 'active'),
  ('Fin de l''été : glace vanille Carte d''Or, 1 achetée + 1 offerte', null,
    'buy_x_get_y', null, null, 1, 1, 'Glace vanille Carte d''Or 750 g', null, null,
    '2026-09-01', '2026-10-01', 40, false, 'active'),
  ('Gel douche Dove 250 ml : -1,50 €', null,
    'fixed_amount', null, 150, null, null, 'Gel douche Dove 250 ml', null, null,
    '2026-10-15', '2026-11-15', 30, false, 'active'),
  ('Carte fidélité : -25 % sur les couches Pampers x60', null,
    'percentage', 25.00, null, null, null, 'Couches taille 3 Pampers x60', null, 'loyalty',
    '2026-09-01', '2027-03-01', 60, false, 'active'),
  ('Mois du bébé : -10 % sur le rayon bébé', null,
    'percentage', 10.00, null, null, null, null, 'baby', null,
    '2026-10-01', '2026-11-01', 10, true, 'active'),
  ('Evian 6 x 1,5 L : -1,20 €', 'Prix permanent, sans date de fin.',
    'fixed_amount', null, 120, null, null, 'Eau minérale Evian 6 x 1,5 L', null, null,
    '2026-09-01', null, 35, false, 'active'),
  ('Pâtes : -5 % pour tous', 'Se cumule avec les autres offres cumulables sur les pâtes.',
    'percentage', 5.00, null, null, null, null, 'pasta-rice', null,
    '2026-09-01', '2027-03-01', 15, true, 'active'),
  ('Surgelés : -5 % pour tous', 'Se cumule avec l''avantage Carrefour Pass.',
    'percentage', 5.00, null, null, null, null, 'frozen', null,
    '2026-10-01', '2027-03-01', 15, true, 'active'),
  ('Galette des rois : -20 % en boulangerie', 'Programmée pour janvier.',
    'percentage', 20.00, null, null, null, null, 'bakery', null,
    '2027-01-04', '2027-01-18', 50, false, 'active'),
  ('Black Friday : -30 % sur l''entretien', 'En attente de validation par la direction.',
    'percentage', 30.00, null, null, null, null, 'detergents', null,
    '2026-11-27', '2026-12-01', 200, false, 'draft'),
  ('Noël : -20 % sur les fromages', null,
    'percentage', 20.00, null, null, null, null, 'cheese', null,
    '2026-12-01', '2026-12-26', 50, false, 'draft'),
  ('Pass : -50 % sur les boissons (brouillon)', 'Simulation, ne pas activer.',
    'percentage', 50.00, null, null, null, null, 'drinks', 'pass',
    '2026-09-01', '2026-12-01', 500, false, 'draft'),
  ('Été : -20 % sur les glaces', null,
    'percentage', 20.00, null, null, null, null, 'frozen', null,
    '2026-06-01', '2026-09-01', 40, false, 'archived'),
  ('Rentrée scolaire : biscuits LU, 1 acheté + 1 offert', 'Lancée en retard, arrêtée plus tôt que prévu.',
    'buy_x_get_y', null, null, 1, 1, 'Biscuits au chocolat LU 200 g', null, null,
    '2026-08-15', '2026-09-15', 80, false, 'archived'),
  ('Ancienne offre : -5 % hygiène', null,
    'percentage', 5.00, null, null, null, null, 'hygiene', null,
    '2026-09-01', '2026-12-01', 5, false, 'archived')
) as spec (
  name, description, kind, percentage_off, amount_off_cents, buy_quantity, get_quantity,
  product_label, category_code, segment_code, valid_from, valid_until, priority, stackable, status
);

-- When the rules were really in force (migration 0010): every active rule went active the day
-- they were all created; of the archived ones, the LU offer ran from 1 to 8 September only, inside
-- its validity, and the two others were archived from draft without ever running.
create temp table rule_activity on commit drop as
select
  spec.name,
  case
    when spec.status = 'active' then pg_temp.seed_at('2026-08-20 10:00')
    else pg_temp.seed_at(archived.activated_at::timestamp)
  end as activated_at,
  pg_temp.seed_at(archived.archived_at::timestamp) as archived_at
from rule_spec as spec
left join (values
  ('Été : -20 % sur les glaces', null, '2026-08-20 10:00'),
  ('Rentrée scolaire : biscuits LU, 1 acheté + 1 offert',
    '2026-09-01 08:00', '2026-09-08 20:00'),
  ('Ancienne offre : -5 % hygiène', null, '2026-08-20 10:00')
) as archived (name, activated_at, archived_at) on archived.name = spec.name;

insert into pricing_rule (
  name, description, kind, percentage_off, amount_off_cents, buy_quantity, get_quantity,
  product_id, category_id, segment_code, valid_from, valid_until, priority, stackable, status,
  activated_at, archived_at, created_at, updated_at
)
select
  spec.name,
  spec.description,
  spec.kind::pricing_rule_kind,
  spec.percentage_off,
  spec.amount_off_cents,
  spec.buy_quantity,
  spec.get_quantity,
  product.id,
  category.id,
  spec.segment_code,
  pg_temp.seed_at(spec.valid_from::timestamp),
  pg_temp.seed_at(spec.valid_until::timestamp),
  spec.priority,
  spec.stackable,
  spec.status::pricing_rule_status,
  activity.activated_at,
  activity.archived_at,
  pg_temp.seed_at('2026-08-20 09:00'),
  coalesce(activity.archived_at, activity.activated_at, pg_temp.seed_at('2026-08-20 09:00'))
from rule_spec as spec
join rule_activity as activity on activity.name = spec.name
left join product on product.label = spec.product_label
left join category on category.code = spec.category_code
order by spec.position;

insert into pricing_rule_time_window (pricing_rule_id, iso_weekday, starts_at, ends_at)
select rule.id, weekday, window_spec.starts_at::time, window_spec.ends_at::time
from (values
  ('Week-end boissons : -10 %', 6, 7, '00:00', '24:00'),
  ('Happy hour anti-gaspi boulangerie : -30 %', 1, 6, '17:00', '19:00'),
  ('Happy hour fruits et légumes : -20 %', 1, 6, '17:00', '19:00'),
  ('Matinales boulangerie : -15 %', 1, 7, '08:30', '10:30'),
  ('Apéro du vendredi : chips Lay''s, 2 achetés + 1 offert', 5, 5, '18:00', '21:00')
) as window_spec (rule_name, first_weekday, last_weekday, starts_at, ends_at)
join pricing_rule as rule on rule.name = window_spec.rule_name
cross join lateral generate_series(window_spec.first_weekday, window_spec.last_weekday) as weekday
order by rule.id, weekday;
