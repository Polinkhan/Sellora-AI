import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

type PublicShop = { name: string; subdomain: string; category: string; language: string };

const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

async function getShop(subdomain: string): Promise<PublicShop | null> {
  const res = await fetch(`${API}/v1/public/shops/${encodeURIComponent(subdomain)}`, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Shop lookup failed with ${res.status}`);
  return res.json();
}

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await getShop((await params).shop);
  if (!shop) return { title: 'Shop not found' };
  return { title: shop.name, openGraph: { title: shop.name, description: `Shop ${shop.name} online, cash on delivery.` } };
}

/** Phase 0 storefront: proves the subdomain is live. Product pages arrive in Phase 1. */
export default async function ShopPage({ params }: Props) {
  const shop = await getShop((await params).shop);
  if (!shop) notFound();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center">
      <p className="text-sm font-semibold text-brand">Opening soon</p>
      <h1 className="mt-2 text-5xl font-bold tracking-tight text-ink">{shop.name}</h1>
      <p className="mt-4 max-w-md text-lg text-slate">
        Our online shop is getting ready. Products and ordering with cash on delivery are coming here.
      </p>
      <p className="mt-10 text-xs text-muted">Made with Sellora AI</p>
    </main>
  );
}
