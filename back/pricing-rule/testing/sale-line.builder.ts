import type { Pool } from 'pg';

/** Records that a sale applied `ruleId`, which forbids deleting the rule from then on. */
export const insertSaleLineUsingRule = async (
  pool: Pool,
  { saleId, productId, ruleId }: { saleId: number; productId: number; ruleId: number },
): Promise<void> => {
  await pool.query(
    `insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents, discount_cents,
                            pricing_rule_id)
     values ($1, $2, 1, 250, 25, $3)`,
    [saleId, productId, ruleId],
  );
};
