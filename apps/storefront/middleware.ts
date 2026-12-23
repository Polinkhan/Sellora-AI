import { NextResponse, type NextRequest } from 'next/server';
import { shopFromHost } from './lib/host';

const ROOT = process.env.STOREFRONT_ROOT_DOMAIN ?? 'localhost:3001';
const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';
const KEEP_MS = 60_000;
/** Shorter, so a new domain opens soon after the seller sees that it works. */
const KEEP_MISSING_MS = 10_000;

type Found = { subdomain: string; redirect: boolean } | null;
const known = new Map<string, { found: Found; until: number }>();

/** Which shop has this domain of its own. Remembered for a minute, because every request asks. */
async function shopWithDomain(host: string): Promise<Found> {
  const hit = known.get(host);
  if (hit && hit.until > Date.now()) return hit.found;
  const res = await fetch(`${API}/v1/public/domains/${encodeURIComponent(host)}`, { cache: 'no-store' }).catch(() => null);
  // The API is down. What we knew a moment ago is better than an error.
  if (!res || (!res.ok && res.status !== 404)) {
    if (hit) return hit.found;
    throw new Error(`Looking up ${host} failed`);
  }
  const found: Found = res.ok ? await res.json() : null;
  // Anyone can send any host, so the list must not grow for ever.
  if (known.size > 5000) known.clear();
  known.set(host, { found, until: Date.now() + (found ? KEEP_MS : KEEP_MISSING_MS) });
  return found;
}

/** Sends <shop>.<root>/path, or a shop's own domain, to the internal /s/<shop>/path route. */
export async function middleware(req: NextRequest) {
  const host = req.headers.get('host')?.toLowerCase() ?? '';
  const url = req.nextUrl.clone();
  const page = url.pathname === '/' ? '' : url.pathname;
  const shop = shopFromHost(host, ROOT);
  if (shop) {
    url.pathname = `/s/${shop}${page}`;
    return NextResponse.rewrite(url);
  }
  if (host === ROOT.toLowerCase() || host.endsWith(`.${ROOT.toLowerCase()}`)) {
    // The public website: /pricing is English, /bn/pricing is Bangla.
    if (!/^\/(robots\.txt|sitemap\.xml)$/.test(page)) url.pathname = `/site${/^\/(bn|example)(\/|$)/.test(page) ? '' : '/en'}${page}`;
    else url.pathname = `/site${page}`;
    return NextResponse.rewrite(url);
  }
  const own = await shopWithDomain(host.replace(/:\d+$/, ''));
  if (own?.redirect) {
    const secure = !/^localhost(:|$)/.test(ROOT);
    return NextResponse.redirect(`${secure ? 'https' : 'http'}://${own.subdomain}.${ROOT}${url.pathname}${url.search}`);
  }
  url.pathname = own ? `/s/${own.subdomain}${page}` : '/unknown-domain';
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico).*)'],
};
