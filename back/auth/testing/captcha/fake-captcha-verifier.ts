import type { CaptchaChallenge } from '../../domain/captcha/captcha-challenge.type.ts';
import type { CaptchaVerdict } from '../../domain/captcha/captcha-verdict.type.ts';
import { CaptchaVerifier } from '../../domain/captcha/captcha-verifier.ts';

/** The only token the fake accepts; tests and the test app send it to sign in. */
export const TEST_CAPTCHA_TOKEN = 'test-captcha-pass';

/** A token the fake answers as if Cloudflare could not be reached. */
export const UNAVAILABLE_CAPTCHA_TOKEN = 'test-captcha-unavailable';

/** No network: accepts TEST_CAPTCHA_TOKEN, rejects any other token, records every challenge. */
export class FakeCaptchaVerifier extends CaptchaVerifier {
  readonly challenges: CaptchaChallenge[] = [];

  verify(challenge: CaptchaChallenge): Promise<CaptchaVerdict> {
    this.challenges.push(challenge);
    if (challenge.token === TEST_CAPTCHA_TOKEN) {
      return Promise.resolve({ outcome: 'passed' });
    }
    if (challenge.token === UNAVAILABLE_CAPTCHA_TOKEN) {
      return Promise.resolve({ outcome: 'unavailable', reason: 'fake outage' });
    }
    return Promise.resolve({ outcome: 'rejected', reasons: ['invalid-input-response'] });
  }
}
