import type { CaptchaChallenge } from './captcha-challenge.type.ts';
import type { CaptchaVerdict } from './captcha-verdict.type.ts';

/** Port: tells a human from a bot before any credential is checked. Never throws. */
export abstract class CaptchaVerifier {
  abstract verify(challenge: CaptchaChallenge): Promise<CaptchaVerdict>;
}
