import type { ReportPeriod } from '../period/report-period.type.ts';

const PARIS_CLOCK = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Paris',
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

/**
 * What a Paris wall clock shows at that instant, in milliseconds as if it were UTC: two instants
 * a calendar week apart are 7 × 24 hours apart on it, even across a change of time.
 */
export const parisWallClockOf = (instant: Date): number => {
  const part = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(PARIS_CLOCK.formatToParts(instant).find((each) => each.type === type)?.value);
  return (
    Date.UTC(
      part('year'),
      part('month') - 1,
      part('day'),
      part('hour'),
      part('minute'),
      part('second'),
    ) + instant.getUTCMilliseconds()
  );
};

/**
 * The instant a Paris wall clock shows `wallClock` (see parisWallClockOf). A time skipped in
 * spring resolves an hour later, a time shown twice in autumn to its first occurrence.
 */
export const instantAtParisWallClock = (wallClock: number): Date => {
  const guess = wallClock - offsetAt(wallClock);
  return new Date(wallClock - offsetAt(guess));
};

/** How long a period lasts on a Paris wall clock: a calendar length, not a duration. */
export const parisLengthOf = ({ from, to }: ReportPeriod): number =>
  parisWallClockOf(to) - parisWallClockOf(from);

/** The same instant `length` earlier on a Paris wall clock. */
export const parisWallClockBefore = (instant: Date, length: number): Date =>
  instantAtParisWallClock(parisWallClockOf(instant) - length);

const offsetAt = (instant: number): number => parisWallClockOf(new Date(instant)) - instant;
