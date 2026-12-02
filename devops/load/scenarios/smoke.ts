import { browseRules } from '../flows/browse-rules.ts';
import { editDraftRule } from '../flows/edit-draft-rule.ts';
import { quoteBasket } from '../flows/quote-basket.ts';
import { readReports } from '../flows/read-reports.ts';
import { get } from '../lib/api-client.ts';
import { expectStatus } from '../lib/expect-status.ts';
import type { Session } from '../lib/lifecycle.ts';
import { budgetThresholds, SUMMARY_TREND_STATS } from '../lib/thresholds.ts';

export { setup, teardown } from '../lib/lifecycle.ts';

/**
 * Smoke: one user walks through every flow a few times. It proves that the stack answers and that
 * every endpoint fits its budget when idle; no failed request is tolerated. Runs in CI.
 */
export const options = {
  scenarios: {
    smoke: { executor: 'per-vu-iterations', vus: 1, iterations: 10, maxDuration: '2m' },
  },
  thresholds: budgetThresholds(0),
  summaryTrendStats: SUMMARY_TREND_STATS,
};

export default ({ token }: Session): void => {
  expectStatus(get('/health/ready', { name: 'health', kind: 'read' }), 200, 'readiness');
  quoteBasket(token);
  browseRules(token);
  readReports(token);
  editDraftRule(token);
};
