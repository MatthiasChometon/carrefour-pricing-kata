import { createHash } from 'node:crypto';
import type { RuleDailyStats } from '../../domain/daily-stats/rule-daily-stats.type.ts';

/**
 * Weak validator of a daily report: the content only changes when the materialized view is
 * refreshed, so the refresh instant and the query identify it without hashing the body.
 */
export const dailyStatsEtag = ({ ruleId, from, to, refreshedAt }: RuleDailyStats): string => {
  const digest = createHash('sha256')
    .update(`${refreshedAt.toISOString()}|${String(ruleId)}|${from}|${to}`)
    .digest('base64url')
    .slice(0, 27);
  return `W/"${digest}"`;
};
