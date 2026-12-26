'use client';

import { X } from 'lucide-react';
import { DISTRICTS, MAX_QUANTITY, deliveryCharge, takaToPaisa } from '@sellora/shared';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useRef, useState, type FormEvent } from 'react';
import { BackArrow, Button, Card, Empty, ErrorNote, Field, PageHeader, Skeleton, TakaInput, backClass, inputClass } from '@/components/ui';
import { ApiError, api, errorMessage, type IncompleteOrder, type OrderDetail, type Product, type ShopSettings } from '@/lib/api';
import { useShop, useShopData } from '@/lib/shop';
import { useT, placeName, formatTaka } from '@/lib/i18n';

type Line = { key: string; productId: string; variantId: string; quantity: number };
const emptyLine = (): Line => ({ key: crypto.randomUUID(), productId: '', variantId: '', quantity: 1 });

export default function NewOrderPage() {
  return (
    <Suspense>
      <NewOrder />
    </Suspense>
  );
}

function NewOrder() {
  const from = useSearchParams().get('from');
  return from ? <FromIncomplete id={from} /> : <OrderForm />;
}

/** Starts from what a buyer left in the storefront form. */
function FromIncomplete({ id }: { id: string }) {
  const t = useT();
  const { data, error } = useShopData<IncompleteOrder>(`/incomplete/${encodeURIComponent(id)}`);
  if (error) return <ErrorNote>{error}</ErrorNote>;
  return data ? <OrderForm start={data} /> : <Skeleton label={t('Loading…')} />;
}

