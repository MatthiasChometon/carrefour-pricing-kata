import type { Clock } from '../../domain/clock.type.ts';

/** The real time, the one production clock every slice shares. */
export const systemClock: Clock = () => new Date();
