import 'reflect-metadata';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.ts';
import { placeholderConfig } from './config/placeholder-config.ts';
import { configureApp } from './shared/application/http/configure.ts';
import { buildOpenApiDocument } from './shared/application/http/openapi/build-openapi-document.ts';
import { NEST_APPLICATION_OPTIONS } from './shared/application/http/security/http-security.constants.ts';
import { toHttpOptions } from './shared/infrastructure/network/to-http-options.ts';

/**
 * Writes back/openapi.json from the controllers' decorators. Run from dist (decorators need the
 * compiled output); CI regenerates it and fails when the committed file is stale. No database
 * connection is opened: the pool only connects on its first query.
 */
const OUTPUT = fileURLToPath(new URL('../openapi.json', import.meta.url));

const generate = async (): Promise<void> => {
  const configs = placeholderConfig();
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register(configs),
    NEST_APPLICATION_OPTIONS,
  );
  configureApp(app, toHttpOptions(configs.app.values));
  const document = buildOpenApiDocument(app);
  await writeFile(OUTPUT, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
  await app.close();
  console.log(`OpenAPI document written to ${OUTPUT}`);
};

await generate();
