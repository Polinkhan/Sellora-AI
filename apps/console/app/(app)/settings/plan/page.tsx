'use client';

import { Check } from 'lucide-react';
import { CREDIT_TOPUP, PLANS, PLAN_FEATURES, PLAN_NAMES, PLAN_POINTS, SMS_TOPUP, type BillingCycle, type Plan } from '@sellora/shared';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BackArrow, Badge, Button, Card, ErrorNote, PageHeader, backClass } from '@/components/ui';
import { api, errorMessage, type Billing, type Payment, type Quote } from '@/lib/api';
import { useLanguage, useT, formatNumber, formatTaka } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

const day = (iso: string, bn: boolean) => new Date(iso).toLocaleDateString(bn ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' });

export default function PlanPage() {
  const t = useT();
  const { isOwner } = useShop();
  if (!isOwner) {
    return (
      <>
        <PageHeader title={t('Plan and payments')} />
        <Card><p className="text-sm text-slate">{t('Only the owner of the shop can see and change the plan.')}</p></Card>
      </>
    );
  }
  return <Owner />;
}

function Owner() {
  const t = useT();
  const { language } = useLanguage();
  const bn = language === 'bn';
  const { shop, refresh } = useShop();
  const { data, setData, error: loadError } = useShopData<Billing>('/billing');
  const [cycle, setCycle] = useState<BillingCycle | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const chosen = cycle ?? data?.cycle ?? 'monthly';

  async function checkout(body: object) {
    setBusy(true);
    setError('');
    try {
      const { url } = await api<{ url: string }>(`/shops/${shop.id}/billing/checkout`, { method: 'POST', body: JSON.stringify(body) });
      window.location.assign(url);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }
  async function next(plan: Plan | null) {
    setBusy(true);
    setError('');
    try {
      setData(await api<Billing>(`/shops/${shop.id}/billing/next`, { method: 'PUT', body: JSON.stringify({ plan }) }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link href="/settings" className={backClass}><BackArrow />{t('Back to settings')}</Link>
      <PageHeader title={t('Plan and payments')} />
      <Returned onPaid={() => { void refresh(); void api<Billing>(`/shops/${shop.id}/billing`).then(setData); }} />
      <ErrorNote>{(loadError || error) && t(loadError || error)}</ErrorNote>
      {data && (
        <>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-xl font-semibold">{PLAN_NAMES[data.plan]}<Badge tone={data.status === 'active' ? 'brand' : data.status === 'trial' ? 'neutral' : 'danger'}>{t({ trial: 'Free trial', active: 'Active', grace: 'Payment due', expired: 'Paused' }[data.status])}</Badge></p>
                <p className="mt-1 text-sm text-slate">
                  {data.covered
                    ? t('Paid from your other shop. Change the plan there.')
                    : t({ trial: 'Free until {day}. Then choose a plan.', active: 'Paid until {day}.', grace: 'Ended on {day}. Pay by {pause}, or the shop is paused.', expired: 'Ended on {day}. Buyers see a closed shop until you pay. Your data is kept.' }[data.status], { day: day(data.periodEnd, bn), pause: day(data.pausesAt, bn) })}
                </p>
                {data.nextPlan && <p className="mt-1 text-sm text-slate">{t('Next period: {plan}.', { plan: PLAN_NAMES[data.nextPlan] })} <button type="button" disabled={busy} onClick={() => next(null)} className="font-semibold text-brand hover:underline">{t('Keep {plan}', { plan: PLAN_NAMES[data.plan] })}</button></p>}
              </div>
            </div>
            <dl className="grid gap-x-8 gap-y-4 border-t border-line pt-4 sm:grid-cols-2">
              <Meter label={t('Orders this month')} {...data.usage.orders} />
              <Meter label={t('Products')} {...data.usage.products} />
              <Meter label={t('Staff')} {...data.usage.staff} />
              {data.usage.sms && data.usage.sms.limit > 0 && <Meter label={t('SMS codes this month')} {...data.usage.sms} more={data.usage.sms.extra ? t('+{n} bought', { n: data.usage.sms.extra }) : ''} />}
            </dl>
          </Card>

          {!data.ready && <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-slate">{t('Paying opens soon. Your shop keeps working until then.')}</p>}
          {data.quotes && (
            <>
              <div role="group" aria-label={t('Pay')} className="flex gap-1 self-start rounded-xl border border-line bg-white p-1">
                {(['monthly', 'yearly'] as const).map((c) => (
                  <button key={c} type="button" aria-pressed={chosen === c} onClick={() => setCycle(c)} className={`h-10 rounded-lg px-4 text-sm font-semibold ${chosen === c ? 'bg-brand text-white' : 'text-slate hover:text-ink'}`}>{c === 'monthly' ? t('Every month') : t('Every year, 2 months free')}</button>
                ))}
              </div>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {PLANS.map((p) => {
                  const q = data.quotes![p][chosen];
                  const mine = p === data.plan && data.status !== 'trial';
                  return (
                    <li key={p} className={`flex flex-col gap-4 rounded-2xl border bg-white p-5 ${mine ? 'border-brand' : 'border-line'}`}>
                      <div>
                        <h2 className="flex items-center justify-between font-semibold">{PLAN_NAMES[p]}{mine && <Badge tone="brand">{t('Your plan')}</Badge>}</h2>
                        <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">{formatTaka(PLAN_FEATURES[p][chosen])}</p>
                        <p className="text-sm text-muted">{chosen === 'monthly' ? t('a month') : t('a year')}</p>
                      </div>
                      <p className="text-sm font-medium">{PLAN_POINTS[p].intro[language]}</p>
                      <ul className="flex flex-1 flex-col gap-1.5 text-sm text-slate">{PLAN_POINTS[p].points.map((x) => <li key={x.en} className="flex gap-2"><Check aria-hidden size={16} strokeWidth={2.4} className="mt-0.5 shrink-0 text-brand" />{x[language]}</li>)}</ul>
                      <PayButton q={q} busy={busy || !data.ready} isNext={data.nextPlan === p} onPay={() => checkout({ kind: 'subscription', plan: p, cycle: chosen })} onLater={() => next(p)} />
                    </li>
                  );
                })}
              </ul>
              <p className="text-sm text-muted">{t('Pay with bKash, Nagad, Rocket or a card on the page of SSLCommerz. Nothing is taken automatically: we remind you before the end, and you pay again.')}</p>
              {data.status !== 'expired' && PLAN_FEATURES[data.plan].ai && (
                <Card title={t('Need a little more?')}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm"><span className="block font-semibold">{t('{n} AI credits', { n: CREDIT_TOPUP.quantity })}</span><span className="text-slate">{t('Work for {n} days, on top of your plan.', { n: CREDIT_TOPUP.days })}</span></p>
                    <Button kind="secondary" disabled={busy || !data.ready} onClick={() => checkout({ kind: 'credits' })}>{t('Buy for {price}', { price: formatTaka(CREDIT_TOPUP.price) })}</Button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <p className="text-sm"><span className="block font-semibold">{t('{n} SMS codes', { n: SMS_TOPUP.quantity })}</span><span className="text-slate">{t('For checking buyers’ phones. They don’t run out with time.')}</span></p>
                    <Button kind="secondary" disabled={busy || !data.ready} onClick={() => checkout({ kind: 'sms' })}>{t('Buy for {price}', { price: formatTaka(SMS_TOPUP.price) })}</Button>
                  </div>
                </Card>
              )}
              {PLAN_FEATURES[data.plan].shops > 1 && data.status === 'active' && (
                <Card title={t('Another shop')}>
                  <p className="text-sm text-slate">{t('Your plan covers {n} shops, each with its own link, products and orders. They share the AI credits.', { n: PLAN_FEATURES[data.plan].shops })}</p>
                  <Link href="/signup?new=1" className="self-start text-sm font-semibold text-brand hover:underline">{t('Open another shop')}</Link>
                </Card>
              )}
            </>
          )}
          {data.payments.length > 0 && (
            <Card title={t('Receipts')}>
              <ul className="divide-y divide-line text-sm">
                {data.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <span><span className="block font-semibold">{t(p.title)}</span><span className="text-muted">{day(p.paidAt ?? p.createdAt, bn)}{p.method && `, ${p.method}`}</span></span>
                    <span className="flex items-center gap-4">
                      {p.status !== 'paid' && <Badge>{t(p.status === 'review' ? 'Being checked' : 'Refunded')}</Badge>}
                      <span className="font-semibold tabular-nums">{formatTaka(p.amount)}</span>
                      <a href={`/print/receipt/${p.id}`} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">{t('Receipt')}</a>
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </>
  );
}

function PayButton({ q, busy, isNext, onPay, onLater }: { q: Quote; busy: boolean; isNext: boolean; onPay: () => void; onLater: () => void }) {
  const t = useT();
  const { language } = useLanguage();
  if (q.action === 'none') return <p className="text-sm text-muted">{q.why === 'prepaid' ? t('Paid more than a year ahead.') : t('Choose the yearly price to move up now.')}</p>;
  if (q.action === 'later') return isNext ? <p className="text-sm font-semibold text-brand">{t('Chosen for the next period')}</p> : <Button kind="secondary" disabled={busy} onClick={onLater}>{t('Choose for next period')}</Button>;
  return (
    <div className="flex flex-col gap-2">
      <Button kind={q.action === 'renew' ? 'secondary' : 'primary'} disabled={busy} onClick={onPay}>{t({ start: 'Pay {price}', renew: 'Renew now', upgrade: 'Move up for {price}' }[q.action], { price: formatTaka(q.amount) })}</Button>
      {q.discount > 0 && <p className="text-xs text-muted">{t('{amount} less, for the days left on your plan.', { amount: formatTaka(q.discount) })}</p>}
    </div>
  );
}

function Meter({ label, used, limit, more }: { label: string; used: number; limit: number | null; more?: string }) {
  const part = limit ? Math.min(1, used / limit) : 0;
  return (
    <div>
      <dt className="flex justify-between text-sm font-medium"><span>{label}</span><span className="tabular-nums text-slate">{limit === null ? formatNumber(used) : `${formatNumber(used)} / ${formatNumber(limit)}`} {more}</span></dt>
      <dd className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper">{limit !== null && <div className={`h-full rounded-full ${part >= 0.8 ? 'bg-danger' : 'bg-brand'}`} style={{ width: `${part * 100}%` }} />}</dd>
    </div>
  );
}

/** What came of a payment, after the payment page sends the seller back. */
function Returned({ onPaid }: { onPaid: () => void }) {
  const t = useT();
  const { shop } = useShop();
  const id = useSearchParams().get('payment');
  const [payment, setPayment] = useState<Payment | null>(null);
  useEffect(() => {
    if (!id) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      const p = await api<Payment>(`/shops/${shop.id}/billing/payments/${encodeURIComponent(id)}`).catch(() => null);
      if (p) setPayment(p);
      if (p?.status === 'paid') return onPaid();
      if (p?.status === 'pending' && ++tries < 20) timer = setTimeout(look, 3000);
    };
    void look();
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each payment
  }, [id, shop.id]);
  if (!payment) return null;
  const good = payment.status === 'paid';
  const text = {
    pending: 'We are waiting for the payment company. This page updates by itself.',
    paid: 'Thank you. Your payment arrived.',
    failed: 'The payment did not go through. Nothing was changed.',
    cancelled: 'The payment did not go through. Nothing was changed.',
    review: 'Your payment arrived and a person is checking it. We will finish it within a day.',
    refunded: 'This payment was refunded.',
  }[payment.status];
  return <p role="status" className={`rounded-xl px-4 py-3 text-sm font-medium ${good ? 'bg-brand-tint text-brand' : 'border border-line bg-white'}`}>{t(text)}</p>;
}
