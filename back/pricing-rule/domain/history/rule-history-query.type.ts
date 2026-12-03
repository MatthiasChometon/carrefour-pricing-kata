export type RuleHistoryQuery = {
  ruleId: number;
  page: number;
  pageSize: number;
};

/** Paged like the rule list: left out, the page and its size get the same defaults. */
export type RuleHistoryQueryInput = Pick<RuleHistoryQuery, 'ruleId'> &
  Partial<Pick<RuleHistoryQuery, 'page' | 'pageSize'>>;
