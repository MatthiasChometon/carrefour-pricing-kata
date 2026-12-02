import 'reflect-metadata';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.ts';
import { configureApp } from './shared/application/http/configure.ts';
import { buildOpenApiDocument } from './shared/application/http/openapi/build-openapi-document.ts';
import { NEST_APPLICATION_OPTIONS } from './shared/application/http/security/http-security.constants.ts';
import { AppConfig } from './shared/infrastructure/config/app-config.ts';
import { toHttpOptions } from './shared/infrastructure/network/to-http-options.ts';

/**
 * Writes back/openapi.json from the controllers' decorators. Run from dist (decorators need the
 * compiled output); CI regenerates it and fails when the committed file is stale. No database
 * connection is opened: the pool only connects on its first query.
 */
const OUTPUT = fileURLToPath(new URL('../openapi.json', import.meta.url));

const PLACEHOLDER_CONFIG = new AppConfig({
  database: {
    url: 'postgres://openapi:openapi@127.0.0.1:1/openapi',
    statementTimeoutMs: 5_000,
    queryTimeoutMs: 5_000,
  },
  port: 0,
  trustProxy: 0,
  trustedProxyRanges: [],
  cloudflareIpRanges: undefined,
  jwt: { secret: 'openapi-generation-only-not-a-real-secret', ttlSeconds: 900 },
  corsOrigins: [],
  logLevel: 'silent',
  swaggerEnabled: false,
  rateLimitPerMinute: 100,
  bigQueryExport: null,
  captcha: { enabled: false },
  sentry: { enabled: false },
});

const generate = async (): Promise<void> => {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register(PLACEHOLDER_CONFIG),
    NEST_APPLICATION_OPTIONS,
  );
  configureApp(app, toHttpOptions(PLACEHOLDER_CONFIG.values));
  const document = buildOpenApiDocument(app);
  await writeFile(OUTPUT, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
  await app.close();
  console.log(`OpenAPI document written to ${OUTPUT}`);
};

await generate();
