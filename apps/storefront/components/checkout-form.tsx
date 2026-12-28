'use client';

import { DISTRICTS, deliveryCharge, formatTaka, normalizeBdPhone, toAsciiDigits } from '@sellora/shared';
import { HumanCheck } from '@sellora/ui';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Shop } from '@/lib/api';
import type { CartLine } from '@/lib/cart';
import { useSaveIncomplete } from '@/lib/incomplete';
import { track } from '@/lib/pixel';
import { savedRef } from '@/lib/ref';
import { countStart } from '@/lib/visits';
import { fill, localDigits, textFor, type Text } from '@/lib/text';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const input = 'h-13 w-full rounded-xl bg-field px-4 text-[17px] font-normal outline-none transition-[background-color,box-shadow] hover:bg-field-strong focus:bg-white focus:shadow-[0_0_0_2px_var(--color-brand)] aria-invalid:bg-danger-tint aria-invalid:shadow-[0_0_0_2px_var(--color-danger)]';

type Details = { name: string; phone: string; district: string; area: string; address: string; note: string };
type ErrorKey = keyof Text['errors'];
type Placed = { number: number; subtotal: number; deliveryCharge: number; total: number };

type Props = {
  shop: Shop;
  lines: CartLine[];
  subtotal: number;
  title?: string;
  /** Extra check before sending. Returns false when the buyer still has to choose something. */
  ready?: () => boolean;
  onOptionMissing?: () => void;
  onPlaced?: () => void;
  /** What is being ordered, shown above the buyer's details. */
  children?: ReactNode;
};