function OrderForm({ start }: { start?: IncompleteOrder }) {
  const t = useT();
  const router = useRouter();
  const { shop } = useShop();
  const products = useShopData<Product[]>('/products?status=active');
  const settings = useShopData<ShopSettings>('/settings');
  const [lines, setLines] = useState<Line[]>(() =>
    start?.items.length
      ? start.items.map((i) => ({ ...emptyLine(), productId: i.productId, variantId: i.variantId ?? '', quantity: i.quantity }))
      : [emptyLine()],
  );
  const [form, setForm] = useState({ name: start?.name ?? '', phone: start?.phone ?? '', address: '', area: '', district: 'dhaka-city', note: '' });
  const [charge, setCharge] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const attempt = useRef({ content: '', key: '' });

  if (!products.data || !settings.data) {
    const failed = products.error || settings.error;
    return failed ? <ErrorNote>{failed}</ErrorNote> : <Skeleton label={t('Loading…')} />;
  }
  const catalog = products.data;
  if (!catalog.length) return <Empty title={t('Add a product first')} text={t('Orders are made from the products live in your shop.')} />;

  const find = (l: Line) => catalog.find((p) => p.id === l.productId);
  const unit = (l: Line) => find(l)?.variants.find((v) => v.id === l.variantId)?.price ?? find(l)?.price ?? 0;
  const subtotal = lines.reduce((n, l) => n + unit(l) * l.quantity, 0);
  const usual = deliveryCharge(settings.data, form.district, subtotal);
  const agreed = charge.trim() ? takaToPaisa(charge) : usual;
  const setLine = (key: string, change: Partial<Line>) => setLines(lines.map((l) => (l.key === key ? { ...l, ...change } : l)));
  const text = (field: keyof typeof form) => ({
    value: form[field],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [field]: e.target.value }),
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setError('');
    if (lines.some((l) => !l.productId || (find(l)?.variants.length && !l.variantId))) return setError('Choose a product and option on every line.');
    if (agreed === null) return setErrors({ deliveryCharge: 'Enter an amount in taka.' });
    const content = {
      ...form,
      items: lines.map((l) => ({ productId: l.productId, variantId: l.variantId || null, quantity: l.quantity })),
      ...(charge.trim() ? { deliveryCharge: agreed } : {}),
    };
    // The same order sent again keeps its key, so a retry can't create a second one.
    const json = JSON.stringify(content);
    if (attempt.current.content !== json) attempt.current = { content: json, key: crypto.randomUUID() };
    setBusy(true);
    try {
      const order = await api<OrderDetail>(`/shops/${shop.id}/orders`, {
        method: 'POST',
        body: JSON.stringify({ ...content, idempotencyKey: attempt.current.key }),
      });
      router.replace(`/orders/${order.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((f) => [f.field, f.message])));
      else setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <Link href="/orders" className={backClass}><BackArrow />{t('Back to orders')}</Link>
      <PageHeader title={t('Add order')} note={t('For orders you take by phone, Messenger or WhatsApp.')} />
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1.7fr_1fr] lg:items-start">
      <div className="flex min-w-0 flex-col gap-6">
      <Card title={t('Items')}>
        {lines.map((l) => (
          <div key={l.key} className="grid grid-cols-[1fr_88px_auto] items-center gap-2 sm:grid-cols-[2fr_1.2fr_88px_auto]">
            <select aria-label={t('Product')} className={`${inputClass} col-span-3 sm:col-span-1`} value={l.productId} onChange={(e) => setLine(l.key, { productId: e.target.value, variantId: '' })}>
              <option value="">{t('Choose a product')}</option>
              {catalog.map((p) => <option key={p.id} value={p.id}>{p.name}, {formatTaka(p.price)}</option>)}
            </select>
            <select aria-label={t('Option')} className={inputClass} disabled={!find(l)?.variants.length} value={l.variantId} onChange={(e) => setLine(l.key, { variantId: e.target.value })}>
              <option value="">{find(l)?.variants.length ? t('Choose an option') : t('No options')}</option>
              {find(l)?.variants.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
            <input aria-label={t('Quantity')} type="number" min={1} max={MAX_QUANTITY} className={inputClass} value={l.quantity || ''} onChange={(e) => setLine(l.key, { quantity: Number(e.target.value) })} required />
            <button type="button" aria-label={t('Remove line')} disabled={lines.length === 1} onClick={() => setLines(lines.filter((x) => x.key !== l.key))} className="flex size-11 items-center justify-center rounded-xl text-xl text-muted hover:text-danger disabled:opacity-30"><X aria-hidden size={17} /></button>
          </div>
        ))}
        <Button kind="secondary" className="self-start" onClick={() => setLines([...lines, emptyLine()])}>{t('Add another item')}</Button>
      </Card>
      <Card title={t('Buyer')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Name')} error={errors.name}><input className={inputClass} {...text('name')} required /></Field>
          <Field label={t('Mobile number')} error={errors.phone}><input type="tel" className={inputClass} placeholder="01XXXXXXXXX" {...text('phone')} required /></Field>
          <Field label={t('District')} error={errors.district}>
            <select className={inputClass} {...text('district')}>
              {DISTRICTS.map((d) => <option key={d.id} value={d.id}>{placeName(d.id)}</option>)}
            </select>
          </Field>
          <Field label={t('Area or thana')} error={errors.area}><input className={inputClass} {...text('area')} required /></Field>
        </div>
        <Field label={t('Address')} error={errors.address}><input className={inputClass} {...text('address')} required /></Field>
        <Field label={t('Note')} error={errors.note}><input className={inputClass} {...text('note')} /></Field>
      </Card>
      </div>
      <div className="flex flex-col gap-4 lg:sticky lg:top-6">
      <Card title={t('Total')}>
        <div>
          <Field label={t('Delivery charge')} hint={t('Usual charge: {amount}', { amount: usual ? formatTaka(usual) : t('free') })} error={errors.deliveryCharge}>
            <TakaInput value={charge} placeholder={String(usual / 100)} onChange={(e) => setCharge(e.target.value)} />
          </Field>
        </div>
        <div className="border-t border-line pt-4"><p className="text-sm text-muted">{t('Collect on delivery')}</p><p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">{formatTaka(subtotal + (agreed ?? 0))}</p></div>
      </Card>
      <Button type="submit" disabled={busy}>{busy ? t('Saving…') : t('Create order')}</Button>
      </div>
      </div>
    </form>
  );
}
