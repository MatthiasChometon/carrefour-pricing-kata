import { userJourney } from '../flows/user-journey.ts';
import type { Session } from '../lib/lifecycle.ts';
import { sessionToken } from '../lib/session/session-token.ts';
import { stages } from '../lib/scaled.ts';
import { degradedThresholds, SUMMARY_TREND_STATS } from '../lib/thresholds.ts';

export { setup, teardown } from '../lib/lifecycle.ts';

/**
 * Spike: the traffic triples in ten seconds (a campaign launch, every manager opening the reports
 * at once), holds, then falls back. Service may degrade but must stay usable (DEGRADED_BUDGET).
 */
export const options = {
  scenarios: {
    spike: {
      executor: 'ramping-arrival-rate',
      startRate: 10,
      timeUnit: '1s',
      preAllocatedVUs: 20,
      maxVUs: 120,
      stages: stages([
        [20, 10],
        [10, 60],
        [40, 60],
        [10, 10],
        [20, 10],
      ]),
    },
  },
  thresholds: degradedThresholds(),
  summaryTrendStats: SUMMARY_TREND_STATS,
};

export default (session: Session): void => {
  userJourney(sessionToken(session));
};
