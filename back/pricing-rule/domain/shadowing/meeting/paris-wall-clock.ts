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
 * What a Paris wall clock shows at that instant, in milliseconds as if it were UTC, the time zone
 * in which the time windows of a rule are read (`rule-in-force-at.ts`).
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
