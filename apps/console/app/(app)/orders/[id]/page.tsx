'use client';

import { ORDER_MOVES, cashToCollect, type OrderStatus } from '@sellora/shared';
import { Check, Printer } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useState } from 'react';
import { CourierCard, isLive } from '@/components/courier';
import { EditOrder } from '@/components/order-edit';
import { OrderMessages } from '@/components/messages';
import { RiskPanel } from '@/components/risk';
import { BackArrow, Badge, Button, Card, ErrorNote, Initial, ORDER_LABELS, ORDER_PATH, OrderBadge, PageHeader, Skeleton, backClass, buttonClass, dateTime } from '@/components/ui';
import { api, errorMessage, type OrderDetail } from '@/lib/api';
import { useT, placeName, formatTaka } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

const ACTIONS: Record<OrderStatus, string> = {
  new: 'New',
  confirmed: 'Confirm order',
  packed: 'Mark packed',
  shipped: 'Handed to courier',
  delivered: 'Mark delivered',
  returned: 'Mark returned',
  cancelled: 'Cancel order',
};

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const t = useT();
  const { shop } = useShop();
  const [editing, setEditing] = useState(false);
  const { data: order, setData, error: loadError } = useShopData<OrderDetail>(`/orders/${id}`);
  const [error, setError] = useState('');
  const reload = useCallback(() => void api<OrderDetail>(`/shops/${shop.id}/orders/${id}`).then(setData).catch(() => undefined), [shop.id, id, setData]);
  const [busy, setBusy] = useState(false);
  /** Cancel and return can't be undone, so they ask once more. */
  const [asking, setAsking] = useState<OrderStatus | null>(null);

  async function move(status: OrderStatus) {
    setBusy(true);
    setError('');
    try {
      setData(await api<OrderDetail>(`/shops/${shop.id}/orders/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) }));
      setAsking(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return <ErrorNote>{loadError}</ErrorNote>;
  if (!order) return <Skeleton label={t('Loading order…')} />;
  const { customer } = order;
  const final = (s: OrderStatus) => s === 'cancelled' || s === 'returned';

  return (
    <>
      <Link href="/orders" className={backClass}><BackArrow />{t('Back to orders')}</Link>
      <PageHeader title={t('Order #{n}', { n: String(order.number) })} note={`${dateTime(order.createdAt)}, ${order.source === 'manual' ? t('added by hand') : t('from your shop')}`}>
        {final(order.status) && <OrderBadge status={order.status} />}
        <a href={`/print/orders?ids=${order.id}`} target="_blank" className={buttonClass('secondary')}><Printer aria-hidden />{t('Print')}</a>
      </PageHeader>
      <ErrorNote>{error}</ErrorNote>
      {order.status === 'new' && <RiskPanel order={order} />}

      <section aria-label={t('Order status')} className="card flex flex-col gap-5 p-5 empty:hidden sm:p-6">
      {!final(order.status) && <Steps order={order} />}
      {ORDER_MOVES[order.status].length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {asking ? (
            <>
              <p className="w-full text-sm text-slate">
                {asking === 'cancelled' ? t('Cancel this order?') : t('Mark this order returned?')} {t("Its items go back into stock, and this can't be undone.")}
              </p>
              <Button kind="danger" disabled={busy} onClick={() => move(asking)}>{t(ACTIONS[asking])}</Button>
              <Button kind="secondary" disabled={busy} onClick={() => setAsking(null)}>{t('Keep as is')}</Button>
            </>
          ) : (
            ORDER_MOVES[order.status].map((s) => (
              <Button key={s} kind={final(s) ? 'danger' : 'primary'} disabled={busy} onClick={() => (final(s) ? setAsking(s) : move(s))}>
                {t(ACTIONS[s])}
              </Button>
            ))
          )}
        </div>
      )}
      </section>

      {editing && (
        <EditOrder
          order={order}
          onClose={() => setEditing(false)}
          onSaved={(o) => {
            setData(o);
            setEditing(false);
          }}
        />
      )}

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[1.35fr_1fr] lg:items-start">
        <div className="contents lg:flex lg:flex-col lg:gap-5">
        <Card title={t('Items')}>
          <ul className="flex flex-col gap-3">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-paper text-sm font-semibold tabular-nums text-slate">{i.quantity}×</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{i.name}</span>
                  <span className="block text-sm text-muted">{i.variantName && `${i.variantName}, `}{formatTaka(i.unitPrice)}</span>
                </span>
                <span className="font-medium tabular-nums">{formatTaka(i.unitPrice * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 border-t border-line pt-4 text-sm tabular-nums">
            <dt className="text-slate">{t('Subtotal')}</dt><dd className="text-right">{formatTaka(order.subtotal)}</dd>
            <dt className="text-slate">{t('Delivery')}</dt><dd className="text-right">{order.deliveryCharge ? formatTaka(order.deliveryCharge) : t('Free')}</dd>
            {order.advancePaid > 0 && <><dt className="text-slate">{t('Paid in advance')}</dt><dd className="text-right">−{formatTaka(order.advancePaid)}</dd></>}
            <dt className="pt-1 text-base font-semibold">{t('Collect on delivery')}</dt><dd className="pt-1 text-right text-base font-semibold">{formatTaka(cashToCollect(order))}</dd>
          </dl>
        </Card>
          <div className="order-3 empty:hidden lg:order-none">
          <OrderMessages order={order} onAnswered={reload} />
          </div>
          <div className="order-4 empty:hidden lg:order-none">
          <Card title={t('History')}>
            <ol className="flex flex-col text-sm">
              {order.events.map((e) => (
                <li key={e.id} className="relative flex justify-between gap-4 pb-4 pl-5 before:absolute before:left-0 before:top-1.5 before:size-2 before:rounded-full before:bg-brand after:absolute after:bottom-0 after:left-[3.5px] after:top-4 after:w-px after:bg-line last:pb-0 last:after:hidden">
                  <span><span className="font-medium">{t(ORDER_LABELS[e.status])}</span>{e.note && <span className="block text-muted">{t(e.note)}</span>}</span>
                  <span className="shrink-0 text-muted">{dateTime(e.createdAt)}</span>
                </li>
              ))}
            </ol>
          </Card>
          </div>
        </div>

        <div className="contents lg:flex lg:flex-col lg:gap-5">
          <div className="order-1 empty:hidden lg:order-none">
          <Card title={t('Buyer')}>
            <div>
              <div className="flex items-center gap-3">
                <Initial name={order.name} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{order.name}</p>
                  <a href={`tel:${order.phone}`} className="text-[15px] font-medium tabular-nums text-brand hover:underline">{order.phone}</a>
                </div>
                {order.phoneVerified && <span className="ml-auto"><Badge tone="brand">{t('Phone confirmed')}</Badge></span>}
              </div>
              <p className="mt-4 text-[15px] text-slate">{order.address}, {order.area}, {placeName(order.district)}</p>
              {order.note && <p className="mt-3 rounded-xl bg-paper p-3 text-sm">{order.note}</p>}
              {!editing && !isLive(order.shipments[0]) && ['new', 'confirmed', 'packed'].includes(order.status) && (
                <button type="button" className="mt-1 h-11 text-sm font-semibold text-brand hover:underline" onClick={() => setEditing(true)}>{t('Edit order')}</button>
              )}
            </div>
            <p className="border-t border-line pt-4 text-sm text-slate">
              {customer.otherOrders === 0
                ? t('First order from this buyer.')
                : t('Other orders: {n}. Delivered: {delivered}, returned: {returned}, cancelled: {cancelled}.', { n: customer.otherOrders, delivered: customer.delivered, returned: customer.returned, cancelled: customer.cancelled })}
              {order.post && <Link href={`/posts/${order.post.id}`} className="mt-1 block font-medium text-brand hover:underline">{t('Came from your post about {name}', { name: order.post.name ?? '…' })}</Link>}
              {order.successRate !== null && <span className="mt-1 block">{t('Accepts {n}% of deliveries across Sellora shops.', { n: order.successRate })}</span>}
            </p>
          </Card>
          </div>
          <div className="order-2 empty:hidden lg:order-none">
          <CourierCard order={order} onChange={setData} />
          </div>
        </div>
      </div>
    </>
  );
}

/** Where the order is on its way to the buyer, and when it got to each step. */
function Steps({ order }: { order: OrderDetail }) {
  const t = useT();
  const now = ORDER_PATH.indexOf(order.status as (typeof ORDER_PATH)[number]);
  return (
    <ol className="grid grid-cols-5">
      {ORDER_PATH.map((s, i) => {
        const event = order.events.filter((e) => e.status === s).at(-1);
        const done = i <= now;
        return (
          <li key={s} aria-current={i === now ? 'step' : undefined} className="relative flex flex-col items-center gap-2 text-center">
            {i > 0 && <span aria-hidden className={`absolute right-1/2 top-[13px] h-0.5 w-full ${done ? 'bg-brand' : 'bg-line'}`} />}
            <span aria-hidden className={`relative z-10 grid size-7 place-items-center rounded-full ring-4 ring-white ${done ? 'bg-brand text-white' : 'bg-line text-muted'} ${i === now ? '!ring-brand-tint' : ''}`}>
              {done ? <Check size={15} strokeWidth={2.6} /> : <span className="size-1.5 rounded-full bg-muted" />}
            </span>
            <span className={`text-xs sm:text-sm ${i === now ? 'font-semibold' : done ? 'font-medium' : 'text-muted'}`}>{t(ORDER_LABELS[s])}</span>
            <span className="-mt-2 hidden text-xs text-muted sm:block">{event && done ? dateTime(event.createdAt) : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}
