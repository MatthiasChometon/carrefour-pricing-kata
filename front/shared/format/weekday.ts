/** ISO weekdays, Monday (1) to Sunday (7). */
export const ISO_WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

// 2024-01-01 was a Monday.
const A_MONDAY_UTC = Date.UTC(2024, 0, 1, 12);
const DAY_MS = 86_400_000;

/** A noon (UTC) of that ISO weekday, for Intl to name it: format it with `timeZone: 'UTC'`. */
export const dateOfIsoWeekday = (isoWeekday: number): Date =>
  new Date(A_MONDAY_UTC + (isoWeekday - 1) * DAY_MS);

/** The weekday name options to pass with dateOfIsoWeekday. */
export const WEEKDAY_FORMAT = { weekday: 'long', timeZone: 'UTC' } as const;
