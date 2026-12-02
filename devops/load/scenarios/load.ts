import { userJourney } from '../flows/user-journey.ts';
import type { Session } from '../lib/lifecycle.ts';
import { sessionToken } from '../lib/session/session-token.ts';
import { duration, rate, stages } from '../lib/scaled.ts';
import { budgetThresholds, SUMMARY_TREND_STATS } from '../lib/thresholds.ts';

export { setup, teardown } from '../lib/lifecycle.ts';

/**
 * Load: the expected busy hour, 20 user journeys per second (about 37 requests per second, measured), well above
 * what a pricing back office of a few dozen managers produces. Every budget of budgets.ts applies.
 * Open model (arrival rate): a slow API does not slow the arrivals down, so latency cannot hide.
 */
export const options = {
  scenarios: {
    load: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 10,
      maxVUs: 50,
      stages: [...stages([[30, 20]]), { duration: duration(180), target: rate(20) }],
    },
  },
  thresholds: budgetThresholds(),
  summaryTrendStats: SUMMARY_TREND_STATS,
};

export default (session: Session): void => {
  userJourney(sessionToken(session));
};
