import { standardPage } from '@sellora/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Sections } from '@/components/sections';
import { ShopFrame } from '@/components/shop-frame';
import { getPage, getProducts, getShop } from '@/lib/api';
import { textFor } from '@/lib/text';

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shop: subdomain } = await params;
  const [shop, { products }, { spec, images }] = await Promise.all([getShop(subdomain), getProducts(subdomain), getPage(subdomain)]);
  if (!shop) return { title: 'Shop not found' };
  const image = (spec?.seo?.imageId && images[spec.seo.imageId]) || products.find((p) => p.images[0])?.images[0];
  const title = spec?.seo?.title || shop.name;
  const description = spec?.seo?.description || shop.about || `${shop.name}, ${textFor(shop.language).cod}`;
  return { title, description, alternates: { canonical: `${shop.url}/` }, openGraph: { title, description, siteName: shop.name, images: image && [image.url] } };
}

export default async function ShopPage({ params }: Props) {
  const { shop: subdomain } = await params;
  const [shop, { products, total }, home] = await Promise.all([getShop(subdomain), getProducts(subdomain), getPage(subdomain)]);
  if (!shop) notFound();
  const t = textFor(shop.language);

  if (!products.length) {
    return (
      <ShopFrame shop={shop}>
        <div className="flex flex-col items-center px-4 py-24 text-center">
          <h1 className="text-4xl font-semibold tracking-[-0.03em]">{t.openingSoon}</h1>
          <p className="mt-4 max-w-md text-lg text-slate">{t.openingText}</p>
        </div>
      </ShopFrame>
    );
  }

  // A shop with one product and no home page of its own opens straight on that product.
  const only = total === 1 && !home.spec ? products[0]! : null;
  const page = only ? await getPage(subdomain, only.slug) : home;
  return (
    <ShopFrame shop={shop} theme={page.spec?.theme}>
      <Sections
        spec={page.spec ?? standardPage(only ? 'product' : 'home', shop.language)}
        data={{ shop, products, total, product: only, images: page.images }}
      />
    </ShopFrame>
  );
}
