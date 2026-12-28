'use client';

import { ORDER_MOVES, cashToCollect, type OrderStatus } from '@sellora/shared';
import { Check, Printer } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { CourierCard, isLive } from './courier';
import { EditOrder } from './order-edit';
import { OrderMessages } from './messages';
import { RiskPanel } from './risk';
import { BackArrow, Badge, Button, Card, ErrorNote, Initial, ORDER_LABELS, ORDER_PATH, OrderBadge, PageHeader, Skeleton, Thumb, backClass, buttonClass, dateTime } from './ui';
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

/** One order: on its own page, or beside the list. */
export function OrderView({ id, beside, onChanged }: { id: string; /** Opened next to the list, so the way back is not needed. */ beside?: boolean; onChanged?: () => void }) {
  const t = useT();
  const { shop } = useShop();
  const [editing, setEditing] = useState(false);
  const { data: order, setData: show, error: loadError } = useShopData<OrderDetail>(`/orders/${id}`);
  const [error, setError] = useState('');
  const setData = useCallback((o: OrderDetail) => {
    show(o);
    onChanged?.();
  }, [show, onChanged]);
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

  const edit = !editing && !isLive(order.shipments[0]) && ['new', 'confirmed', 'packed'].includes(order.status);
  const facts = <span className="flex flex-wrap items-center gap-x-3 gap-y-1">{dateTime(order.createdAt)}{final(order.status) && <OrderBadge status={order.status} />}</span>;

  return (
    <div className="@container flex flex-col gap-5">
      {beside ? (
        <header>
          <h2 className="text-[28px] font-semibold leading-tight tracking-[-0.03em]">{t('Order #{n}', { n: String(order.number) })}</h2>
          <div className="mt-1 text-[15px] text-muted">{facts}</div>
        </header>
      ) : (
        <>
          <Link href="/orders" className={backClass}><BackArrow />{t('Back to orders')}</Link>
          <PageHeader title={t('Order #{n}', { n: String(order.number) })} note={facts}>
            <a href={`/print/orders?ids=${order.id}`} target="_blank" className={buttonClass('secondary')}><Printer aria-hidden />{t('Print')}</a>
          </PageHeader>
        </>
      )}
      <ErrorNote>{error}</ErrorNote>
      {order.status === 'new' && <RiskPanel order={order} />}

      {(!final(order.status) || ORDER_MOVES[order.status].length > 0) && (
        <section aria-label={t('Order status')} className="card flex flex-col gap-6 p-5 sm:p-7">
          {!final(order.status) && <Steps order={order} />}
          {ORDER_MOVES[order.status].length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {asking ? (
                <>
                  <p className="w-full text-[15px] text-slate">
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
      )}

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

      <div className="flex flex-col gap-5 @4xl:grid @4xl:grid-cols-[1.5fr_1fr] @4xl:items-start">
        <div className="contents @4xl:flex @4xl:flex-col @4xl:gap-5">
          <Card title={t('Items')}>
            <ul className="flex flex-col gap-4">
              {order.items.map((i) => (
                <li key={i.id} className="flex items-center gap-4">
                  <Thumb src={i.photo} className="size-16 rounded-2xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px] font-medium leading-6 tracking-[-0.01em]">{i.name}</span>
                    <span className="block text-[15px] text-muted">{i.variantName && `${i.variantName}, `}{i.quantity} × {formatTaka(i.unitPrice)}</span>
                  </span>
                  <span className="text-[17px] tabular-nums">{formatTaka(i.unitPrice * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="grid grid-cols-[1fr_auto] items-baseline gap-y-2 border-t border-line pt-5 text-[15px] tabular-nums">
              <dt className="text-muted">{t('Subtotal')}</dt><dd className="text-right">{formatTaka(order.subtotal)}</dd>
              <dt className="text-muted">{t('Delivery')}</dt><dd className="text-right">{order.deliveryCharge ? formatTaka(order.deliveryCharge) : t('Free')}</dd>
              {order.discount > 0 && <><dt className="text-muted">{order.discountCode ? t('Discount, {code}', { code: order.discountCode }) : t('Discount')}</dt><dd className="text-right">−{formatTaka(order.discount)}</dd></>}
              {order.advancePaid > 0 && <><dt className="text-muted">{t('Paid in advance')}</dt><dd className="text-right">−{formatTaka(order.advancePaid)}</dd></>}
              <dt className="pt-2 text-[17px] font-medium">{t('Collect on delivery')}</dt><dd className="pt-2 text-right text-[26px] font-semibold tracking-[-0.035em]">{formatTaka(cashToCollect(order))}</dd>
            </dl>
          </Card>
          <div className="order-3 empty:hidden"><OrderMessages order={order} onAnswered={reload} /></div>
          <div className="order-4">
            <Card title={t('History')}>
              <ol className="flex flex-col text-[15px]">
                {order.events.map((e) => (
                  <li key={e.id} className="relative flex justify-between gap-4 pb-5 pl-6 before:absolute before:left-0 before:top-1.5 before:size-2.5 before:rounded-full before:bg-brand after:absolute after:bottom-[-2px] after:left-[4.5px] after:top-5 after:w-px after:bg-line last:pb-0 last:after:hidden">
                    <span><span className="font-medium">{t(ORDER_LABELS[e.status])}</span>{e.note && <span className="block text-muted">{t(e.note)}</span>}</span>
                    <span className="shrink-0 text-sm text-muted">{dateTime(e.createdAt)}</span>
                  </li>
                ))}
              </ol>
            </Card>
          </div>
        </div>

        <div className="contents @4xl:flex @4xl:flex-col @4xl:gap-5">
          <div className="order-1 @4xl:order-none">
            <Card title={t('Buyer')} action={edit && <button type="button" className="text-[15px] leading-7 text-brand hover:underline" onClick={() => setEditing(true)}>{t('Edit order')}</button>}>
              <div className="flex items-center gap-4">
                <Initial name={order.name} className="size-14 rounded-full bg-field text-[19px] text-slate" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[17px] font-medium tracking-[-0.01em]">{order.name}</p>
                  <a href={`tel:${order.phone}`} className="text-[17px] tabular-nums text-brand hover:underline">{order.phone}</a>
                </div>
              </div>
              {order.phoneVerified && <span className="-my-2"><Badge tone="brand">{t('Phone confirmed')}</Badge></span>}
              <p className="text-[15px] leading-6">{order.address}, {order.area}, {placeName(order.district)}</p>
              {order.note && <p className="rounded-2xl bg-field px-4 py-3 text-[15px]">{order.note}</p>}
              <div className="flex flex-col gap-1.5 border-t border-line pt-5 text-[15px] leading-6 text-muted">
                <p>
                  {customer.otherOrders === 0
                    ? t('First order from this buyer.')
                    : t('Other orders: {n}. Delivered: {delivered}, returned: {returned}, cancelled: {cancelled}.', { n: customer.otherOrders, delivered: customer.delivered, returned: customer.returned, cancelled: customer.cancelled })}
                </p>
                {order.successRate !== null && <p>{t('Accepts {n}% of deliveries across Sellora shops.', { n: order.successRate })}</p>}
                <p>{order.source === 'manual' ? t('Added by hand.') : t('Ordered in your shop.')}</p>
                {order.post && <Link href={`/posts/${order.post.id}`} className="text-brand hover:underline">{t('Came from your post about {name}', { name: order.post.name ?? '…' })}</Link>}
              </div>
            </Card>
          </div>
          <div className="order-2 empty:hidden @4xl:order-none"><CourierCard order={order} onChange={setData} /></div>
        </div>
      </div>
    </div>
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
            {i > 0 && <span aria-hidden className={`absolute right-[calc(50%+18px)] top-[13px] h-[3px] w-[calc(100%-36px)] rounded-full ${done ? 'bg-brand' : 'bg-field-strong'}`} />}
            <span aria-hidden className={`grid size-7 place-items-center rounded-full ${done ? 'bg-brand text-on-brand' : 'bg-field-strong'}`}>
              {done && <Check size={16} strokeWidth={2.6} />}
            </span>
            <span className={`text-xs @lg:text-sm ${i === now ? 'font-semibold' : done ? '' : 'text-muted'}`}>{t(ORDER_LABELS[s])}</span>
            <span className="-mt-2 hidden text-xs text-muted @xl:block">{event && done ? dateTime(event.createdAt) : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}
