import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CategoryNav, ProductGrid } from '@/components/product-grid';
import { ShopFrame } from '@/components/shop-frame';
import { getProducts, getShop } from '@/lib/api';

type Props = { params: Promise<{ shop: string; slug: string }> };

async function load({ params }: Props) {
  const { shop: subdomain, slug } = await params;
  const [shop, all] = await Promise.all([getShop(subdomain), getProducts(subdomain)]);
  const category = shop?.categories.find((c) => c.slug === decodeURIComponent(slug));
  return { shop, category, products: all.filter((p) => p.category === category?.slug) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { shop, category, products } = await load(props);
  if (!shop || !category) return { title: 'Category not found' };
  const title = `${category.name} | ${shop.name}`;
  const image = products.find((p) => p.images[0])?.images[0];
  return { title, alternates: { canonical: `${shop.url}/c/${category.slug}` }, openGraph: { title, siteName: shop.name, images: image && [image.url] } };
}

export default async function CategoryPage(props: Props) {
  const { shop, category, products } = await load(props);
  if (!shop || !category) notFound();
  return (
    <ShopFrame shop={shop}>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl">{category.name}</h1>
        <CategoryNav shop={shop} current={category.slug} />
        <ProductGrid shop={shop} products={products} />
      </div>
    </ShopFrame>
  );
}
