import type { INestApplication } from '@nestjs/common';
import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import cookieParser from 'cookie-parser';
import type { Request } from 'express';
import { shopScope } from './prisma/shop-scope';
import { config } from './config';

/** Shared setup for the real server and the e2e tests. */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('v1');
  app.use(cookieParser());
  app.use(shopScope);
  // The console sends its session cookie. Storefronts live on many subdomains and call
  // only /v1/public, without cookies.
  app.enableCors((req: Request, done: (err: Error | null, options: CorsOptions) => void) =>
    done(
      null,
      req.path.startsWith('/v1/public/')
        ? { origin: '*', credentials: false }
        : { origin: [config().CONSOLE_URL, config().ADMIN_URL], credentials: true },
    ),
  );
  app.enableShutdownHooks();
  return app;
}
