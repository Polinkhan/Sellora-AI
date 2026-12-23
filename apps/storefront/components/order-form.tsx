'use client';

import { DISTRICTS, deliveryCharge, formatTaka, normalizeBdPhone } from '@sellora/shared';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Product, Shop } from '@/lib/api';
import { textFor, type Text } from '@/lib/text';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const input = 'h-12 w-full rounded-xl border border-line bg-white px-3.5 text-base font-normal outline-none focus:border-brand aria-invalid:border-danger';

type Details = { name: string; phone: string; district: string; area: string; address: string; note: string };
type ErrorKey = keyof Text['errors'];
type Placed = { number: number; subtotal: number; deliveryCharge: number; total: number };

export function OrderForm({ shop, product }: { shop: Shop; product: Product }) {
  const lang = shop.language;
  const t = textFor(lang);
  const [variantId, setVariantId] = useState(product.variants.length === 1 ? product.variants[0]!.id : '');
  const [quantity, setQuantity] = useState(1);
  const [details, setDetails] = useState<Details>({ name: '', phone: '', district: '', area: '', address: '', note: '' });
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, true>>>({});
  const [failure, setFailure] = useState<ErrorKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const attempt = useRef({ content: '', key: '' });
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (placed) doneRef.current?.focus();
  }, [placed]);

  const variant = product.variants.find((v) => v.id === variantId);
  const max = variant?.maxQuantity ?? product.maxQuantity;
  const count = Math.min(quantity, Math.max(max, 1));
  const subtotal = (variant?.price ?? product.price) * count;
  const delivery = details.district ? deliveryCharge(shop.delivery, details.district, subtotal) : null;
  const digits = (n: number) => n.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en', { useGrouping: false });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Partial<Record<ErrorKey, true>> = {};
    if (product.variants.length && !variant) found.option = true;
    if (details.name.trim().length < 2) found.name = true;
    if (!normalizeBdPhone(details.phone)) found.phone = true;
    if (!details.district) found.district = true;
    if (details.area.trim().length < 2) found.area = true;
    if (details.address.trim().length < 5) found.address = true;
    setErrors(found);
    setFailure(null);
    const first = Object.keys(found)[0];
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }

    // The same details sent again keep the same key, so a retry after a dropped
    // connection can't create a second order.
    const order = { ...details, items: [{ productId: product.id, variantId: variantId || null, quantity: count }] };
    const content = JSON.stringify(order);
    if (attempt.current.content !== content) attempt.current = { content, key: crypto.randomUUID() };

    setBusy(true);
    try {
      const res = await fetch(`${API}/v1/public/shops/${encodeURIComponent(shop.subdomain)}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...order, idempotencyKey: attempt.current.key }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) return setPlaced(body);
      if (res.status === 429) return setFailure('busy');
      if (body.error === 'choose_option') return setErrors({ option: true });
      const fields: string[] = (body.fields ?? []).map((f: { field: string }) => f.field).filter((f: string) => f in t.errors);
      if (fields.length) return setErrors(Object.fromEntries(fields.map((f) => [f, true])));
      setFailure(body.error in t.errors ? body.error : 'network');
    } catch {
      setFailure('network');
    } finally {
      setBusy(false);
    }
  }

  if (placed) {
    return (
      <section id="order" className="rounded-2xl bg-brand-tint p-6">
        <h2 ref={doneRef} tabIndex={-1} className="text-xl font-bold outline-none">{t.thanks}</h2>
        <p className="mt-2 text-slate">{t.thanksText}</p>
        <dl className="mt-5 grid grid-cols-[1fr_auto] gap-y-2 tabular-nums">
          <dt>{t.orderNumber}</dt><dd className="text-right font-bold">{digits(placed.number)}</dd>
          <dt>{t.delivery}</dt><dd className="text-right">{placed.deliveryCharge ? formatTaka(placed.deliveryCharge, lang) : t.free}</dd>
          <dt className="font-bold">{t.total}</dt><dd className="text-right font-bold">{formatTaka(placed.total, lang)}</dd>
        </dl>
        <a href="/" className="mt-6 inline-block font-semibold text-brand hover:underline">{t.backToShop}</a>
      </section>
    );
  }

  if (product.maxQuantity < 1) {
    return <p id="order" className="rounded-2xl bg-paper p-6 text-lg font-bold">{t.soldOut}</p>;
  }

  const field = (key: keyof Details) => ({
    name: key,
    value: details[key],
    'aria-invalid': errors[key] ?? undefined,
    onChange: (e: { target: { value: string } }) => {
      setDetails({ ...details, [key]: e.target.value });
      setErrors({ ...errors, [key]: undefined });
    },
  });

  return (
    <form id="order" ref={formRef} onSubmit={submit} noValidate className="flex scroll-mt-4 flex-col gap-4 rounded-2xl border border-line p-5 sm:p-6">
      <div>
        <h2 className="text-xl font-bold">{t.orderTitle}</h2>
        <p className="mt-1 text-sm text-slate">{t.orderText}</p>
      </div>

      {product.variants.length > 0 && (
        <fieldset>
          <legend className="text-sm font-semibold">{t.option}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {product.variants.map((v) => (
              <label
                key={v.id}
                className={`flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-brand ${
                  v.maxQuantity < 1 ? 'cursor-not-allowed border-line text-muted line-through' : 'cursor-pointer'
                } ${v.id === variantId ? 'border-brand bg-brand-tint text-brand' : 'border-line'}`}
              >
                <input type="radio" name="option" className="sr-only" disabled={v.maxQuantity < 1} checked={v.id === variantId} onChange={() => {
                    setVariantId(v.id);
                    setErrors({ ...errors, option: undefined });
                  }} />
                {v.name}
                {v.price !== product.price && <span className="font-normal">{formatTaka(v.price, lang)}</span>}
              </label>
            ))}
          </div>
          {errors.option && <Problem>{t.errors.option}</Problem>}
        </fieldset>
      )}

      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{t.quantity}</span>
        <div className="flex items-center rounded-xl border border-line">
          <button type="button" aria-label={t.less} disabled={count <= 1} onClick={() => setQuantity(count - 1)} className="size-11 text-xl disabled:text-line">−</button>
          <span aria-live="polite" className="w-8 text-center font-semibold tabular-nums">{digits(count)}</span>
          <button type="button" aria-label={t.more} disabled={count >= max} onClick={() => setQuantity(count + 1)} className="size-11 text-xl disabled:text-line">+</button>
        </div>
      </div>

      <Label text={t.name} error={errors.name && t.errors.name}><input className={input} autoComplete="name" maxLength={80} {...field('name')} /></Label>
      <Label text={t.phone} error={errors.phone && t.errors.phone}><input className={input} type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" maxLength={20} {...field('phone')} /></Label>
      <div className="grid gap-4 sm:grid-cols-2">
        <Label text={t.district} error={errors.district && t.errors.district}>
          <select className={input} {...field('district')}>
            <option value="">{t.chooseDistrict}</option>
            {DISTRICTS.map((d) => <option key={d.id} value={d.id}>{d[lang]}</option>)}
          </select>
        </Label>
        <Label text={t.area} error={errors.area && t.errors.area}><input className={input} maxLength={80} {...field('area')} /></Label>
      </div>
      <Label text={t.address} error={errors.address && t.errors.address}><input className={input} autoComplete="street-address" maxLength={300} {...field('address')} /></Label>
      <Label text={t.note} error={errors.note && t.errors.note}><input className={input} maxLength={500} {...field('note')} /></Label>

      <dl className="grid grid-cols-[1fr_auto] gap-y-2 border-t border-line pt-4 text-sm tabular-nums">
        <dt className="text-slate">{t.subtotal}</dt><dd className="text-right">{formatTaka(subtotal, lang)}</dd>
        <dt className="text-slate">{t.delivery}</dt>
        <dd className="text-right">{delivery === null ? <span className="text-muted">{t.afterDistrict}</span> : delivery ? formatTaka(delivery, lang) : t.free}</dd>
        <dt className="text-base font-bold">{t.total}</dt><dd className="text-right text-base font-bold">{formatTaka(subtotal + (delivery ?? 0), lang)}</dd>
      </dl>

      {failure && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger">{t.errors[failure]}</p>}
      <button type="submit" disabled={busy} className="h-14 rounded-xl bg-brand text-lg font-bold text-white hover:bg-brand-dark disabled:opacity-60">
        {busy ? t.placing : t.place}
      </button>
    </form>
  );
}

function Label({ text, error, children }: { text: string; error?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      {text}
      {children}
      {error && <Problem>{error}</Problem>}
    </label>
  );
}

function Problem({ children }: { children: ReactNode }) {
  return <span className="mt-1 block text-sm font-medium text-danger">{children}</span>;
}
