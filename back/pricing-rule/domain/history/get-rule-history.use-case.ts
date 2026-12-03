import { PRICING_RULE_QUERY_DEFAULTS } from '../listing/pricing-rule-query-defaults.ts';
import { PricingRuleNotFoundError } from '../pricing-rule-not-found.error.ts';
import type { RuleHistoryPage } from './rule-history-page.type.ts';
import type { RuleHistoryQueryInput } from './rule-history-query.type.ts';
import type { RuleHistoryReader } from './rule-history-reader.ts';

/** The audit trail of a rule, newest first; not found only when the rule never existed (ADR 0028). */
export class GetRuleHistory {
  constructor(private readonly history: RuleHistoryReader) {}

  async execute({ ruleId, page, pageSize }: RuleHistoryQueryInput): Promise<RuleHistoryPage> {
    const history = await this.history.read({
      ruleId,
      page: page ?? PRICING_RULE_QUERY_DEFAULTS.page,
      pageSize: pageSize ?? PRICING_RULE_QUERY_DEFAULTS.pageSize,
    });
    if (history === undefined) {
      throw new PricingRuleNotFoundError(ruleId);
    }
    return history;
  }
}
