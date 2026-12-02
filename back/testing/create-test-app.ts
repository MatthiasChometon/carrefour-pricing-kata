import type { DynamicModule, Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { AppModule } from '../app.module.ts';
import { withFakeCaptcha } from '../auth/testing/public.ts';
import { configureApp } from '../shared/application/http/configure.ts';
import { NEST_APPLICATION_OPTIONS } from '../shared/application/http/security/http-security.constants.ts';
import type { AppConfigValues } from '../shared/infrastructure/config/app-config-values.type.ts';
import { buildTestConfig } from '../shared/infrastructure/testing/test-config.builder.ts';
import { toHttpOptions } from '../shared/infrastructure/network/to-http-options.ts';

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
    withFakeCaptcha(
      Test.createTestingModule({ imports: [AppModule.register(config), ...imports] }),
    ),
  ).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>(NEST_APPLICATION_OPTIONS);
  configureApp(app, toHttpOptions(config.values));
  await app.init();
  return app;
};
