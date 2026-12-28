import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ShopFrame } from '@/components/shop-frame';
import { TrackOrder } from '@/components/track-order';
import { getShop } from '@/lib/api';
import { textFor } from '@/lib/text';

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await getShop((await params).shop);
  return { title: shop ? `${textFor(shop.language).trackTitle} | ${shop.name}` : 'Shop not found', robots: { index: false } };
}

export default async function TrackPage({ params }: Props) {
  const shop = await getShop((await params).shop);
  if (!shop) notFound();
  return <ShopFrame shop={shop}><TrackOrder shop={shop} /></ShopFrame>;
}
