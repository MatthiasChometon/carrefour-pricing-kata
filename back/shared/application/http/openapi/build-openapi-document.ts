import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

export const buildOpenApiDocument = (app: INestApplication): OpenAPIObject =>
  SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('OnePrice API')
      .setDescription(
        'Pricing rules management and effectiveness reporting. Errors are RFC 9457 ' +
          '`application/problem+json`. Get a token from `POST /auth/token`, then send it as ' +
          '`Authorization: Bearer <token>`.',
      )
      .setVersion('0.1.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
      // Every route is private unless `@Public()` opts it out, which mirrors the global JwtGuard.
      .addSecurityRequirements('bearer')
      .build(),
  );
