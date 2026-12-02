import { userJourney } from '../flows/user-journey.ts';
import type { Session } from '../lib/lifecycle.ts';
import { sessionToken } from '../lib/session/session-token.ts';
import { duration, rate, stages } from '../lib/scaled.ts';
import { budgetThresholds, SUMMARY_TREND_STATS } from '../lib/thresholds.ts';

export { setup, teardown } from '../lib/lifecycle.ts';

/**
 * Short soak: the expected load for 15 minutes, long enough to show a leak (heap growth, pool
 * connections not given back) as a drift of the latency. Full budgets apply. A real soak lasts
 * hours; this one is sized for a laptop.
 */
export const options = {
  scenarios: {
    soak: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 10,
      maxVUs: 50,
      stages: [...stages([[30, 15]]), { duration: duration(900), target: rate(15) }],
    },
  },
  thresholds: budgetThresholds(),
  summaryTrendStats: SUMMARY_TREND_STATS,
};

export default (session: Session): void => {
  userJourney(sessionToken(session));
};
