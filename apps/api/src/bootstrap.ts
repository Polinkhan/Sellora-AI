import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { config } from './config';

/** Shared setup for the real server and the e2e tests. */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('v1');
  app.use(cookieParser());
  app.enableCors({ origin: config().CONSOLE_URL, credentials: true });
  app.enableShutdownHooks();
  return app;
}
