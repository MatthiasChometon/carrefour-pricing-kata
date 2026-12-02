import { z } from 'zod';

/** An environment flag spelled `true` or `false`; anything else is a configuration error. */
export const booleanFlag = (defaultValue: boolean): z.ZodType<boolean, string | undefined> =>
  z
    .enum(['true', 'false'])
    .default(defaultValue ? 'true' : 'false')
    .transform((value) => value === 'true');
