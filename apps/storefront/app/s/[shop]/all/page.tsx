import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CategoryNav, Pager, ProductGrid } from '@/components/product-grid';
import { ShopFrame } from '@/components/shop-frame';
import { getProducts, getShop } from '@/lib/api';
import { textFor } from '@/lib/text';

type Props = { params: Promise<{ shop: string }>; searchParams: Promise<{ q?: string | string[]; page?: string }> };

async function load({ params, searchParams }: Props) {
  const { shop: subdomain } = await params;
  const { q: words, page: n } = await searchParams;
  const q = (typeof words === 'string' ? words : '').trim().slice(0, 60);
  const page = Math.max(1, Math.trunc(Number(n)) || 1);
  const [shop, found] = await Promise.all([getShop(subdomain), getProducts(subdomain, String(new URLSearchParams({ q, page: String(page) })))]);
  return { shop, q, page, ...found };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { shop, q } = await load(props);
  if (!shop) return { title: 'Shop not found' };
  // Search engines need the list, not every search somebody made.
  return { title: `${textFor(shop.language).allProducts} | ${shop.name}`, alternates: { canonical: `${shop.url}/all` }, ...(q ? { robots: { index: false } } : {}) };
}

/** Every product with search, for shops with more than fit on the home page. */
export default async function AllPage(props: Props) {
  const { shop, q, page, pages, products } = await load(props);
  if (!shop) notFound();
  const t = textFor(shop.language);
  return (
    <ShopFrame shop={shop}>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl">{t.allProducts}</h1>
        <form action="/all" role="search" className="mb-6 flex max-w-lg gap-2">
          <input key={q} name="q" type="search" defaultValue={q} maxLength={60} aria-label={t.searchLabel} placeholder={t.searchLabel} className="h-12 min-w-0 flex-1 rounded-xl border border-line px-4" />
          <button type="submit" className="h-12 rounded-xl bg-brand px-5 font-bold text-white hover:bg-brand-dark">{t.search}</button>
        </form>
        <CategoryNav shop={shop} />
        {products.length ? <ProductGrid shop={shop} products={products} /> : <p className="py-12 text-lg text-slate">{q ? t.noMatch.replace('{q}', q) : t.openingSoon}</p>}
        <Pager shop={shop} path={q ? `/all?${new URLSearchParams({ q })}` : '/all'} page={page} pages={pages} />
      </div>
    </ShopFrame>
  );
}
