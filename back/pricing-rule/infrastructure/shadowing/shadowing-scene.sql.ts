import { PRICING_RULE_SELECT } from '../rows/pricing-rule-columns.ts';

/**
 * A rule and its possible rivals in one round trip. `$1` the rule id, `$2` the instant from which
 * they are compared. The rivals are the active rules whose validity has not ended and that reach
 * the category of the rule: on that category (`pricing_rule_active_category_idx`) or on one of
 * its products (`pricing_rule_active_product_idx`). Each row comes with the category it reaches
 * and the base price of the cheapest product it targets, null for a category without products.
 *
 * Products are read through `catalog_product`, the read model catalog publishes (ADR 0023).
 */
export const SHADOWING_SCENE_QUERY = `
  with subject as (
    select r.id, coalesce(r.category_id, p.category_id) as category_id
    from pricing_rule r
    left join catalog_product p on p.id = r.product_id
    where r.id = $1
  )
  select
    ${PRICING_RULE_SELECT},
    subject.category_id as reached_category_id,
    coalesce(
      product.base_price_cents,
      (select min(c.base_price_cents) from catalog_product c where c.category_id = r.category_id)
    ) as cheapest_price_cents
  from subject
  join pricing_rule r
    on r.id = subject.id
    or (
      r.status = 'active'
      and (r.valid_until is null or r.valid_until > $2)
      and (
        r.category_id = subject.category_id
        or r.product_id in (select c.id from catalog_product c where c.category_id = subject.category_id)
      )
    )
  left join catalog_product product on product.id = r.product_id
  order by r.id`;
