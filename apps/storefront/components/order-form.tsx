'use client';

import { formatTaka } from '@sellora/shared';
import { useEffect, useState } from 'react';
import type { Product, Shop } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { track } from '@/lib/pixel';
import { textFor } from '@/lib/text';
import { CheckoutForm, Problem } from './checkout-form';
import { Quantity } from './quantity';

/** Orders one product straight from its page, or puts it in the cart when the shop has several. */
export function OrderForm({ shop, product, title }: { shop: Shop; product: Product; title?: string }) {
  const lang = shop.language;
  const t = textFor(lang);
  const cart = useCart();
  const [variantId, setVariantId] = useState(product.variants.length === 1 ? product.variants[0]!.id : '');
  const [quantity, setQuantity] = useState(1);
  const [optionMissing, setOptionMissing] = useState(false);
  const [added, setAdded] = useState(false);

  // After the pixel, which starts in a later effect of the page around this one.
  useEffect(() => {
    const timer = setTimeout(() => track('ViewContent', { ids: [product.id], value: product.price }), 0);
    return () => clearTimeout(timer);
  }, [product.id, product.price]);

  if (product.maxQuantity < 1) {
    return <p id="order" className="rounded-2xl bg-paper p-6 text-lg font-semibold">{t.soldOut}</p>;
  }

  const variant = product.variants.find((v) => v.id === variantId);
  const max = variant?.maxQuantity ?? product.maxQuantity;
  const count = Math.min(quantity, Math.max(max, 1));
  const line = { productId: product.id, variantId: variant?.id ?? null, quantity: count };

  function ready() {
    const ok = !product.variants.length || !!variant;
    setOptionMissing(!ok);
    return ok;
  }

  return (
    <CheckoutForm
      shop={shop}
      lines={[line]}
      subtotal={(variant?.price ?? product.price) * count}
      title={title}
      ready={ready}
      onOptionMissing={() => setOptionMissing(true)}
    >
      {product.variants.length > 0 && (
        <fieldset>
          <legend className="text-[15px] font-medium">{t.option}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {product.variants.map((v) => (
              <label
                key={v.id}
                className={`flex min-h-12 items-center gap-2 rounded-button px-5 font-medium transition-[background-color,box-shadow] focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-brand ${
                  v.maxQuantity < 1 ? 'cursor-not-allowed text-muted line-through opacity-60' : 'cursor-pointer'
                } ${v.id === variantId ? 'bg-white shadow-[0_0_0_2px_var(--color-brand)]' : 'bg-field hover:bg-field-strong'}`}
              >
                <input
                  type="radio"
                  name="option"
                  className="sr-only"
                  disabled={v.maxQuantity < 1}
                  checked={v.id === variantId}
                  onChange={() => {
                    setVariantId(v.id);
                    setOptionMissing(false);
                    setAdded(false);
                  }}
                />
                {v.name}
                {v.price !== product.price && <span className="font-normal">{formatTaka(v.price, lang)}</span>}
              </label>
            ))}
          </div>
          {optionMissing && <Problem>{t.errors.option}</Problem>}
        </fieldset>
      )}

      <div className="flex items-center justify-between">
        <span className="text-[15px] font-medium">{t.quantity}</span>
        <Quantity value={count} max={max} language={lang} onChange={setQuantity} />
      </div>

      {shop.hasCart && (
        <div className="border-b border-line pb-5">
          <button
            type="button"
            data-live-only
            onClick={() => {
              if (!ready()) return;
              cart.add(line);
              track('AddToCart', { ids: [product.id], value: (variant?.price ?? product.price) * count });
              setAdded(true);
            }}
            className="h-13 w-full rounded-button bg-field font-semibold text-ink transition-colors hover:bg-field-strong"
          >
            {t.addToCart}
          </button>
          <p role="status" className="text-sm font-medium text-slate">
            {added && <span className="mt-2 block">{t.added} <a href="/cart" className="font-semibold text-brand hover:underline">{t.viewCart}</a></span>}
          </p>
        </div>
      )}
    </CheckoutForm>
  );
}
