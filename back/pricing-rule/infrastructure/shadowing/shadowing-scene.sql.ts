import { PRICING_RULE_SELECT } from '../rows/pricing-rule-columns.ts';

/**
 * A rule and its possible rivals in one round trip. `$1` the rule id, `$2` the instant from which
 * they are compared. The rule itself is read by its primary key; the rivals are the active rules
 * whose validity has not ended and that reach the category of the rule: on that category
 * (`pricing_rule_active_category_idx`) or on one of its products
 * (`pricing_rule_active_product_idx`, probed with the ids of the category's products). The two
 * branches are joined with `union all` (the rule itself is excluded from the rivals), so each one
 * keeps its own index; plans in docs/sql-optimisation.md. Each row comes with the category it
 * reaches and the base price of the cheapest product it targets, null for a category without
 * products. A rule on a category reaches the rule's own category, so that price is read once.
 *
 * Products are read through `catalog_product`, the read model catalog publishes (ADR 0023).
 */
export const SHADOWING_SCENE_QUERY = `
  with subject as (
    select
      coalesce(r.category_id, p.category_id) as category_id,
      array(
        select c.id from catalog_product c
        where c.category_id = coalesce(r.category_id, p.category_id)
      ) as product_ids,
      (
        select min(c.base_price_cents) from catalog_product c
        where c.category_id = coalesce(r.category_id, p.category_id)
      ) as category_cheapest_cents
    from pricing_rule r
    left join catalog_product p on p.id = r.product_id
    where r.id = $1
  ),
  reached as (
    select r.*, subject.category_id as reached_category_id, subject.category_cheapest_cents
    from subject
    join pricing_rule r on r.id = $1
    union all
    select r.*, subject.category_id, subject.category_cheapest_cents
    from subject
    join pricing_rule r
      on r.status = 'active'
      and r.id <> $1
      and (r.valid_until is null or r.valid_until > $2)
      and (r.category_id = subject.category_id or r.product_id = any (subject.product_ids))
  )
  select
    ${PRICING_RULE_SELECT},
    r.reached_category_id,
    case
      when r.category_id is null then product.base_price_cents
      else r.category_cheapest_cents
    end as cheapest_price_cents
  from reached r
  left join catalog_product product on product.id = r.product_id
  order by r.id`;
