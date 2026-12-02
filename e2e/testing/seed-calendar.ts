import { SEED_TODAY } from '../stack/database/seed-calendar.constants.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A `datetime-local` value `days` after the seed's day, at `time` (Paris wall clock): the specs
 * write dates relative to the seed's calendar, never a date that silently ages into the past.
 */
export const seedDateTime = (days: number, time: string): string => {
  const day = new Date(Date.parse(`${SEED_TODAY}T00:00:00Z`) + days * DAY_MS);
  return `${day.toISOString().slice(0, 10)}T${time}`;
};
