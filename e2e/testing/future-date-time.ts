const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A `datetime-local` value `days` after today on the real clock, at `time` (Paris wall clock). The
 * API judges "in the future" against its own clock, not the seed's calendar, so a date that must
 * stay ahead (a draft's start) derives from now and never ages into the past.
 */
export const futureDateTime = (days: number, time: string): string => {
  const day = new Date(Date.now() + days * DAY_MS);
  return `${day.toISOString().slice(0, 10)}T${time}`;
};
