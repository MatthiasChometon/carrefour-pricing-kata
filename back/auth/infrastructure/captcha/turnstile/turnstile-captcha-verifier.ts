import { Logger } from '@nestjs/common';
import type { CaptchaChallenge } from '../../../domain/captcha/captcha-challenge.type.ts';
import type { CaptchaVerdict } from '../../../domain/captcha/captcha-verdict.type.ts';
import { CaptchaVerifier } from '../../../domain/captcha/captcha-verifier.ts';
import { describeSiteverifyFailure } from './describe-siteverify-failure.ts';
import { toCaptchaVerdict } from './to-captcha-verdict.ts';
import { TURNSTILE_SITEVERIFY_URL, TURNSTILE_TIMEOUT_MS } from './turnstile.constants.ts';

export type TurnstileOptions = {
  readonly secretKey: string;
  /** Host names the widget may be solved on; empty accepts any. */
  readonly expectedHostnames: readonly string[];
  readonly fetch?: typeof fetch;
  readonly timeoutMs?: number;
};

/**
 * Cloudflare Turnstile server-side validation (siteverify), one call per login and no retry, so
 * no idempotency key. Fails closed: a timeout, a network error, an HTTP error or a body it cannot
 * read is `unavailable`, never `passed`. The token and the secret are never logged.
 */
export class TurnstileCaptchaVerifier extends CaptchaVerifier {
  private readonly logger = new Logger(TurnstileCaptchaVerifier.name);
  private readonly secretKey: string;
  private readonly expectedHostnames: readonly string[];
  private readonly fetch: typeof fetch;
  private readonly timeoutMs: number;

  constructor({
    secretKey,
    expectedHostnames,
    fetch: fetchImplementation = globalThis.fetch,
    timeoutMs = TURNSTILE_TIMEOUT_MS,
  }: TurnstileOptions) {
    super();
    this.secretKey = secretKey;
    this.expectedHostnames = expectedHostnames;
    this.fetch = fetchImplementation;
    this.timeoutMs = timeoutMs;
  }

  async verify(challenge: CaptchaChallenge): Promise<CaptchaVerdict> {
    const verdict = await this.askCloudflare(challenge);
    if (verdict.outcome === 'unavailable') {
      this.logger.warn(`Turnstile check unavailable: ${verdict.reason}`);
    }
    return verdict;
  }

  private async askCloudflare({ token, remoteIp }: CaptchaChallenge): Promise<CaptchaVerdict> {
    try {
      const response = await this.fetch(TURNSTILE_SITEVERIFY_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          secret: this.secretKey,
          response: token,
          ...(remoteIp === undefined ? {} : { remoteip: remoteIp }),
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!response.ok) {
        return { outcome: 'unavailable', reason: `siteverify answered HTTP ${response.status}` };
      }
      return toCaptchaVerdict(await response.json(), this.expectedHostnames);
    } catch (error) {
      return { outcome: 'unavailable', reason: describeSiteverifyFailure(error) };
    }
  }
}
