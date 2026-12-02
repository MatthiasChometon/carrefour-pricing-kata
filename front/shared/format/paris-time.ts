/** The business time zone: rules, windows and report days are all read in Paris time. */
export const PARIS_TIME_ZONE = 'Europe/Paris';

const WALL_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MINUTE_MS = 60_000;

const parisParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: PARIS_TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** The Paris wall clock at an instant, as `YYYY-MM-DDTHH:mm` (the value of a datetime-local). */
export const toParisWallTime = (instant: Date): string => {
  const parts = Object.fromEntries(
    parisParts.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  return `${parts.year ?? ''}-${parts.month ?? ''}-${parts.day ?? ''}T${parts.hour ?? ''}:${parts.minute ?? ''}`;
};

const wallTimeAsUtc = (wallTime: string): number | undefined => {
  const match = WALL_TIME.exec(wallTime);
  if (match === null) {
    return undefined;
  }
  const [year, month, day, hour, minute] = match.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const utc = Date.UTC(year, month - 1, day, hour, minute);
  // Date.UTC rolls 2026-02-31 over to March: refuse it instead.
  return toUtcWallTime(utc) === wallTime ? utc : undefined;
};

const toUtcWallTime = (utc: number): string => new Date(utc).toISOString().slice(0, 16);

/** Paris is one hour ahead of UTC in winter and two in summer, never anything else. */
const PARIS_OFFSETS_MINUTES = [120, 60] as const;
const WINTER_OFFSET_MINUTES = 60;

/**
 * The instant a Paris wall-clock time (`YYYY-MM-DDTHH:mm`) designates. A time the autumn change
 * repeats takes its first (summer-time) occurrence; a time the spring change skips (02:30 on the
 * last Sunday of March) moves forward by an hour, as a clock does.
 */
export const parisWallTimeToInstant = (wallTime: string): Date | undefined => {
  const asUtc = wallTimeAsUtc(wallTime);
  if (asUtc === undefined) {
    return undefined;
  }
  const matching = PARIS_OFFSETS_MINUTES.map((offset) => new Date(asUtc - offset * MINUTE_MS)).find(
    (instant) => toParisWallTime(instant) === wallTime,
  );
  return matching ?? new Date(asUtc - WINTER_OFFSET_MINUTES * MINUTE_MS);
};

/** The Paris calendar day of an instant, as `YYYY-MM-DD`. */
export const toParisDay = (instant: Date): string => toParisWallTime(instant).slice(0, 10);

/** A `YYYY-MM-DD` day moved by a number of calendar days. */
export const addDays = (day: string, days: number): string => {
  const match = DAY.exec(day);
  if (match === null) {
    return day;
  }
  const [year, month, date] = match.slice(1).map(Number) as [number, number, number];
  return toUtcWallTime(Date.UTC(year, month - 1, date + days)).slice(0, 10);
};

/** True for a real `YYYY-MM-DD` calendar day. */
export const isDay = (text: string): boolean =>
  DAY.test(text) && wallTimeAsUtc(`${text}T00:00`) !== undefined;

/** The instant a Paris day starts (midnight, Paris time). */
export const parisDayStart = (day: string): Date | undefined =>
  parisWallTimeToInstant(`${day}T00:00`);
