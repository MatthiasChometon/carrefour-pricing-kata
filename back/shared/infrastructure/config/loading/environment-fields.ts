import { z } from 'zod';

/** The runtime environment; the slices read it too, for their production-only rules. */
export const nodeEnvironment = z.enum(['development', 'test', 'production']).default('development');

/** A dotenv line `NAME=` sets an empty string: it means "not set", like a missing line. */
export const emptyAsUnset = (value: unknown): unknown => (value === '' ? undefined : value);

export const booleanFlag = z.enum(['true', 'false']).transform((value) => value === 'true');

export const optionalText = z.preprocess(emptyAsUnset, z.string().min(1).optional());

/** `a, b,c` → `['a', 'b', 'c']`; blank entries are dropped. */
export const commaSeparated = z.string().transform((value) =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== ''),
);
