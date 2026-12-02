import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import express from 'express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { clientIpMiddleware } from './client-ip/client-ip.middleware.ts';
import { createIpRangeMatcher } from './client-ip/ip-ranges/create-ip-range-matcher.ts';
import { createTrustedProxyMatcher } from './client-ip/trusted-proxies/create-trusted-proxy-matcher.ts';
import { ErrorReporter } from './error-reporting/error-reporter.ts';
import type { HttpOptions } from './http-options.type.ts';
import { buildOpenApiDocument } from './openapi/build-openapi-document.ts';
import { OPENAPI_DOCS_PATH } from './openapi/openapi.constants.ts';
import { ProblemDetailsFilter } from './problem-details/problem-details.filter.ts';
import {
  CORS_ALLOWED_HEADERS,
  CORS_EXPOSED_HEADERS,
  CORS_MAX_AGE_SECONDS,
  JSON_BODY_LIMIT,
} from './security/http-security.constants.ts';
import { noStore } from './security/no-store.middleware.ts';
import { createValidationPipe } from './validation/validation.pipe.ts';

/**
 * The whole HTTP edge, shared by `main.ts` and the e2e tests so they exercise the same app. The
 * app is created with `bodyParser: false`: the only parser is the JSON one below (no urlencoded).
 */
export const configureApp = (
  app: NestExpressApplication,
  options: HttpOptions,
): NestExpressApplication => {
  app.useLogger(app.get(Logger));
  app.disable('x-powered-by');
  const isCloudflarePeer =
    options.cloudflareIpRanges === undefined
      ? undefined
      : createIpRangeMatcher(options.cloudflareIpRanges);
  const isTrustedProxy = createTrustedProxyMatcher(options.trustedProxyRanges, isCloudflarePeer);
  app.set('trust proxy', isTrustedProxy ?? options.trustProxy);
  app.use(clientIpMiddleware({ isCloudflarePeer, isTrustedProxy }));
  app.use(helmet());
  app.use(noStore);
  app.enableCors({
    origin: [...options.corsOrigins],
    allowedHeaders: CORS_ALLOWED_HEADERS,
    exposedHeaders: CORS_EXPOSED_HEADERS,
    maxAge: CORS_MAX_AGE_SECONDS,
  });
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new ProblemDetailsFilter(app.get(ErrorReporter)));
  app.enableShutdownHooks();
  if (options.swaggerEnabled) {
    SwaggerModule.setup(OPENAPI_DOCS_PATH, app, () => buildOpenApiDocument(app));
  }
  return app;
};
