import type { Clock } from '../../shared/domain/clock.type.ts';

/** Mid-October 2026: inside the validity period of the rules `pricing-rule.builder.ts` builds. */
export const TEST_NOW = new Date('2026-10-15T10:00:00Z');

export const testClock: Clock = () => TEST_NOW;
