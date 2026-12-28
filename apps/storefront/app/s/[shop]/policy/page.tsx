import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ShopFrame } from '@/components/shop-frame';
import { getShop } from '@/lib/api';
import { textFor } from '@/lib/text';

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await getShop((await params).shop);
  return { title: shop ? `${textFor(shop.language).returns} | ${shop.name}` : 'Shop not found' };
}

export default async function PolicyPage({ params }: Props) {
  const shop = await getShop((await params).shop);
  if (!shop?.returnPolicy) notFound();
  return (
    <ShopFrame shop={shop}>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-3xl font-semibold tracking-[-0.03em]">{textFor(shop.language).returns}</h1>
        <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-slate">{shop.returnPolicy}</p>
      </div>
    </ShopFrame>
  );
}
