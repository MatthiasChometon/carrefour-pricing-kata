import 'reflect-metadata';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.ts';
import { loadConfig } from './config/load-config.ts';
import { configureApp } from './shared/application/http/configure.ts';
import { NEST_APPLICATION_OPTIONS } from './shared/application/http/security/http-security.constants.ts';
import { InvalidConfigError } from './shared/infrastructure/config/loading/invalid-config.error.ts';
import { loadEnvFileIfPresent } from './shared/infrastructure/config/loading/load-env-file.ts';
import { toHttpOptions } from './shared/infrastructure/network/to-http-options.ts';

const bootstrap = async (): Promise<void> => {
  loadEnvFileIfPresent(join(process.cwd(), '.env'));
  const configs = loadConfig(process.env);
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register(configs),
    NEST_APPLICATION_OPTIONS,
  );
  configureApp(app, toHttpOptions(configs.app.values));
  await app.listen(configs.app.values.port);
};

try {
  await bootstrap();
} catch (error) {
  if (!(error instanceof InvalidConfigError)) {
    throw error;
  }
  console.error(error.message);
  process.exitCode = 1;
}
