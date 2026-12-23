import { formatTaka, standardPage } from '@sellora/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Sections } from '@/components/sections';
import { ShopFrame } from '@/components/shop-frame';
import { getPage, getProduct, getShop } from '@/lib/api';

type Props = { params: Promise<{ shop: string; slug: string }> };

async function load({ params }: Props) {
  const { shop, slug } = await params;
  return Promise.all([getShop(shop), getProduct(shop, slug)]);
}

/** This is what Facebook and WhatsApp show when the link is shared. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { shop: subdomain, slug } = await props.params;
  const [[shop, product], { spec, images }] = await Promise.all([load(props), getPage(subdomain, slug)]);
  if (!shop || !product) return { title: 'Product not found' };
  const seo = spec?.seo;
  const title = seo?.title || `${product.name}, ${formatTaka(product.price, shop.language)}`;
  const description = seo?.description || product.description.slice(0, 160) || shop.name;
  const image = (seo?.imageId && images[seo.imageId]) || product.images[0];
  return {
    title: seo?.title || `${product.name} | ${shop.name}`,
    description,
    alternates: { canonical: `${shop.url}/p/${product.slug}` },
    openGraph: {
      title,
      description,
      siteName: shop.name,
      images: image && [{ url: image.url, width: image.width, height: image.height }],
    },
  };
}

export default async function ProductPage(props: Props) {
  const { shop: subdomain, slug } = await props.params;
  const [[shop, product], page] = await Promise.all([load(props), getPage(subdomain, slug)]);
  if (!shop || !product) notFound();
  return (
    <ShopFrame shop={shop} theme={page.spec?.theme}>
      <Sections
        spec={page.spec ?? standardPage('product', shop.language)}
        data={{ shop, products: [product], total: 1, product, images: page.images }}
      />
    </ShopFrame>
  );
}
