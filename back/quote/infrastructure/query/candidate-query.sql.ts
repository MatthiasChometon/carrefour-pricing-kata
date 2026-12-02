import { offerInForceAt } from '../../../pricing-rule/public.ts';

/**
 * The whole basket in one round trip. `$1` the product ids (bigint[]), `$2` the segment code,
 * `$3` the instant. The outer row always exists, so the segment check comes back even when no
 * product does; products keep the order of the request, their candidates come by id.
 *
 * It reads only the read models other slices publish (ADR 0023, migration 0013): the products and
 * segments of catalog, the offers of pricing-rule and their time windows, whose percentage already comes in basis
 * points.
 * The views are inlined by PostgreSQL, so the plan is the one of the tables.
 */
export const CANDIDATE_QUERY = `
  select s.segment_known, c.*
  from (
    select exists (select 1 from catalog_customer_segment where code = $2) as segment_known
  ) s
  left join lateral (
    select
      p.id as product_id,
      p.label,
      p.base_price_cents,
      o.id as rule_id,
      o.name as rule_name,
      o.kind,
      o.basis_points,
      o.amount_off_cents,
      o.buy_quantity,
      o.get_quantity,
      o.priority,
      o.stackable,
      requested.position
    from unnest($1::bigint[]) with ordinality as requested (id, position)
    join catalog_product p on p.id = requested.id
    left join pricing_rule_offer o
      on (o.product_id = p.id or o.category_id = p.category_id)
      and (o.segment_code is null or o.segment_code = $2)
      and ${offerInForceAt('o', '$3')}
  ) c on true
  order by c.position, c.rule_id`;
