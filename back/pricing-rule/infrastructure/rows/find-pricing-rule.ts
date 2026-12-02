import type { Pool, PoolClient } from 'pg';
import type { PricingRule } from '../../domain/rule/pricing-rule.ts';
import { PRICING_RULE_SELECT } from './pricing-rule-columns.ts';
import type { PricingRuleRow } from './pricing-rule-row.type.ts';
import { toPricingRule } from './to-pricing-rule.ts';

type Queryable = Pool | PoolClient;

export const findPricingRule = async (
  queryable: Queryable,
  id: number,
): Promise<PricingRule | undefined> => {
  const { rows } = await queryable.query<PricingRuleRow>(
    `select ${PRICING_RULE_SELECT} from pricing_rule r where r.id = $1`,
    [id],
  );
  return rows[0] === undefined ? undefined : toPricingRule(rows[0]);
};

/** Reads back a row the same transaction just wrote, so it exists. */
export const mustFindPricingRule = async (client: PoolClient, id: number): Promise<PricingRule> => {
  const rule = await findPricingRule(client, id);
  if (rule === undefined) {
    throw new Error(`Pricing rule ${String(id)} vanished inside its own transaction.`);
  }
  return rule;
};
