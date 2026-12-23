import { formatTaka } from '@sellora/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductView } from '@/components/product-view';
import { ShopFrame } from '@/components/shop-frame';
import { getProducts, getShop } from '@/lib/api';
import { textFor } from '@/lib/text';

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shop: subdomain } = await params;
  const [shop, products] = await Promise.all([getShop(subdomain), getProducts(subdomain)]);
  if (!shop) return { title: 'Shop not found' };
  const image = products.find((p) => p.images[0])?.images[0];
  const description = `${shop.name}, ${textFor(shop.language).cod}`;
  return { title: shop.name, description, openGraph: { title: shop.name, description, images: image && [image.url] } };
}

/** A shop with one product opens straight on that product. */
export default async function ShopPage({ params }: Props) {
  const { shop: subdomain } = await params;
  const [shop, products] = await Promise.all([getShop(subdomain), getProducts(subdomain)]);
  if (!shop) notFound();
  const t = textFor(shop.language);

  if (!products.length) {
    return (
      <ShopFrame shop={shop}>
        <div className="flex flex-col items-center py-24 text-center">
          <h1 className="text-4xl font-bold tracking-tight">{t.openingSoon}</h1>
          <p className="mt-4 max-w-md text-lg text-slate">{t.openingText}</p>
        </div>
      </ShopFrame>
    );
  }

  return (
    <ShopFrame shop={shop}>
      {products.length === 1 ? (
        <ProductView shop={shop} product={products[0]!} />
      ) : (
        <>
          <h1 className="text-2xl font-bold tracking-tight">{t.allProducts}</h1>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <li key={p.id}>
                <a href={`/p/${p.slug}`} className="group block">
                  <span className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-paper text-5xl font-bold text-line">
                    {p.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element -- already resized by the API
                      <img src={p.images[0].thumbUrl} alt="" loading="lazy" className="size-full object-cover" />
                    ) : (
                      p.name[0]
                    )}
                  </span>
                  <span className="mt-3 line-clamp-2 block font-semibold group-hover:underline">{p.name}</span>
                  <span className="mt-1 flex flex-wrap gap-x-2 tabular-nums">
                    <span className="font-bold text-brand">{formatTaka(p.price, shop.language)}</span>
                    {p.comparePrice && <s className="text-muted">{formatTaka(p.comparePrice, shop.language)}</s>}
                    {p.maxQuantity < 1 && <span className="text-sm font-medium text-danger">{t.soldOut}</span>}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </ShopFrame>
  );
}
