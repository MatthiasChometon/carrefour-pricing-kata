import type { Pool } from 'pg';

export type PricingRuleRow = {
  name: string;
  description: string | null;
  kind: 'percentage' | 'fixed_amount' | 'buy_x_get_y';
  percentage_off: number | null;
  amount_off_cents: number | null;
  buy_quantity: number | null;
  get_quantity: number | null;
  product_id: number | null;
  category_id: number | null;
  segment_code: string | null;
  valid_from: string;
  valid_until: string | null;
  priority: number;
  stackable: boolean;
  status: 'draft' | 'active' | 'archived';
  /** By default: valid_from once the rule left draft (in force over its whole validity). */
  activated_at?: string | null;
  /** By default: valid_until (or valid_from) for an archived rule, its end of validity. */
  archived_at?: string | null;
};

export const buildPricingRule = (
  productId: number,
  overrides: Partial<PricingRuleRow> = {},
): PricingRuleRow => ({
  name: 'Ten percent off',
  description: null,
  kind: 'percentage',
  percentage_off: 10,
  amount_off_cents: null,
  buy_quantity: null,
  get_quantity: null,
  product_id: productId,
  category_id: null,
  segment_code: null,
  valid_from: '2026-09-01T00:00:00Z',
  valid_until: '2026-12-01T00:00:00Z',
  priority: 0,
  stackable: false,
  status: 'draft',
  ...overrides,
});

export const insertPricingRule = async (pool: Pool, row: PricingRuleRow): Promise<number> => {
  const rule = withActivity(row);
  const columns = Object.keys(rule);
  const placeholders = columns.map((_, index) => `$${index + 1}`);
  const { rows } = await pool.query<{ id: string }>(
    `insert into pricing_rule (${columns.join(', ')})
     values (${placeholders.join(', ')}) returning id`,
    Object.values(rule),
  );
  return Number(rows[0]?.id);
};

/**
 * Adds the instants the rule was in force (migration 0010) its status requires, unless given. A
 * null one is left out, so that the builder also inserts into a schema migrated before 0010.
 */
const withActivity = (rule: PricingRuleRow): PricingRuleRow => {
  const activity = {
    activated_at: 'activated_at' in rule ? rule.activated_at : activatedAtOf(rule),
    archived_at: 'archived_at' in rule ? rule.archived_at : archivedAtOf(rule),
  };
  return Object.fromEntries(
    Object.entries({ ...rule, ...activity }).filter(
      ([column, value]) => !(column in activity) || value != null,
    ),
  ) as PricingRuleRow;
};

const activatedAtOf = ({ status, valid_from }: PricingRuleRow): string | null =>
  status === 'draft' ? null : valid_from;

const archivedAtOf = ({ status, valid_from, valid_until }: PricingRuleRow): string | null =>
  status === 'archived' ? (valid_until ?? valid_from) : null;
