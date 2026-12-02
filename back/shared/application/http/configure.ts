import type { NestExpressApplication } from '@nestjs/platform-express';

export const configureApp = (app: NestExpressApplication): NestExpressApplication => {
  app.disable('x-powered-by');
  app.enableShutdownHooks();
  return app;
};
