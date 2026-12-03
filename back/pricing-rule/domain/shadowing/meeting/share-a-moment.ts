import type { PricingRule } from '../../rule/pricing-rule.ts';
import type { TimeWindowValue } from '../../scope/time-window-value.type.ts';
import { parisWallClockOf } from './paris-wall-clock.ts';
import { commonWeeklySlots } from './weekly-slots.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/**
 * Every weekly slot, up to a day long, comes round whole at least twice in a period this long
 * (14 days, plus up to a day to reach its first start and an hour for a change of time). Only
 * one of those can fall in the hour the spring change skips, the only wall-clock time Paris ever
 * misses, so the other one is a moment both rules are in force: the shortcut is exact.
 */
const TWO_WHOLE_WEEKS_AT_LEAST = 16 * DAY;

/** Epoch milliseconds, `untilMs` exclusive and undefined when open-ended. */
type Period = { fromMs: number; untilMs: number | undefined };

/**
 * Both rules are in force at one same instant from `now` on: inside both validity periods and,
 * read on a Paris wall clock, inside a time window of each (a rule without windows applies at any
 * time). Exact, midnight and changes of time included: Paris changes its time on the hour UTC
 * (01:00), so within one UTC hour its offset is constant and the wall clock is a plain shift.
 */
export const shareAMoment = (left: PricingRule, right: PricingRule, now: Date): boolean => {
  const period = commonPeriod(left, right, now);
  if (period === undefined) {
    return false;
  }
  const slots = commonWeeklySlots(left.schedule, right.schedule);
  if (slots.length === 0) {
    return false;
  }
  const { fromMs, untilMs } = period;
  if (untilMs === undefined || untilMs - fromMs >= TWO_WHOLE_WEEKS_AT_LEAST) {
    return true;
  }
  return someHourMeetsASlot(fromMs, untilMs, slots);
};

const commonPeriod = (left: PricingRule, right: PricingRule, now: Date): Period | undefined => {
  const fromMs = Math.max(
    now.getTime(),
    left.validity.validFrom.getTime(),
    right.validity.validFrom.getTime(),
  );
  const ends = [left.validity.validUntil, right.validity.validUntil]
    .filter((end) => end !== undefined)
    .map((end) => end.getTime());
  const untilMs = ends.length === 0 ? undefined : Math.min(...ends);
  return untilMs !== undefined && untilMs <= fromMs ? undefined : { fromMs, untilMs };
};

/** Walks the period hour by hour (UTC), shifting each piece onto the Paris wall clock. */
const someHourMeetsASlot = (
  fromMs: number,
  untilMs: number,
  slots: readonly TimeWindowValue[],
): boolean => {
  for (let hourMs = Math.floor(fromMs / HOUR) * HOUR; hourMs < untilMs; hourMs += HOUR) {
    const offsetMs = parisWallClockOf(new Date(hourMs)) - hourMs;
    const startMs = Math.max(hourMs, fromMs) + offsetMs;
    const endMs = Math.min(hourMs + HOUR, untilMs) + offsetMs;
    if (slots.some((slot) => meetsSlot(startMs, endMs, slot))) {
      return true;
    }
  }
  return false;
};

/**
 * The wall-clock piece `[startMs, endMs)` shares an instant with the slot. A piece never spans
 * two Paris days: it lies within one wall-clock hour, the offset being a whole number of hours.
 */
const meetsSlot = (startMs: number, endMs: number, slot: TimeWindowValue): boolean => {
  const midnightMs = Math.floor(startMs / DAY) * DAY;
  return (
    isoWeekdayOf(midnightMs) === slot.isoWeekday &&
    midnightMs + msOfDay(slot.startsAt) < endMs &&
    startMs < midnightMs + msOfDay(slot.endsAt)
  );
};

const isoWeekdayOf = (midnightMs: number): number => {
  const weekday = new Date(midnightMs).getUTCDay();
  return weekday === 0 ? 7 : weekday;
};

const msOfDay = (time: string): number => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * HOUR + minutes * MINUTE;
};
