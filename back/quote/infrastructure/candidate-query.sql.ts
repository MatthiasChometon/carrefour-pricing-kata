import { ruleInForceAt } from '../../shared/infrastructure/database/rule-in-force-at.ts';

/**
 * The whole basket in one round-trip. `$1` the product ids (bigint[]), `$2` the segment code,
 * `$3` the instant. The outer row always exists, so the segment check comes back even when no
 * product does; products keep the order of the request, their candidates come by id.
 * The percentage leaves the database in basis points, so no float ever reaches the money maths.
 */
export const CANDIDATE_QUERY = `
  select s.segment_known, c.*
  from (select exists (select 1 from customer_segment where code = $2) as segment_known) s
  left join lateral (
    select
      p.id as product_id,
      p.label,
      p.base_price_cents,
      r.id as rule_id,
      r.name as rule_name,
      r.kind,
      (r.percentage_off * 100)::integer as basis_points,
      r.amount_off_cents,
      r.buy_quantity,
      r.get_quantity,
      r.priority,
      r.stackable,
      requested.position
    from unnest($1::bigint[]) with ordinality as requested (id, position)
    join product p on p.id = requested.id
    left join pricing_rule r
      on (r.product_id = p.id or r.category_id = p.category_id)
      and (r.segment_code is null or r.segment_code = $2)
      and ${ruleInForceAt('r', '$3')}
  ) c on true
  order by c.position, c.rule_id`;
