'use client';

import { Minus, Plus, X } from 'lucide-react';
import { DISTRICTS, MAX_QUANTITY, deliveryCharge, takaToPaisa } from '@sellora/shared';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useRef, useState, type FormEvent } from 'react';
import { BackArrow, Button, Card, Empty, ErrorNote, Field, PageHeader, Skeleton, SearchInput, TakaInput, Thumb, backClass, inputClass } from '@/components/ui';
import { ApiError, api, errorMessage, type IncompleteOrder, type OrderDetail, type Product, type ShopSettings } from '@/lib/api';
import { useShop, useShopData } from '@/lib/shop';
import { useT, placeName, formatTaka } from '@/lib/i18n';

type Line = { key: string; productId: string; variantId: string; quantity: number };
const emptyLine = (): Line => ({ key: crypto.randomUUID(), productId: '', variantId: '', quantity: 1 });
const step = 'grid size-9 place-items-center rounded-full transition-colors hover:bg-surface disabled:opacity-30';

/** The catalogue as pictures, because sellers know their products by sight. */
function Picker({ products, onPick }: { products: Product[]; onPick: (p: Product) => void }) {
  const t = useT();
  const [search, setSearch] = useState('');
  const word = search.trim().toLowerCase();
  const found = products.filter((p) => !word || p.name.toLowerCase().includes(word));
  return (
    <div className="flex flex-col gap-4">
      <SearchInput label={t('Search products')} value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (word && found[0]) { onPick(found[0]); setSearch(''); } } }} />
      <ul className="-mx-2 grid max-h-80 grid-cols-3 gap-1 overflow-y-auto sm:grid-cols-5">
        {found.slice(0, 60).map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onPick(p)} aria-label={t('Add {name}', { name: p.name })} className="flex w-full flex-col gap-2 rounded-2xl p-2 text-left transition-colors hover:bg-field">
              <Thumb src={p.images[0]?.thumbUrl} className="aspect-square w-full rounded-xl" />
              <span className="w-full">
                <span className="block truncate text-sm font-medium">{p.name}</span>
                <span className="block text-sm text-muted">{formatTaka(p.price)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!found.length && <p className="text-[15px] text-muted">{t('No product matches this.')}</p>}
    </div>
  );
}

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
      : [],
  );
  const [form, setForm] = useState({ name: start?.name ?? '', phone: start?.phone ?? '', address: '', area: '', district: 'dhaka-city', note: '' });
  const [charge, setCharge] = useState('');
  const [off, setOff] = useState('');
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
  const discount = off.trim() ? takaToPaisa(off) : 0;
  const setLine = (key: string, change: Partial<Line>) => setLines(lines.map((l) => (l.key === key ? { ...l, ...change } : l)));
  /** One more of a line that is there already, or a new line with the only option chosen. */
  const pick = (p: Product) => {
    const same = lines.find((l) => l.productId === p.id && !p.variants.length);
    if (same) return setLine(same.key, { quantity: Math.min(MAX_QUANTITY, same.quantity + 1) });
    setLines([...lines, { ...emptyLine(), productId: p.id, variantId: p.variants.length === 1 ? p.variants[0]!.id : '' }]);
  };
  const text = (field: keyof typeof form) => ({
    value: form[field],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [field]: e.target.value }),
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setError('');
    if (!lines.length) return setError('Choose what the buyer ordered first.');
    if (lines.some((l) => !l.productId || (find(l)?.variants.length && !l.variantId))) return setError('Choose a product and option on every line.');
    if (agreed === null) return setErrors({ deliveryCharge: 'Enter an amount in taka.' });
    if (discount === null) return setErrors({ discount: 'Enter an amount in taka.' });
    const content = {
      ...form,
      items: lines.map((l) => ({ productId: l.productId, variantId: l.variantId || null, quantity: l.quantity })),
      ...(charge.trim() ? { deliveryCharge: agreed } : {}),
      ...(discount ? { discount } : {}),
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
    <form onSubmit={submit} className="flex flex-col gap-5">
      <Link href="/orders" className={backClass}><BackArrow />{t('Back to orders')}</Link>
      <PageHeader title={t('Add order')} note={t('For orders you take by phone, Messenger or WhatsApp.')} />
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[1.7fr_1fr] lg:items-start">
      <div className="flex min-w-0 flex-col gap-5">
      <Card title={t('Items')}>
        {lines.length > 0 && (
          <ul className="flex flex-col gap-1">
            {lines.map((l) => {
              const p = find(l);
              return (
                <li key={l.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-1.5">
                  <Thumb src={p?.images[0]?.thumbUrl} className="size-16 rounded-2xl" />
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="truncate text-[17px] font-medium tracking-[-0.01em]">{p?.name ?? t('No longer on sale')}</p>
                    {p?.variants.length ? (
                      <select aria-label={t('Option')} className="-ml-3 h-9 cursor-pointer rounded-full bg-transparent pl-3 text-[15px] text-muted outline-none hover:bg-field focus-visible:outline-3" value={l.variantId} onChange={(e) => setLine(l.key, { variantId: e.target.value })}>
                        <option value="">{t('Choose an option')}</option>
                        {p.variants.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                      </select>
                    ) : <p className="text-[15px] text-muted">{formatTaka(unit(l))}</p>}
                  </div>
                  <div className="flex items-center rounded-full bg-field p-1">
                    <button type="button" aria-label={l.quantity > 1 ? t('One less') : t('Remove line')} onClick={() => (l.quantity > 1 ? setLine(l.key, { quantity: l.quantity - 1 }) : setLines(lines.filter((x) => x.key !== l.key)))} className={step}>{l.quantity > 1 ? <Minus aria-hidden size={16} /> : <X aria-hidden size={16} />}</button>
                    <span aria-live="polite" className="w-8 text-center text-[15px] font-medium tabular-nums">{l.quantity}</span>
                    <button type="button" aria-label={t('One more')} disabled={l.quantity >= MAX_QUANTITY} onClick={() => setLine(l.key, { quantity: l.quantity + 1 })} className={step}><Plus aria-hidden size={16} /></button>
                  </div>
                  <span className="w-20 text-right text-[17px] tabular-nums">{formatTaka(unit(l) * l.quantity)}</span>
                </li>
              );
            })}
          </ul>
        )}
        <Picker products={catalog} onPick={pick} />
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
      <div className="flex flex-col gap-5 lg:sticky lg:top-20">
      <Card title={t('Total')}>
        <div className="flex flex-col gap-4">
          <Field label={t('Delivery charge')} hint={t('Usual charge: {amount}', { amount: usual ? formatTaka(usual) : t('free') })} error={errors.deliveryCharge}>
            <TakaInput value={charge} placeholder={String(usual / 100)} onChange={(e) => setCharge(e.target.value)} />
          </Field>
          <Field label={t('Discount')} hint={t('Optional. Taken off the total.')} error={errors.discount}><TakaInput value={off} onChange={(e) => setOff(e.target.value)} /></Field>
        </div>
        <div className="border-t border-line pt-4"><p className="text-[15px] text-muted">{t('Collect on delivery')}</p><p className="mt-0.5 text-[40px] font-semibold leading-[1.15] tracking-[-0.045em] tabular-nums">{formatTaka(lines.length ? Math.max(0, subtotal + (agreed ?? 0) - (discount ?? 0)) : 0)}</p></div>
      </Card>
      <Button type="submit" disabled={busy} className="!h-12 text-[17px]">{busy ? t('Saving…') : t('Create order')}</Button>
      </div>
      </div>
    </form>
  );
}
