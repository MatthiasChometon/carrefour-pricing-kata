import type { CaptchaConfig } from './captcha-config.type.ts';

export type AuthConfigValues = {
  readonly jwt: { readonly secret: string; readonly ttlSeconds: number };
  /** Cloudflare Turnstile check on POST /auth/token. */
  readonly captcha: CaptchaConfig;
};
