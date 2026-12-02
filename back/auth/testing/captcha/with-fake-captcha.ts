import type { TestingModuleBuilder } from '@nestjs/testing';
import { CaptchaVerifier } from '../../domain/captcha/captcha-verifier.ts';
import { FakeCaptchaVerifier } from './fake-captcha-verifier.ts';

/** Swaps the captcha verifier for a fake one, so that no test calls Cloudflare. */
export const withFakeCaptcha = (builder: TestingModuleBuilder): TestingModuleBuilder =>
  builder.overrideProvider(CaptchaVerifier).useValue(new FakeCaptchaVerifier());
