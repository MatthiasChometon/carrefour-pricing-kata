import type { Pool } from 'pg';

export type PricingRuleAuditEntry = { action: string; actor: string | null };

/** The audit trail of one pricing rule, oldest first. */
export const readPricingRuleAudit = async (
  pool: Pool,
  ruleId: number,
): Promise<PricingRuleAuditEntry[]> => {
  const { rows } = await pool.query<PricingRuleAuditEntry>(
    `select action, actor from audit_log
     where table_name = 'pricing_rule' and row_id = $1
     order by id`,
    [ruleId],
  );
  return rows;
};
