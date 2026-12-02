import type { Clock } from '../../shared/domain/clock.type.ts';

/** Tuesday 1 December 2026, 10:00 in Paris (09:00 UTC). */
export const REPORT_NOW = new Date('2026-12-01T09:00:00Z');

export const reportClock: Clock = () => REPORT_NOW;
