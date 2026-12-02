import { fixedClock } from '../../shared/testing/fixed-clock.ts';

/** Tuesday 1 December 2026, 10:00 in Paris (09:00 UTC). */
export const REPORT_NOW = new Date('2026-12-01T09:00:00Z');

export const reportClock = fixedClock(REPORT_NOW);
