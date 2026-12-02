import { InvalidPricingRuleError } from '../rule/violations/invalid-pricing-rule.error.ts';
import { TimeWindow } from './time-window.ts';
import type { TimeWindowValue } from './time-window-value.type.ts';

/**
 * Value object: the time windows of a rule, sorted by weekday then start, no two of the same
 * weekday overlapping. Empty means the rule applies at any time of its validity period. The list
 * is frozen and its windows are immutable.
 */
export class WeeklySchedule {
  readonly windows: readonly TimeWindow[];

  private constructor(windows: TimeWindow[]) {
    this.windows = Object.freeze(windows);
  }

  static of(values: readonly TimeWindowValue[]): WeeklySchedule {
    const windows = [...values].sort(byWeekdayThenStart).map((value) => TimeWindow.of(value));
    windows.forEach((window, index) => {
      if (windows[index - 1]?.overlaps(window) === true) {
        throw new InvalidPricingRuleError('windows_overlap');
      }
    });
    return new WeeklySchedule(windows);
  }

  /** From storage, trusted: only sorted again. */
  static restore(values: readonly TimeWindowValue[]): WeeklySchedule {
    return new WeeklySchedule(
      [...values].sort(byWeekdayThenStart).map((value) => TimeWindow.restore(value)),
    );
  }

  toValue(): TimeWindowValue[] {
    return this.windows.map((window) => window.toValue());
  }

  /** The windows form a set; both lists are sorted, so comparing them in order is enough. */
  equals(other: WeeklySchedule): boolean {
    return (
      this.windows.length === other.windows.length &&
      this.windows.every((window, index) => other.windows[index]?.equals(window) === true)
    );
  }
}

const byWeekdayThenStart = (left: TimeWindowValue, right: TimeWindowValue): number =>
  left.isoWeekday - right.isoWeekday || left.startsAt.localeCompare(right.startsAt);
