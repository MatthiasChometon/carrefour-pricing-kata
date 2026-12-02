import { Logger } from '@nestjs/common';
import type { CaptchaConfig } from '../../../shared/infrastructure/config/captcha-config.type.ts';
import type { CaptchaVerifier } from '../../domain/captcha/captcha-verifier.ts';
import { DisabledCaptchaVerifier } from './disabled-captcha-verifier.ts';
import { TurnstileCaptchaVerifier } from './turnstile/turnstile-captcha-verifier.ts';

/** Turnstile when enabled; otherwise a pass-through, announced loudly at startup. */
export const createCaptchaVerifier = (captcha: CaptchaConfig): CaptchaVerifier => {
  if (captcha.enabled) {
    return new TurnstileCaptchaVerifier({
      secretKey: captcha.secretKey,
      expectedHostnames: captcha.expectedHostnames,
    });
  }
  new Logger('CaptchaVerifier').warn(
    'TURNSTILE_ENABLED=false: POST /auth/token accepts any captcha token',
  );
  return new DisabledCaptchaVerifier();
};
