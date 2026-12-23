import { formatTaka } from '@sellora/shared';
import type { Product, Shop } from '@/lib/api';
import { textFor } from '@/lib/text';
import { Gallery } from './gallery';
import { OrderBar } from './order-bar';
import { OrderForm } from './order-form';

/** One product with its order form. Also the home page of a shop with a single product. */
export function ProductView({ shop, product }: { shop: Shop; product: Product }) {
  const t = textFor(shop.language);
  return (
    <div className="grid gap-8 md:grid-cols-2 md:gap-12">
      <div className="md:sticky md:top-6 md:self-start">
        <Gallery images={product.images} name={product.name} photoLabel={t.photo} />
      </div>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{product.name}</h1>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3 tabular-nums">
            <span className="text-2xl font-bold text-brand">{formatTaka(product.price, shop.language)}</span>
            {product.comparePrice && <s className="text-lg text-muted">{formatTaka(product.comparePrice, shop.language)}</s>}
            <span className="text-sm font-medium text-slate">{t.cod}</span>
          </p>
        </div>
        {product.description && <p className="whitespace-pre-line leading-relaxed text-slate">{product.description}</p>}
        <OrderForm shop={shop} product={product} />
      </div>
      {product.maxQuantity > 0 && <OrderBar label={t.orderNow} />}
    </div>
  );
}
