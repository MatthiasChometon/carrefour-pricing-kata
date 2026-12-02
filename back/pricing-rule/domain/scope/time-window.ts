import { InvalidPricingRuleError } from '../rule/violations/invalid-pricing-rule.error.ts';
import type { TimeWindowValue } from './time-window-value.type.ts';

const TIME_OF_DAY = /^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/;
const MONDAY = 1;
const SUNDAY = 7;

/**
 * Value object: a weekly slot. `HH:MM` strings compare like the times they spell, `24:00`
 * included, so the bounds are kept as text.
 */
export class TimeWindow {
  private constructor(
    readonly isoWeekday: number,
    readonly startsAt: string,
    readonly endsAt: string,
  ) {}

  static of({ isoWeekday, startsAt, endsAt }: TimeWindowValue): TimeWindow {
    if (!Number.isInteger(isoWeekday) || isoWeekday < MONDAY || isoWeekday > SUNDAY) {
      throw new InvalidPricingRuleError('window_weekday_invalid');
    }
    if (!TIME_OF_DAY.test(startsAt) || !TIME_OF_DAY.test(endsAt)) {
      throw new InvalidPricingRuleError('window_time_invalid');
    }
    if (endsAt <= startsAt) {
      throw new InvalidPricingRuleError('window_reversed');
    }
    return new TimeWindow(isoWeekday, startsAt, endsAt);
  }

  /** From storage, trusted: the table constraints hold the same rules. */
  static restore({ isoWeekday, startsAt, endsAt }: TimeWindowValue): TimeWindow {
    return new TimeWindow(isoWeekday, startsAt, endsAt);
  }

  /** Same weekday, and the two half-open slots share an instant. */
  overlaps(other: TimeWindow): boolean {
    return (
      this.isoWeekday === other.isoWeekday &&
      this.startsAt < other.endsAt &&
      other.startsAt < this.endsAt
    );
  }

  toValue(): TimeWindowValue {
    return { isoWeekday: this.isoWeekday, startsAt: this.startsAt, endsAt: this.endsAt };
  }

  equals(other: TimeWindow): boolean {
    return (
      this.isoWeekday === other.isoWeekday &&
      this.startsAt === other.startsAt &&
      this.endsAt === other.endsAt
    );
  }
}
