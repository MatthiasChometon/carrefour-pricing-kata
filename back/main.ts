import 'reflect-metadata';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.ts';
import { configureApp } from './shared/application/http/configure.ts';
import { NEST_APPLICATION_OPTIONS } from './shared/application/http/security/http-security.constants.ts';
import { InvalidConfigError } from './shared/infrastructure/config/loading/invalid-config.error.ts';
import { loadConfig } from './shared/infrastructure/config/loading/load-config.ts';
import { loadEnvFileIfPresent } from './shared/infrastructure/config/loading/load-env-file.ts';
import { toHttpOptions } from './shared/infrastructure/network/to-http-options.ts';

const bootstrap = async (): Promise<void> => {
  loadEnvFileIfPresent(join(process.cwd(), '.env'));
  const config = loadConfig(process.env);
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register(config),
    NEST_APPLICATION_OPTIONS,
  );
  configureApp(app, toHttpOptions(config.values));
  await app.listen(config.values.port);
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
