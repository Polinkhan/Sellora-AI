'use client';

import { formatTaka } from '@sellora/shared';
import { useEffect, useState } from 'react';
import type { Product, ProductPage, Shop } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { textFor } from '@/lib/text';
import { CheckoutForm } from './checkout-form';
import { Quantity } from './quantity';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

/** The cart, matched against what the shop sells right now. */
export function CartView({ shop }: { shop: Shop }) {
  const lang = shop.language;
  const t = textFor(lang);
  const { lines, setQuantity, replace } = useCart();
  const [loaded, setLoaded] = useState(false);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [changed, setChanged] = useState(false);
  const [ordered, setOrdered] = useState(false);

  const items = lines.flatMap((line) => {
    const product = products?.find((p) => p.id === line.productId);
    const variant = product?.variants.find((v) => v.id === line.variantId);
    // Options may have been added to or removed from the product since.
    if (!product || (product.variants.length ? !variant : line.variantId)) return [];
    const max = variant?.maxQuantity ?? product.maxQuantity;
    if (max < 1) return [];
    return [{ line, product, variant, max, quantity: Math.min(line.quantity, max), price: variant?.price ?? product.price }];
  });

  // The saved cart is only known in the browser, from the second render on. Then the browser asks for its products.
  useEffect(() => setLoaded(true), []);
  useEffect(() => {
    if (!loaded) return;
    const ids = [...new Set(lines.map((l) => l.productId))];
    if (!ids.length) return setProducts([]);
    let here = true;
    setFailed(false);
    fetch(`${API}/v1/public/shops/${encodeURIComponent(shop.subdomain)}/products?ids=${ids.map(encodeURIComponent).join(',')}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const page = (await res.json()) as ProductPage;
        if (here) setProducts(page.products);
      })
      .catch(() => here && setFailed(true));
    return () => {
      here = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit or retry, not on every change the buyer makes
  }, [loaded, tries, shop.subdomain]);

  // Tidy it once when the page opens, and tell the buyer if something changed.
  useEffect(() => {
    if (!products) return;
    const tidy = items.map(({ line, quantity }) => ({ ...line, quantity }));
    if (JSON.stringify(tidy) !== JSON.stringify(lines)) {
      setChanged(true);
      replace(tidy);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, not on every change the buyer makes
  }, [products]);

  const subtotal = items.reduce((n, i) => n + i.price * i.quantity, 0);

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 sm:py-14">
      <h1 className="text-4xl font-semibold leading-tight tracking-[-0.03em] sm:text-5xl">{t.cart}</h1>
      {changed && !ordered && <p role="status" className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm font-medium">{t.cartChanged}</p>}
      {failed && (
        <div role="alert" className="py-16 text-center">
          <p className="text-lg">{t.loadFailed}</p>
          <button type="button" onClick={() => setTries(tries + 1)} className="mt-6 h-12 rounded-button bg-brand px-6 font-semibold text-white hover:bg-brand-dark">{t.tryAgain}</button>
        </div>
      )}
      {products && !items.length && !ordered && (
        <div className="py-16 text-center">
          <p className="text-xl font-semibold">{t.cartEmpty}</p>
          <p className="mt-2 text-slate">{t.cartEmptyText}</p>
          <a href="/" className="mt-6 inline-flex h-12 items-center rounded-button bg-brand px-6 font-semibold text-white hover:bg-brand-dark">{t.allProducts}</a>
        </div>
      )}
      {(items.length > 0 || ordered) && (
        <div className="mt-6 grid gap-8 md:grid-cols-2 md:gap-12">
          {!ordered && (
            <ul className="divide-y divide-line self-start border-y border-line">
              {items.map(({ line, product, variant, max, quantity, price }) => (
                <li key={`${product.id}:${variant?.id ?? ''}`} className="flex gap-4 py-4">
                  <a href={`/p/${product.slug}`} className="size-28 shrink-0 overflow-hidden rounded-xl bg-paper">
                    {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
                    {product.images[0] && <img src={product.images[0].thumbUrl} alt="" className="size-full object-cover" />}
                  </a>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-3">
                      <a href={`/p/${product.slug}`} className="font-semibold hover:underline">{product.name}</a>
                      <span className="font-semibold tabular-nums">{formatTaka(price * quantity, lang)}</span>
                    </div>
                    {variant && <p className="text-sm text-muted">{variant.name}</p>}
                    <div className="mt-2 flex items-center justify-between">
                      <Quantity value={quantity} max={max} language={lang} onChange={(n) => setQuantity(line, n)} />
                      <button type="button" onClick={() => setQuantity(line, 0)} className="h-11 text-sm font-semibold text-slate hover:text-danger">{t.remove}</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <CheckoutForm
            shop={shop}
            lines={items.map(({ line, quantity }) => ({ ...line, quantity }))}
            subtotal={subtotal}
            onPlaced={() => {
              setOrdered(true);
              replace([]);
            }}
          />
        </div>
      )}
    </div>
  );
}
