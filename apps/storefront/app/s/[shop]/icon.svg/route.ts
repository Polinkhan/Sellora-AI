import { DEFAULT_THEME, PALETTES } from '@sellora/shared';
import { getShop } from '@/lib/api';

const ESCAPED: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** The picture in the browser tab: the first letter of the shop, in the shop's colour. */
export async function GET(_: Request, { params }: { params: Promise<{ shop: string }> }) {
  const shop = await getShop((await params).shop);
  // A Bangla letter keeps its vowel sign.
  const letter = [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment((shop?.name ?? '').trim())][0]?.segment.toUpperCase() ?? '';
  const { accent } = PALETTES[(shop?.theme ?? DEFAULT_THEME).palette];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${accent}"/><text x="32" y="33" fill="#fff" font-family="system-ui, sans-serif" font-size="36" font-weight="600" text-anchor="middle" dominant-baseline="central">${letter.replace(/[&<>"']/g, (c) => ESCAPED[c]!)}</text></svg>`;
  return new Response(svg, { status: shop ? 200 : 404, headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600' } });
}
