import type { DynamicModule, Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { AppModule } from '../../../app.module.ts';
import { CaptchaVerifier } from '../../../auth/domain/captcha-verifier.ts';
import { FakeCaptchaVerifier } from '../../../auth/testing/fake-captcha-verifier.ts';
import { configureApp } from '../../application/http/configure.ts';
import { NEST_APPLICATION_OPTIONS } from '../../application/http/security/http-security.constants.ts';
import type { AppConfigValues } from '../config/app-config-values.type.ts';
import { buildTestConfig } from './test-config.builder.ts';

type TestAppOptions = {
  /** Test-only modules (probe routes) mounted next to the real ones. */
  imports?: (Type | DynamicModule)[];
  /**
   * Swaps real providers, e.g. a failing database probe. The captcha verifier is already a
   * FakeCaptchaVerifier (no network); an override of it here wins.
   */
  override?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
  /** Configuration tweaks, e.g. a dead database URL or a trusted proxy. */
  config?: Partial<AppConfigValues>;
};

/**
 * The real AppModule and the real HTTP edge (configureApp), against the test database
 * (TEST_DATABASE_NAME, oneprice_test by default).
 */
export const createTestApp = async ({
  imports = [],
  override = (builder) => builder,
  config: overrides = {},
}: TestAppOptions = {}): Promise<NestExpressApplication> => {
  const config = buildTestConfig(overrides);
  const moduleRef = await override(
    Test.createTestingModule({ imports: [AppModule.register(config), ...imports] })
      .overrideProvider(CaptchaVerifier)
      .useValue(new FakeCaptchaVerifier()),
  ).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>(NEST_APPLICATION_OPTIONS);
  configureApp(app, config.values);
  await app.init();
  return app;
};
