export function GET(req: Request) {
  const base = `${req.headers.get('x-forwarded-proto') ?? 'http'}://${req.headers.get('host')}`;
  return new Response(`User-agent: *\nDisallow: /cart\nDisallow: /preview\nSitemap: ${base}/sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain' } });
}
