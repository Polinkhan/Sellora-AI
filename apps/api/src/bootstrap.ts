import type { INestApplication } from '@nestjs/common';
import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { shopScope } from './prisma/shop-scope';
import { ADMIN_COOKIE, SESSION_COOKIE, config } from './config';

/** Everything here is data for programs, so no page may frame it or run scripts from it. */
function headers(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (config().NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
}

/**
 * Shops live beside the console under one domain, so the browser would send the session cookie along from
 * there too. Changes made with a session must come from our own two sites.
 */
function ownSitesOnly(req: Request, res: Response, next: NextFunction) {
  const { origin } = req.headers;
  const reads = req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS';
  if (reads || !origin || !(req.cookies?.[SESSION_COOKIE] || req.cookies?.[ADMIN_COOKIE]) || /^\/v1\/(public|webhooks)\//.test(req.path) || [config().CONSOLE_URL, config().ADMIN_URL].includes(origin)) return next();
  // The payment company's page sends the seller back with a form.
  if (/^\/v1\/billing\//.test(req.path)) return next();
  res.status(403).json({ error: 'wrong_site', message: 'This request came from another site.' });
}

/** Shared setup for the real server and the e2e tests. */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('v1');
  const http = app.getHttpAdapter().getInstance();
  http.disable('x-powered-by');
  http.set('trust proxy', config().TRUST_PROXY);
  app.use(headers);
  app.use(cookieParser());
  app.use(ownSitesOnly);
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
