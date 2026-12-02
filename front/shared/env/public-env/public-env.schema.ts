import { z } from 'zod';
import { EnvError } from '../env-error';
import { isProductionRuntime } from '../production-runtime';
import { withoutEmptyValues } from '../without-empty-values';

/** Cloudflare's documented test site key: the widget always passes, without any challenge. */
export const TURNSTILE_ALWAYS_PASSES_SITE_KEY = '1x00000000000000000000AA';

/** Cloudflare's documented test site keys: they never protect anything. */
export const TURNSTILE_DUMMY_SITE_KEYS: readonly string[] = [
  TURNSTILE_ALWAYS_PASSES_SITE_KEY,
  '2x00000000000000000000AB',
  '1x00000000000000000000BB',
  '2x00000000000000000000BB',
  '3x00000000000000000000FF',
];

const publicEnvSchema = z.object({
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).default(TURNSTILE_ALWAYS_PASSES_SITE_KEY),
  NEXT_PUBLIC_SENTRY_DSN: z.url().optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

/**
 * Set to `true` only by the local demo stack (docker-compose.demo.yml), baked into that build: it
 * lets a production build use Cloudflare's test keys so the app runs without a Cloudflare account.
 * Any other value, or none, keeps the production refusal.
 */
export const ALLOW_TURNSTILE_TEST_KEYS = 'NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS';

const allowsTestKeys = (source: Record<string, string | undefined>): boolean =>
  source[ALLOW_TURNSTILE_TEST_KEYS] === 'true';

const productionIssues = (env: PublicEnv): z.core.$ZodIssue[] =>
  TURNSTILE_DUMMY_SITE_KEYS.includes(env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)
    ? [
        {
          code: 'custom',
          path: ['NEXT_PUBLIC_TURNSTILE_SITE_KEY'],
          message: 'A Cloudflare test key cannot be used in production',
          input: undefined,
        },
      ]
    : [];

/**
 * `source` may carry NODE_ENV, NEXT_PHASE and NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS: they only
 * decide whether production rules apply.
 */
export const parsePublicEnv = (source: Record<string, string | undefined>): PublicEnv => {
  const result = publicEnvSchema.safeParse(withoutEmptyValues(source));
  if (!result.success) {
    throw new EnvError('public', result.error.issues);
  }
  const issues =
    isProductionRuntime(source) && !allowsTestKeys(source) ? productionIssues(result.data) : [];
  if (issues.length > 0) {
    throw new EnvError('public', issues);
  }
  return result.data;
};
