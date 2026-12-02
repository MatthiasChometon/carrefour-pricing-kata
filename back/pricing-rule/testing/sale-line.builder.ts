import type { Pool, PoolClient } from 'pg';

/**
 * Records that a sale applied `ruleId` to one line, which forbids deleting the rule from then
 * on. Takes a client to insert inside a transaction left open on purpose.
 */
export const insertSaleLineUsingRule = async (
  pool: Pool | PoolClient,
  { saleId, productId, ruleId }: { saleId: number; productId: number; ruleId: number },
): Promise<void> => {
  // One statement, so the line and its applied rule commit together (deferred sum check).
  await pool.query(
    `with line as (
       insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents, discount_cents)
       values ($1, $2, 1, 250, 25) returning id
     )
     insert into sale_line_applied_rule (sale_line_id, pricing_rule_id, rank, discount_cents)
     select id, $3, 1, 25 from line`,
    [saleId, productId, ruleId],
  );
};
