import { InvalidPricingRuleError } from '../rule/invalid-pricing-rule.error.ts';
import type { TimeWindow } from './time-window.type.ts';

const TIME_OF_DAY = /^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/;
const MONDAY = 1;
const SUNDAY = 7;

/**
 * Checks each window, then that no two windows of the same weekday overlap. `HH:MM` strings
 * compare like the times they spell, `24:00` included. Returns them sorted by weekday and start.
 */
export const validateTimeWindows = (windows: readonly TimeWindow[]): TimeWindow[] => {
  const sorted = [...windows].sort(byWeekdayThenStart);
  sorted.forEach(assertWindow);
  sorted.forEach((window, index) => {
    const previous = sorted[index - 1];
    if (previous?.isoWeekday === window.isoWeekday && window.startsAt < previous.endsAt) {
      throw new InvalidPricingRuleError('windows_overlap');
    }
  });
  return sorted;
};

const assertWindow = ({ isoWeekday, startsAt, endsAt }: TimeWindow): void => {
  if (!Number.isInteger(isoWeekday) || isoWeekday < MONDAY || isoWeekday > SUNDAY) {
    throw new InvalidPricingRuleError('window_weekday_invalid');
  }
  if (!TIME_OF_DAY.test(startsAt) || !TIME_OF_DAY.test(endsAt)) {
    throw new InvalidPricingRuleError('window_time_invalid');
  }
  if (endsAt <= startsAt) {
    throw new InvalidPricingRuleError('window_reversed');
  }
};

const byWeekdayThenStart = (left: TimeWindow, right: TimeWindow): number =>
  left.isoWeekday - right.isoWeekday || left.startsAt.localeCompare(right.startsAt);
