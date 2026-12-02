/**
 * A weekly slot in Europe/Paris wall-clock time: ISO weekday (1 = Monday .. 7 = Sunday) and
 * `HH:MM` bounds, `endsAt` exclusive and allowed to be `24:00`.
 */
export type TimeWindow = { isoWeekday: number; startsAt: string; endsAt: string };
