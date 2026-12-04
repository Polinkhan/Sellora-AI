import { NextResponse, type NextRequest } from 'next/server';
import { shopFromHost } from './lib/host';

const ROOT = process.env.STOREFRONT_ROOT_DOMAIN ?? 'localhost:3001';

/** Sends <shop>.<root>/path to the internal /s/<shop>/path route. */
export function middleware(req: NextRequest) {
  const shop = shopFromHost(req.headers.get('host'), ROOT);
  const url = req.nextUrl.clone();
  url.pathname = shop ? `/s/${shop}${req.nextUrl.pathname === '/' ? '' : req.nextUrl.pathname}` : '/root-domain';
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|robots.txt).*)'],
};
