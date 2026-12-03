import type { TimeWindowValue } from '../../scope/time-window-value.type.ts';
import type { WeeklySchedule } from '../../scope/weekly-schedule.ts';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

/** The slots of a week in which a schedule lets its rule apply: every whole day when it is empty. */
export const weeklySlotsOf = (schedule: WeeklySchedule): TimeWindowValue[] =>
  schedule.windows.length === 0
    ? WEEKDAYS.map((isoWeekday) => ({ isoWeekday, startsAt: '00:00', endsAt: '24:00' }))
    : schedule.toValue();

/**
 * The slots in which both schedules let their rule apply. `HH:MM` bounds compare like the times
 * they spell, so the later start and the earlier end bound each common slot.
 */
export const commonWeeklySlots = (left: WeeklySchedule, right: WeeklySchedule): TimeWindowValue[] =>
  weeklySlotsOf(left).flatMap((mine) =>
    weeklySlotsOf(right)
      .filter((theirs) => theirs.isoWeekday === mine.isoWeekday)
      .map((theirs) => ({
        isoWeekday: mine.isoWeekday,
        startsAt: mine.startsAt > theirs.startsAt ? mine.startsAt : theirs.startsAt,
        endsAt: mine.endsAt < theirs.endsAt ? mine.endsAt : theirs.endsAt,
      }))
      .filter((slot) => slot.startsAt < slot.endsAt),
  );
