-- Published read models (ADR 0023). The quote slice used to read the pricing_rule, product and
-- customer_segment tables directly, so any change to the private columns of another slice could
-- break the price engine silently. Each owning slice now publishes a view: the contract another
-- slice may read, while the tables stay private to their owner.
--
-- Plain views over one table: PostgreSQL inlines them into the calling query, so the candidate
-- query keeps its single round trip, its indexes and its plan.

-- Owned by pricing-rule: the rules a price may come from, with the percentage already in basis
-- points so that no float reaches the money maths. The columns read by the pricing-rule
-- predicate offerInForceAt (status, validity, id) are kept, so the predicate applies to this view
-- and to pricing_rule_offer_window below, and never to the tables.
create view pricing_rule_offer as
select
  r.id,
  r.name,
  r.kind,
  (r.percentage_off * 100)::integer as basis_points,
  r.amount_off_cents,
  r.buy_quantity,
  r.get_quantity,
  r.product_id,
  r.category_id,
  r.segment_code,
  r.valid_from,
  r.valid_until,
  r.priority,
  r.stackable,
  r.status
from pricing_rule r
where r.status = 'active';

comment on view pricing_rule_offer is
  'Published by pricing-rule (ADR 0023): the active rules as the price engine reads them.';

-- Owned by pricing-rule: the weekly time windows of the rules, for the same predicate. A rule
-- without any window applies at any time of its validity period.
create view pricing_rule_offer_window as
select w.pricing_rule_id, w.iso_weekday, w.starts_at, w.ends_at
from pricing_rule_time_window w;

comment on view pricing_rule_offer_window is
  'Published by pricing-rule (ADR 0023): the time windows of the rules the price engine reads.';

-- Owned by catalog: the products as they are sold, and the customer segments.
create view catalog_product as
select p.id, p.label, p.base_price_cents, p.category_id
from product p;

comment on view catalog_product is
  'Published by catalog (ADR 0023): the products another slice may read.';

create view catalog_customer_segment as
select s.code
from customer_segment s;

comment on view catalog_customer_segment is
  'Published by catalog (ADR 0023): the customer segments another slice may read.';
