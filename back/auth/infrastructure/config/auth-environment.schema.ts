import { z } from 'zod';
import {
  booleanFlag,
  commaSeparated,
  emptyAsUnset,
  nodeEnvironment,
  optionalText,
} from '../../../shared/infrastructure/config/loading/environment-fields.ts';
import { TURNSTILE_TEST_SECRET_KEYS } from './turnstile-test-secret-keys.constants.ts';

const JWT_SECRET_MIN_LENGTH = 32;
const ONE_DAY_IN_SECONDS = 86_400;

/** Lower-case DNS name, such as oneprice.example.com. */
const hostname = z
  .string()
  .regex(
    /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/,
    { error: 'must be lower-case host names, such as oneprice.example.com' },
  );

/** The settings of the auth slice: the token signature and the login captcha. */
export const authEnvironmentSchema = z
  .object({
    NODE_ENV: nodeEnvironment,
    JWT_SECRET: z
      .string()
      .min(JWT_SECRET_MIN_LENGTH, `must be at least ${JWT_SECRET_MIN_LENGTH} characters long`),
    JWT_TTL: z.coerce.number().int().min(60).max(ONE_DAY_IN_SECONDS).default(900),
    /** Cloudflare Turnstile on POST /auth/token; on unless explicitly turned off. */
    TURNSTILE_ENABLED: booleanFlag.default(true),
    TURNSTILE_SECRET_KEY: optionalText,
    /** Host names the Turnstile widget may be solved on; unset or empty skips the check. */
    TURNSTILE_EXPECTED_HOSTNAMES: z.preprocess(
      emptyAsUnset,
      commaSeparated.pipe(z.array(hostname)).default([]),
    ),
  })
  .refine((env) => !env.TURNSTILE_ENABLED || env.TURNSTILE_SECRET_KEY !== undefined, {
    path: ['TURNSTILE_SECRET_KEY'],
    error: 'is required while TURNSTILE_ENABLED is true',
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.TURNSTILE_ENABLED, {
    path: ['TURNSTILE_ENABLED'],
    error: 'cannot be false in production: the login would accept any captcha token',
  })
  .refine(
    (env) =>
      env.NODE_ENV !== 'production' ||
      env.TURNSTILE_SECRET_KEY === undefined ||
      !TURNSTILE_TEST_SECRET_KEYS.has(env.TURNSTILE_SECRET_KEY),
    {
      path: ['TURNSTILE_SECRET_KEY'],
      error: "cannot be one of Cloudflare's public test secrets in production",
    },
  );
