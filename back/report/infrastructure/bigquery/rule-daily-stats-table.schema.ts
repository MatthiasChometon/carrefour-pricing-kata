import type { TableField, TableMetadata } from '@google-cloud/bigquery';

const requiredInteger = (name: string, description: string): TableField => ({
  name,
  type: 'INT64',
  mode: 'REQUIRED',
  description,
});

/** One row per Paris day, rule and customer segment: the grain of rule_daily_stats_mv. */
export const RULE_DAILY_STATS_FIELDS: readonly TableField[] = [
  { name: 'sales_day', type: 'DATE', mode: 'REQUIRED', description: 'Paris calendar day.' },
  requiredInteger('pricing_rule_id', 'OnePrice pricing rule id.'),
  { name: 'segment_code', type: 'STRING', mode: 'REQUIRED', description: 'Customer segment.' },
  requiredInteger('lines', 'Sale lines the rule discounted.'),
  requiredInteger('units', 'Units on those lines.'),
  requiredInteger('revenue_cents', 'What those lines cost after every discount, in cents.'),
  requiredInteger('discount_cents', 'What this rule alone took off, in cents.'),
  requiredInteger('sales', 'Receipts with at least one such line.'),
  requiredInteger('basket_cents', 'Total of those receipts after discounts, in cents.'),
  requiredInteger('eligible_sales', 'Receipts the rule could have applied to.'),
  {
    name: 'exported_at',
    type: 'TIMESTAMP',
    mode: 'REQUIRED',
    description: 'When OnePrice exported this day.',
  },
];

/**
 * The table as code, created on the first export. Partitioned by day so that an export replaces
 * whole partitions and a query over a period reads only its days; clustered by rule so that the
 * history of one rule reads few blocks.
 */
export const RULE_DAILY_STATS_TABLE: TableMetadata = {
  description:
    'OnePrice: daily effectiveness of each pricing rule per customer segment, ' +
    'one partition per Paris day, replaced whole by each export.',
  schema: { fields: [...RULE_DAILY_STATS_FIELDS] },
  timePartitioning: { type: 'DAY', field: 'sales_day' },
  clustering: { fields: ['pricing_rule_id'] },
};
