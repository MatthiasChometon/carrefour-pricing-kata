import type { CaptchaVerdict } from '../../domain/captcha/captcha-verdict.type.ts';
import { CaptchaVerifier } from '../../domain/captcha/captcha-verifier.ts';

/**
 * TURNSTILE_ENABLED=false: every token passes. For a local run without network or a load test
 * only; the API logs a warning at startup when it is wired.
 */
export class DisabledCaptchaVerifier extends CaptchaVerifier {
  verify(): Promise<CaptchaVerdict> {
    return Promise.resolve({ outcome: 'passed' });
  }
}
