import type { Clock } from '../../shared/domain/clock.type.ts';
import { fixedClock } from '../../shared/testing/fixed-clock.ts';

/** Mid-October 2026: inside the validity period of the rules `pricing-rule.builder.ts` builds. */
export const TEST_NOW = new Date('2026-10-15T10:00:00Z');

export const testClock: Clock = fixedClock(TEST_NOW);
