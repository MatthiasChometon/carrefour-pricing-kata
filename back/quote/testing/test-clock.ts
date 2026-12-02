import type { Clock } from '../../shared/domain/clock.type.ts';
import { fixedClock } from '../../shared/testing/fixed-clock.ts';

/** A Thursday of mid-November 2026, 10:00 in Paris: inside the validity of the built rules. */
export const QUOTE_NOW = new Date('2026-11-12T09:00:00Z');

export const quoteClock: Clock = fixedClock(QUOTE_NOW);
