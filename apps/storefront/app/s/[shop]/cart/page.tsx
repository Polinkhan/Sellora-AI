import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CartView } from '@/components/cart-view';
import { ShopFrame } from '@/components/shop-frame';
import { getProducts, getShop } from '@/lib/api';
import { textFor } from '@/lib/text';

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await getShop((await params).shop);
  return shop ? { title: `${textFor(shop.language).cart} | ${shop.name}`, robots: { index: false } } : { title: 'Shop not found' };
}

export default async function CartPage({ params }: Props) {
  const { shop: subdomain } = await params;
  const [shop, products] = await Promise.all([getShop(subdomain), getProducts(subdomain)]);
  if (!shop) notFound();
  return (
    <ShopFrame shop={shop}>
      <CartView shop={shop} products={products} />
    </ShopFrame>
  );
}
