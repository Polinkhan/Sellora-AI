import { SITE_URL } from '@/lib/site/copy';

export const GET = () => new Response(`User-agent: *\nDisallow: /example/\nSitemap: ${SITE_URL}/sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain' } });
