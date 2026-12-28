'use client';

import { DISTRICTS, clockIn, formatTaka, normalizeBdPhone, toAsciiDigits, type OrderStatus } from '@sellora/shared';
import { Check, Star } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Shop } from '@/lib/api';
import { fill, localDigits, textFor } from '@/lib/text';
import { lastOrder, rememberOrder, type Tracked } from '@/lib/tracked';
import { Label, input } from './checkout-form';
import { Stars } from '@sellora/ui';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const PATH = ['new', 'confirmed', 'packed', 'shipped', 'delivered'] as const;

type Item = { productId: string | null; slug: string | null; name: string; variantName: string | null; unitPrice: number; quantity: number; photo: string | null; review: { rating: number; text: string } | null };
type Order = {
  number: number;
  status: OrderStatus;
  createdAt: string;
  district: string;
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  advancePaid: number;
  total: number;
  events: { status: OrderStatus; createdAt: string }[];
  parcel: { courier: string; trackingCode: string | null; trackingUrl: string | null } | null;
  items: Item[];
};

const send = (shop: Shop, path: string, body: object) =>
  fetch(`${API}/v1/public/shops/${encodeURIComponent(shop.subdomain)}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** Where an order is, for a buyer with its number and the phone they ordered from. */
export function TrackOrder({ shop }: { shop: Shop }) {
  const t = textFor(shop.language);
  const [number, setNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<{ number?: string; phone?: string }>({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<{ order: Order; who: Tracked } | null>(null);
  const head = useRef<HTMLHeadingElement>(null);

  const look = useCallback(async (who: Tracked) => {
    setBusy(true);
    setFailure('');
    try {
      const res = await send(shop, 'orders/track', who);
      if (res.ok) {
        rememberOrder(who);
        setFound({ order: await res.json(), who });
        window.scrollTo({ top: 0 });
        setTimeout(() => head.current?.focus({ preventScroll: true }), 0);
      } else setFailure(res.status === 404 ? t.trackMissing : res.status === 429 ? t.errors.busy : t.trackFailed);
    } catch {
      setFailure(t.trackFailed);
    } finally {
      setBusy(false);
    }
  }, [shop, t]);

  // Straight after ordering, the order opens by itself.
  useEffect(() => {
    const last = lastOrder();
    if (!last) return;
    setNumber(String(last.number));
    setPhone(last.phone);
    void look(last);
  }, [look]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(toAsciiDigits(number).replace(/\D/g, ''));
    const p = normalizeBdPhone(phone);
    setErrors({ ...(!n && { number: t.trackNumberError }), ...(!p && { phone: t.errors.phone }) });
    if (n && p) void look({ number: n, phone: p });
  }

  if (found) return <Found shop={shop} order={found.order} who={found.who} head={head} onOther={() => { setFound(null); setNumber(''); setPhone(''); }} />;
  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6 sm:py-24">
      <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-5xl lang-bn:leading-[1.25]">{t.trackTitle}</h1>
      <p className="mt-4 text-[19px] leading-[1.5] text-muted">{t.trackText}</p>
      <form onSubmit={submit} noValidate className="mt-9 flex flex-col gap-5">
        <Label text={t.orderNumber} error={errors.number}><input className={input} inputMode="numeric" autoComplete="off" maxLength={12} placeholder={localDigits(1024, shop.language)} aria-invalid={!!errors.number || undefined} value={number} onChange={(e) => { setNumber(e.target.value); setErrors({ ...errors, number: undefined }); }} /></Label>
        <Label text={t.trackPhone} error={errors.phone}><input className={input} type="tel" autoComplete="tel" maxLength={20} placeholder="01XXXXXXXXX" aria-invalid={!!errors.phone || undefined} value={phone} onChange={(e) => { setPhone(e.target.value); setErrors({ ...errors, phone: undefined }); }} /></Label>
        {failure && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger">{failure}</p>}
        <button type="submit" disabled={busy} className="h-14 rounded-button bg-brand text-[17px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60">{busy ? t.trackLooking : t.trackButton}</button>
      </form>
    </div>
  );
}

function Found({ shop, order, who, head, onOther }: { shop: Shop; order: Order; who: Tracked; head: React.RefObject<HTMLHeadingElement | null>; onOther: () => void }) {
  const lang = shop.language;
  const t = textFor(lang);
  const ended = order.status === 'cancelled' || order.status === 'returned';
  const now = PATH.indexOf(order.status as (typeof PATH)[number]);
  const when = (iso: string) => `${new Date(iso).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: lang === 'bn' ? 'long' : 'short', timeZone: 'Asia/Dhaka' })}, ${clockIn(iso, lang)}`;
  const at = (s: OrderStatus) => order.events.filter((e) => e.status === s).at(-1)?.createdAt;
  const left = Math.max(0, order.total - order.advancePaid);
  const district = DISTRICTS.find((d) => d.id === order.district)?.[lang] ?? '';
  return (
    <div className="mx-auto max-w-[1000px] px-4 py-10 sm:px-6 sm:py-20">
      <p className="text-[17px] text-muted">{fill(t.trackOrder, { n: localDigits(order.number, lang) })}</p>
      <h1 ref={head} tabIndex={-1} className="mt-2 text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.04em] outline-none sm:text-6xl lang-bn:leading-[1.25]">{t.trackStatus[order.status]}</h1>
      <p className="mt-4 max-w-xl text-[19px] leading-[1.5] text-muted">{fill(t.trackNote[order.status], { district })}</p>

      {!ended && (
        <ol className="mt-12 grid gap-0 sm:grid-cols-5">
          {PATH.map((s, i) => {
            const done = i <= now;
            return (
              <li key={s} aria-current={i === now ? 'step' : undefined} className="relative flex items-start gap-4 pb-8 last:pb-0 sm:flex-col sm:gap-3 sm:pb-0">
                {i < PATH.length - 1 && <span aria-hidden className={`absolute bg-line max-sm:bottom-0.5 max-sm:left-[15px] max-sm:top-9 max-sm:w-[2px] sm:left-10 sm:right-2 sm:top-[15px] sm:h-[2px] ${i < now ? '!bg-brand' : ''}`} />}
                <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full ${done ? 'bg-brand text-white' : 'bg-field'}`}>{done && <Check size={17} strokeWidth={2.6} />}</span>
                <span className="pt-1 sm:pt-0">
                  <span className={`block text-[17px] tracking-[-0.01em] ${i === now ? 'font-semibold' : done ? '' : 'text-muted'}`}>{t.trackSteps[s]}</span>
                  {done && at(s) && <span className="mt-0.5 block text-sm text-muted">{when(at(s)!)}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {order.parcel && !ended && order.status !== 'delivered' && (
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-paper px-6 py-5">
          <p className="text-[17px]"><span className="font-medium">{order.parcel.courier}</span>{order.parcel.trackingCode && <span className="block text-[15px] tabular-nums text-muted">{order.parcel.trackingCode}</span>}</p>
          {order.parcel.trackingUrl && <a href={order.parcel.trackingUrl} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center rounded-button bg-ink px-6 text-[15px] font-medium text-white">{t.trackParcel}</a>}
        </div>
      )}

      <div className="mt-14 grid gap-12 md:grid-cols-[1.6fr_1fr] md:gap-16">
        <ul className="flex flex-col gap-8">
          {order.items.map((i, n) => (
            <li key={n} className="flex gap-5">
              {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
              {i.photo ? <img src={i.photo} alt="" className="size-24 shrink-0 rounded-2xl bg-paper object-cover" /> : <span aria-hidden className="size-24 shrink-0 rounded-2xl bg-paper" />}
              <div className="min-w-0 flex-1">
                {i.slug ? <a href={`/p/${i.slug}`} className="text-[19px] font-medium leading-[1.3] tracking-[-0.018em] hover:underline">{i.name}</a> : <span className="text-[19px] font-medium leading-[1.3] tracking-[-0.018em]">{i.name}</span>}
                <p className="mt-1 text-[15px] text-muted">{i.variantName && `${i.variantName}, `}{localDigits(i.quantity, lang)} × {formatTaka(i.unitPrice, lang)}</p>
                {order.status === 'delivered' && i.productId && <WriteReview shop={shop} who={who} item={i} />}
              </div>
            </li>
          ))}
        </ul>
        <div>
          <dl className="grid grid-cols-[1fr_auto] gap-y-2.5 text-[17px] tabular-nums">
            <dt className="text-muted">{t.subtotal}</dt><dd className="text-right">{formatTaka(order.subtotal, lang)}</dd>
            <dt className="text-muted">{t.delivery}</dt><dd className="text-right">{order.deliveryCharge ? formatTaka(order.deliveryCharge, lang) : t.free}</dd>
            {order.discount > 0 && <><dt className="text-muted">{t.discount}</dt><dd className="text-right">−{formatTaka(order.discount, lang)}</dd></>}
            {order.advancePaid > 0 && <><dt className="text-muted">{t.paidBefore}</dt><dd className="text-right">−{formatTaka(order.advancePaid, lang)}</dd></>}
            <dt className="border-t border-line pt-4 text-[21px] font-semibold tracking-[-0.025em]">{order.status === 'delivered' ? t.paid : t.total}</dt><dd className="border-t border-line pt-4 text-right text-[21px] font-semibold tracking-[-0.025em]">{formatTaka(order.status === 'delivered' ? order.total : left, lang)}</dd>
          </dl>
          {shop.contactPhone && <a href={`tel:${shop.contactPhone}`} className="mt-8 flex h-13 items-center justify-center rounded-button bg-field font-medium transition-colors hover:bg-field-strong">{t.callShop}</a>}
          <button type="button" onClick={onOther} className="mt-3 h-11 w-full text-[15px] font-medium text-brand hover:underline">{t.trackAnother}</button>
        </div>
      </div>
    </div>
  );
}

function WriteReview({ shop, who, item }: { shop: Shop; who: Tracked; item: Item }) {
  const t = textFor(shop.language);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [sent, setSent] = useState(item.review);

  if (sent) {
    return (
      <div className="mt-3">
        <Stars value={sent.rating} size={18} />
        <p role="status" className="mt-1.5 text-[15px] text-muted">{t.reviewThanks}</p>
      </div>
    );
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setState('busy');
    const res = await send(shop, 'reviews', { ...who, productId: item.productId, rating, text }).catch(() => null);
    if (res?.ok) setSent({ rating, text });
    else setState('failed');
  }
  return (
    <form onSubmit={submit} className="mt-3">
      <fieldset>
        <legend className="sr-only">{fill(t.reviewOf, { product: item.name })}</legend>
        <div className="-ml-1.5 flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="grid size-10 cursor-pointer place-items-center rounded-full transition-transform focus-within:outline-3 focus-within:outline-brand hover:scale-110">
              <input type="radio" name={`rating-${item.productId}`} value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <Star aria-hidden size={26} strokeWidth={0} fill="currentColor" className={n <= rating ? 'text-ink' : 'text-ink/15'} />
              <span className="sr-only">{fill(t.ratingLabel, { stars: localDigits(n, shop.language) })}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {!rating && <p className="mt-0.5 text-[15px] text-muted">{t.reviewAsk}</p>}
      {rating > 0 && (
        <div className="mt-3 flex animate-in flex-col gap-3">
          <textarea aria-label={t.reviewText} placeholder={t.reviewText} rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} className={`${input} h-auto py-3.5`} />
          {state === 'failed' && <p role="alert" className="text-sm font-medium text-danger">{t.reportFailed}</p>}
          <button type="submit" disabled={state === 'busy'} className="h-12 self-start rounded-button bg-brand px-6 font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-60">{state === 'busy' ? t.sending : t.reviewSend}</button>
        </div>
      )}
    </form>
  );
}
