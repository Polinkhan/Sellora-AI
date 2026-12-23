import { SITE_URL, sitePath } from '@/lib/site/copy';
import { ARTICLES } from '@/lib/site/help';

export function GET() {
  const paths = ['', '/pricing', '/help', '/terms', '/privacy', ...ARTICLES.map((a) => `/help/${a.slug}`)];
  const urls = (['en', 'bn'] as const).flatMap((lang) => paths.map((p) => `<url><loc>${SITE_URL}${sitePath(lang, p)}</loc></url>`));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
}
