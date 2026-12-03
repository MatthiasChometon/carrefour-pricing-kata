import type { RuleHistoryPage } from '../../../domain/history/rule-history-page.type.ts';
import type { RuleHistoryPageResponse } from './rule-history-response.type.ts';

export const toRuleHistoryPageResponse = (page: RuleHistoryPage): RuleHistoryPageResponse => ({
  ...page,
  items: page.items.map((entry) => ({ ...entry, at: entry.at.toISOString() })),
});
