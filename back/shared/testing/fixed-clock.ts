import type { Clock } from '../domain/clock.type.ts';

/** A clock stopped at one instant; each slice names the instants its tests live at. */
export const fixedClock =
  (instant: Date): Clock =>
  () =>
    instant;
