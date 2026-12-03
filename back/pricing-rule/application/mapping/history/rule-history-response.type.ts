import type { RuleHistoryEntry } from '../../../domain/history/rule-history-entry.type.ts';

export type RuleHistoryEntryResponse = Omit<RuleHistoryEntry, 'at'> & { at: string };

export type RuleHistoryPageResponse = {
  items: RuleHistoryEntryResponse[];
  page: number;
  pageSize: number;
  total: number;
};
