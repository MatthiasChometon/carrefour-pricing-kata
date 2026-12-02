import type { Credentials } from './credentials.type.ts';

/** A sign-in request: the credentials plus the captcha proof that a human is typing them. */
export type LoginAttempt = Credentials & {
  readonly captchaToken: string;
  readonly remoteIp: string | undefined;
};
