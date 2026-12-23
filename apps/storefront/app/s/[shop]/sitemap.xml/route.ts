import { getProducts, getShop } from '@/lib/api';

/** Helps Google find a shop's products. */
export async function GET(req: Request, { params }: { params: Promise<{ shop: string }> }) {
  const { shop: subdomain } = await params;
  const [shop, products] = await Promise.all([getShop(subdomain), getProducts(subdomain)]);
  if (!shop) return new Response('Not found', { status: 404 });
  const base = `${req.headers.get('x-forwarded-proto') ?? 'http'}://${req.headers.get('host')}`;
  const paths = ['/', ...shop.categories.map((c) => `/c/${encodeURIComponent(c.slug)}`), ...products.map((p) => `/p/${encodeURIComponent(p.slug)}`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `<url><loc>${base}${p}</loc></url>`).join('\n')}\n</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
