import type { Pool } from 'pg';

export type PricingRuleAuditEntry = { action: string; actor: string | null };

/** The audited tables keyed by a rule id: the rule itself and its time windows. */
type RuleAuditedTable = 'pricing_rule' | 'pricing_rule_time_window';

/** The audit trail of one pricing rule (or of its time windows), oldest first. */
export const readPricingRuleAudit = async (
  pool: Pool,
  ruleId: number,
  table: RuleAuditedTable = 'pricing_rule',
): Promise<PricingRuleAuditEntry[]> => {
  const { rows } = await pool.query<PricingRuleAuditEntry>(
    `select action, actor from audit_log
     where table_name = $1 and row_id = $2
     order by id`,
    [table, ruleId],
  );
  return rows;
};
