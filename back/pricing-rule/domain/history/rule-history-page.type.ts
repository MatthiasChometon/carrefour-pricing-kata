import type { RuleHistoryEntry } from './rule-history-entry.type.ts';

/** One page of the history of a rule, newest first. */
export type RuleHistoryPage = {
  items: RuleHistoryEntry[];
  page: number;
  pageSize: number;
  /** Number of entries, all pages together. */
  total: number;
};
