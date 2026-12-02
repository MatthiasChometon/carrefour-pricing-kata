import { z } from 'zod';
import { EnvError } from './env-error';
import { withoutEmptyValues } from './without-empty-values';

/** Cloudflare's documented test site key: the widget always passes, without any challenge. */
export const TURNSTILE_ALWAYS_PASSES_SITE_KEY = '1x00000000000000000000AA';

const publicEnvSchema = z.object({
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).default(TURNSTILE_ALWAYS_PASSES_SITE_KEY),
  NEXT_PUBLIC_SENTRY_DSN: z.url().optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export const parsePublicEnv = (source: Record<string, string | undefined>): PublicEnv => {
  const result = publicEnvSchema.safeParse(withoutEmptyValues(source));
  if (!result.success) {
    throw new EnvError('public', result.error.issues);
  }
  return result.data;
};
