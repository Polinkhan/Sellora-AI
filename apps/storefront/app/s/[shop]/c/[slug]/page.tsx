import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CategoryNav, Pager, ProductGrid } from '@/components/product-grid';
import { ShopFrame } from '@/components/shop-frame';
import { getProducts, getShop } from '@/lib/api';

type Props = { params: Promise<{ shop: string; slug: string }>; searchParams: Promise<{ page?: string }> };

async function load({ params, searchParams }: Props) {
  const { shop: subdomain, slug: raw } = await params;
  const slug = decodeURIComponent(raw);
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1);
  const [shop, { products, pages }] = await Promise.all([getShop(subdomain), getProducts(subdomain, String(new URLSearchParams({ category: slug, page: String(page) })))]);
  return { shop, category: shop?.categories.find((c) => c.slug === slug), products, page, pages };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { shop, category, products } = await load(props);
  if (!shop || !category) return { title: 'Category not found' };
  const title = `${category.name} | ${shop.name}`;
  const image = products.find((p) => p.images[0])?.images[0];
  return { title, alternates: { canonical: `${shop.url}/c/${category.slug}` }, openGraph: { title, siteName: shop.name, images: image && [image.url] } };
}

export default async function CategoryPage(props: Props) {
  const { shop, category, products, page, pages } = await load(props);
  if (!shop || !category) notFound();
  return (
    <ShopFrame shop={shop}>
      <div className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6 sm:py-16">
        <h1 className="mb-8 text-[2.75rem] font-semibold leading-[1.05] tracking-[-0.045em] sm:text-[4rem] lang-bn:leading-[1.25]">{category.name}</h1>
        <CategoryNav shop={shop} current={category.slug} />
        <ProductGrid shop={shop} products={products} />
        <Pager shop={shop} path={`/c/${encodeURIComponent(category.slug)}`} page={page} pages={pages} />
      </div>
    </ShopFrame>
  );
}
