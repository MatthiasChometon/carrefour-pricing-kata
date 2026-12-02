import { MILLISECONDS_PER_DAY } from '../period/report-period.constants.ts';

/** A calendar day in Europe/Paris, written `YYYY-MM-DD`. */
export type CalendarDay = string;

const PARIS_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The day it is in Paris at that instant (`en-CA` formats as `YYYY-MM-DD`). */
export const parisDayOf = (instant: Date): CalendarDay => PARIS_DAY.format(instant);

export const addDays = (day: CalendarDay, days: number): CalendarDay =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * MILLISECONDS_PER_DAY).toISOString().slice(0, 10);

/** Days from `from` to `to`, negative when `to` comes first. */
export const daysBetween = (from: CalendarDay, to: CalendarDay): number =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MILLISECONDS_PER_DAY,
  );
