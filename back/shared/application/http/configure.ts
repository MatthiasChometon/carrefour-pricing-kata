import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import express from 'express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { clientIpMiddleware } from './client-ip/client-ip.middleware.ts';
import { ErrorReporter } from '../ports/error-reporting/error-reporter.ts';
import type { HttpOptions } from './http-options.type.ts';
import { buildOpenApiDocument } from './openapi/build-openapi-document.ts';
import { OPENAPI_DOCS_PATH } from './openapi/openapi.constants.ts';
import { ConstraintProblems } from './problem-details/constraint-problems/constraint-problems.ts';
import { ProblemDetailsFilter } from './problem-details/problem-details.filter.ts';
import {
  CORS_ALLOWED_HEADERS,
  CORS_EXPOSED_HEADERS,
  CORS_MAX_AGE_SECONDS,
  JSON_BODY_LIMIT,
} from './security/http-security.constants.ts';
import { requireJsonBody } from './security/json-body/json-content-type.middleware.ts';
import { forbidPrototypeKeys } from './security/json-body/prototype-keys.middleware.ts';
import { noStore } from './security/no-store.middleware.ts';
import { createValidationPipe } from './validation/validation.pipe.ts';

/**
 * The whole HTTP edge, shared by `main.ts` and the e2e tests so they exercise the same app. The
 * app is created with `bodyParser: false`: the only parser is the JSON one below (no urlencoded);
 * another media type gets 415 and a `__proto__` member 400.
 */
export const configureApp = (
  app: NestExpressApplication,
  options: HttpOptions,
): NestExpressApplication => {
  app.useLogger(app.get(Logger));
  app.disable('x-powered-by');
  app.set('trust proxy', options.clientIpTrust.isTrustedProxy ?? options.trustProxy);
  app.use(clientIpMiddleware(options.clientIpTrust));
  app.use(helmet());
  app.use(noStore);
  app.enableCors({
    origin: [...options.corsOrigins],
    allowedHeaders: CORS_ALLOWED_HEADERS,
    exposedHeaders: CORS_EXPOSED_HEADERS,
    maxAge: CORS_MAX_AGE_SECONDS,
  });
  app.use(requireJsonBody);
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(forbidPrototypeKeys);
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(
    new ProblemDetailsFilter(app.get(ErrorReporter), app.get(ConstraintProblems)),
  );
  app.enableShutdownHooks();
  if (options.swaggerEnabled) {
    SwaggerModule.setup(OPENAPI_DOCS_PATH, app, () => buildOpenApiDocument(app));
  }
  return app;
};