/** Buyer details, totals and sending the order. Used for one product and for the whole cart. */
export function CheckoutForm({ shop, lines, subtotal, title, ready, onOptionMissing, onPlaced, children }: Props) {
  const lang = shop.language;
  const t = textFor(lang);
  const [details, setDetails] = useState<Details>({ name: '', phone: '', district: '', area: '', address: '', note: '' });
  const [offers, setOffers] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, true>>>({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [asksCode, setAsksCode] = useState(false);
  const [code, setCode] = useState('');
  const [resent, setResent] = useState(false);
  const human = useRef('');
  /** Each answer of the robot check works once, so every try gets a new check. */
  const [tries, setTries] = useState(0);
  const openedAt = useRef(0);
  const started = useRef(false);
  const trap = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const attempt = useRef({ content: '', key: '' });
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (placed) doneRef.current?.focus();
  }, [placed]);
  useEffect(() => {
    if (asksCode) codeRef.current?.focus();
  }, [asksCode]);
  useEffect(() => {
    openedAt.current = performance.now();
  }, []);
  useSaveIncomplete(shop, { phone: details.phone, name: details.name, items: lines }, formRef, busy || !!placed);

  const delivery = details.district ? deliveryCharge(shop.delivery, details.district, subtotal) : null;

  /** Sends the order. With `again`, asks for a new code instead of checking the typed one. */
  async function send(again = false) {
    const chosen = ready ? ready() : true;
    const found: Partial<Record<ErrorKey, true>> = {};
    if (details.name.trim().length < 2) found.name = true;
    if (!normalizeBdPhone(details.phone)) found.phone = true;
    if (!details.district) found.district = true;
    if (details.area.trim().length < 2) found.area = true;
    if (details.address.trim().length < 5) found.address = true;
    setErrors(found);
    setFailure('');
    setResent(false);
    const first = chosen ? Object.keys(found)[0] : 'option';
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }

    const typed = toAsciiDigits(code).replace(/\D/g, '');
    if (asksCode && !again && typed.length !== 6) {
      setFailure(t.errors.wrong_code);
      codeRef.current?.focus();
      return;
    }

    // The same details sent again keep the same key, so a retry after a dropped
    // connection can't create a second order.
    const order = { ...details, items: lines };
    const content = JSON.stringify(order);
    if (attempt.current.content !== content) attempt.current = { content, key: crypto.randomUUID() };

    setBusy(true);
    try {
      const res = await fetch(`${API}/v1/public/shops/${encodeURIComponent(shop.subdomain)}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...order,
          idempotencyKey: attempt.current.key,
          ...(asksCode && !again ? { code: typed } : {}),
          ref: savedRef(),
          offers,
          human: human.current,
          extra: trap.current?.value ?? '',
          elapsedMs: Math.round(performance.now() - openedAt.current),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        track('Purchase', { ids: lines.map((l) => l.productId), value: body.total, items: lines.reduce((n, l) => n + l.quantity, 0) });
        setPlaced(body);
        onPlaced?.();
        return;
      }
      if (body.error === 'verify_phone') {
        setCode('');
        setAsksCode(true);
        setResent(again);
        return;
      }
      if (body.error === 'wrong_code' || body.error === 'too_many_codes' || body.error === 'refused') {
        return setFailure(t.errors[body.error as 'wrong_code' | 'too_many_codes' | 'refused']);
      }
      if (body.error === 'order_limit') return setFailure(fill(t.errors.order_limit, { limit: localDigits(Number(body.limit), lang) }));
      if (res.status === 429) return setFailure(t.errors.busy);
      if (body.error === 'choose_option') return onOptionMissing ? onOptionMissing() : setFailure(t.errors.option);
      if (body.error === 'out_of_stock') {
        const values = { product: String(body.product), left: localDigits(Number(body.left), lang) };
        return setFailure(fill(body.left > 0 ? t.onlyLeft : t.soldOutNow, values));
      }
      const fields: string[] = (body.fields ?? []).map((f: { field: string }) => f.field).filter((f: string) => f in t.errors);
      if (fields.length) return setErrors(Object.fromEntries(fields.map((f) => [f, true])));
      setFailure(body.error === 'product_unavailable' ? t.errors.product_unavailable : t.errors.network);
    } catch {
      setFailure(t.errors.network);
    } finally {
      human.current = '';
      setTries((n) => n + 1);
      setBusy(false);
    }
  }

  if (placed) {
    return (
      <section id="order" className="scroll-mt-20 animate-in rounded-2xl bg-brand-tint p-6 sm:p-8">
        <span aria-hidden className="mb-5 grid size-14 place-items-center rounded-full bg-brand text-white"><Check size={28} strokeWidth={2.4} /></span>
        <h2 ref={doneRef} tabIndex={-1} className="text-2xl font-semibold leading-snug tracking-[-0.03em] outline-none">{t.thanks}</h2>
        <p className="mt-2 text-slate">{t.thanksText}</p>
        <dl className="mt-5 grid grid-cols-[1fr_auto] gap-y-2 tabular-nums">
          <dt>{t.orderNumber}</dt><dd className="text-right font-semibold">{localDigits(placed.number, lang)}</dd>
          <dt>{t.delivery}</dt><dd className="text-right">{placed.deliveryCharge ? formatTaka(placed.deliveryCharge, lang) : t.free}</dd>
          <dt className="font-semibold">{t.total}</dt><dd className="text-right font-semibold">{formatTaka(placed.total, lang)}</dd>
        </dl>
        <a href="/" className="mt-6 inline-block font-semibold text-brand hover:underline">{t.backToShop}</a>
      </section>
    );
  }

  const field = (key: keyof Details) => ({
    name: key,
    value: details[key],
    'aria-invalid': errors[key] ?? undefined,
    onChange: (e: { target: { value: string } }) => {
      if (!started.current && !formRef.current?.closest('[data-preview]')) {
        track('InitiateCheckout', { ids: lines.map((l) => l.productId), value: subtotal });
        countStart(shop.subdomain);
      }
      started.current = true;
      setDetails({ ...details, [key]: e.target.value });
      setErrors({ ...errors, [key]: undefined });
      // A code only proves the number it was sent to.
      if (key === 'phone') setAsksCode(false);
    },
  });

  return (
    <form id="order" ref={formRef} onSubmit={(e: FormEvent) => { e.preventDefault(); void send(); }} noValidate className="relative flex scroll-mt-20 flex-col gap-5 rounded-2xl bg-white p-5 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.22),0_0_0_0.5px_rgb(0_0_0/0.08)] sm:p-8">
      <div>
        <h2 className="text-2xl font-semibold leading-snug tracking-[-0.03em]">{title || t.orderTitle}</h2>
        <p className="mt-1.5 text-[17px] text-muted">{t.orderText}</p>
      </div>
      {children}
      {/* Programs fill in every field they find. People can't see or reach this one. */}
      <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
        <input ref={trap} name="extra" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <Label text={t.name} error={errors.name && t.errors.name}><input className={input} autoComplete="name" maxLength={80} {...field('name')} /></Label>
      <Label text={t.phone} error={errors.phone && t.errors.phone}><input className={input} type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" maxLength={20} {...field('phone')} />{(shop.savesIncomplete || shop.messagesBuyers) && !errors.phone && <span className="text-sm font-normal leading-5 text-muted">{[shop.messagesBuyers && t.whatsappNote, shop.savesIncomplete && t.phoneNote].filter(Boolean).join(' ')}</span>}</Label>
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
      {shop.asksOffers && (
        <label className="flex cursor-pointer items-start gap-3 text-sm text-slate">
          <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={offers} onChange={(e) => setOffers(e.target.checked)} />
          {fill(t.offers, { shop: shop.name })}
        </label>
      )}

      <dl className="grid grid-cols-[1fr_auto] gap-y-2.5 border-t border-line pt-5 text-[17px] tabular-nums">
        <dt className="text-slate">{t.subtotal}</dt><dd className="text-right">{formatTaka(subtotal, lang)}</dd>
        <dt className="text-slate">{t.delivery}</dt>
        <dd className="text-right">{delivery === null ? <span className="text-muted">{t.afterDistrict}</span> : delivery ? formatTaka(delivery, lang) : t.free}</dd>
        <dt className="pt-2 text-[21px] font-semibold tracking-[-0.025em]">{t.total}</dt><dd className="pt-2 text-right text-[21px] font-semibold tracking-[-0.025em]">{formatTaka(subtotal + (delivery ?? 0), lang)}</dd>
      </dl>

      {asksCode && (
        <div className="flex flex-col gap-3 rounded-xl bg-brand-tint p-5">
          <div>
            <h3 className="font-semibold">{t.codeTitle}</h3>
            <p className="mt-1 text-sm text-slate">{fill(t.codeText, { phone: details.phone.trim() })}</p>
          </div>
          <Label text={t.code}>
            <input
              ref={codeRef}
              className={`${input} text-center text-xl tracking-[0.3em]`}
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setFailure('');
              }}
            />
          </Label>
          <button type="button" disabled={busy} onClick={() => void send(true)} className="h-11 self-start text-sm font-semibold text-brand hover:underline disabled:opacity-60">
            {t.codeAgain}
          </button>
          <p role="status" className="text-sm text-slate empty:hidden">{resent && t.codeSent}</p>
        </div>
      )}
      {shop.checksBuyers && <HumanCheck key={tries} quiet language={lang} onToken={(token) => (human.current = token)} />}
      {failure && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger">{failure}</p>}
      <button type="submit" disabled={busy} className="h-14 rounded-button bg-brand text-[17px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60">
        {busy ? t.placing : asksCode ? t.confirm : t.place}
      </button>
    </form>
  );
}

function Label({ text, error, children }: { text: string; error?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-2 text-[15px] font-medium">
      {text}
      {children}
      {error && <Problem>{error}</Problem>}
    </label>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return <span className="mt-1 block text-sm font-medium text-danger">{children}</span>;
}
