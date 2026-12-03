import type { RuleHistoryPage } from './rule-history-page.type.ts';
import type { RuleHistoryQuery } from './rule-history-query.type.ts';

/**
 * Reads the audit trail of a rule and of its time windows, newest first. `undefined` when the
 * rule neither exists nor has a history: a deleted draft keeps its history, its deletion last.
 */
export abstract class RuleHistoryReader {
  abstract read(query: RuleHistoryQuery): Promise<RuleHistoryPage | undefined>;
}
