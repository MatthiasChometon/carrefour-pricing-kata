import type { Pool } from 'pg';

type IdRow = { id: string };

export type AppliedRuleInput = { ruleId: number; discountCents: number };

export type SaleLineInput = {
  productId: number;
  quantity?: number;
  unitPriceCents: number;
  /** In application order; the line discount is their sum. */
  applied?: AppliedRuleInput[];
};

/** A receipt at `soldAt` (an ISO instant) with its lines and the rules applied to each. */
export const insertSaleWithLines = async (
  pool: Pool,
  soldAt: string,
  lines: SaleLineInput[],
  segmentCode = 'standard',
): Promise<number> => {
  const { rows } = await pool.query<IdRow>(
    `insert into sale (sold_at, segment_code, store_code)
     values ($1, $2, 'LYON-01') returning id`,
    [soldAt, segmentCode],
  );
  const saleId = Number(rows[0]?.id);
  for (const line of lines) {
    await insertLine(pool, saleId, line);
  }
  return saleId;
};

const insertLine = async (
  pool: Pool,
  saleId: number,
  { productId, quantity = 1, unitPriceCents, applied = [] }: SaleLineInput,
): Promise<void> => {
  const discountCents = applied.reduce((total, rule) => total + rule.discountCents, 0);
  // One statement, so the line and its applied rules commit together (deferred sum check).
  await pool.query(
    `with line as (
       insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents, discount_cents)
       values ($1, $2, $3, $4, $5) returning id
     )
     insert into sale_line_applied_rule (sale_line_id, pricing_rule_id, rank, discount_cents)
     select line.id, applied.rule_id, applied.rank, applied.discount_cents
     from line
     cross join unnest($6::bigint[], $7::integer[]) with ordinality
       as applied (rule_id, discount_cents, rank)`,
    [
      saleId,
      productId,
      quantity,
      unitPriceCents,
      discountCents,
      applied.map((rule) => rule.ruleId),
      applied.map((rule) => rule.discountCents),
    ],
  );
};
