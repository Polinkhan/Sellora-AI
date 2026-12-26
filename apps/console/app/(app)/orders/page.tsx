'use client';

import { MAX_BULK, ORDER_STATUSES, type BulkResult, type OrderStatus } from '@sellora/shared';
import { Download, Plus, ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { BulkBook, ShipmentBadge } from '@/components/courier';
import { RiskBadge } from '@/components/risk';
import { Button, Empty, ErrorNote, ORDER_LABELS, OrderBadge, PageHeader, SearchInput, Skeleton, buttonClass, dateTime, inputClass, tabClass, tabsClass } from '@/components/ui';
import { api, downloadFrom, errorMessage, type OrderPage } from '@/lib/api';
import { useT, placeName, formatTaka, formatNumber } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

export default function OrdersPage() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}

function Orders() {
  const t = useT();
  const { shop, canEdit } = useShop();
  // The dashboard links straight to the orders to check.
  const params = useSearchParams();
  const [status, setStatus] = useState<OrderStatus | 'check' | 'failed' | ''>(params.has('check') ? 'check' : params.has('failed') ? 'failed' : (ORDER_STATUSES.find((s) => s === params.get('status')) ?? ''));
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const query = new URLSearchParams({ page: String(page), search, ...(status === 'check' || status === 'failed' ? { [status]: '1' } : status ? { status } : {}) });
  const { data, setData, error } = useShopData<OrderPage>(`/orders?${query}`);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [booking, setBooking] = useState(false);
  const [problem, setProblem] = useState('');
  const [result, setResult] = useState<BulkResult | null>(null);
  const rows = data?.orders ?? [];
  const waiting = rows.some((o) => o.shipment?.status === 'queued' || o.shipment?.status === 'sending');

  // Bookings made in bulk finish in the background.
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void api<OrderPage>(`/shops/${shop.id}/orders?${query}`).then(setData, () => undefined), 3000);
    return () => clearInterval(timer);
  });

  async function bulk(path: string, body: object) {
    setBusy(true);
    setProblem('');
    setResult(null);
    try {
      const done = await api<BulkResult>(`/shops/${shop.id}/orders/bulk/${path}`, { method: 'POST', body: JSON.stringify({ ids: picked, ...body }) });
      setResult(done);
      setPicked(done.problems.map((p) => p.id));
      setBooking(false);
      setData(await api<OrderPage>(`/shops/${shop.id}/orders?${query}`));
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const all = Object.values(data?.counts ?? {}).reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader title={t('Orders')}>
        {canEdit && <Button kind="secondary" onClick={() => downloadFrom(`/shops/${shop.id}/export/orders`, `${shop.subdomain}-orders.csv`).catch((e) => setProblem(errorMessage(e)))}><Download aria-hidden /><span className="max-sm:sr-only">{t('Download')}</span></Button>}
        <Link href="/orders/incomplete" className={buttonClass('secondary')}>{t('Incomplete orders')}</Link>
        <Link href="/orders/new" className={buttonClass()}><Plus aria-hidden />{t('Add order')}</Link>
      </PageHeader>
      <div className={tabsClass}>
        {(['', 'check', ...(data?.notBooked || status === 'failed' ? (['failed'] as const) : []), ...ORDER_STATUSES] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => {
              setStatus(s);
              setPage(1);
            }}
            className={tabClass(status === s)}
          >
            {s === 'check' ? t('To check') : s === 'failed' ? t('Not booked') : s ? t(ORDER_LABELS[s]) : t('All')}{' '}
            <span className={`rounded-full px-1.5 text-xs leading-5 tabular-nums ${status === s ? 'bg-brand-tint text-brand' : 'bg-ink/[0.06]'}`}>{formatNumber(s === 'check' ? (data?.toCheck ?? 0) : s === 'failed' ? (data?.notBooked ?? 0) : s ? (data?.counts[s] ?? 0) : all)}</span>
          </button>
        ))}
      </div>
      <SearchInput label={t('Search by order number, phone or name')} value={typed} onChange={(e) => setTyped(e.target.value)} className="max-w-xl" />
      <ErrorNote>{error || problem}</ErrorNote>
      {result && (
        <div role="status" className="card p-4 text-sm">
          <p className="font-semibold">{t('Done: {n}', { n: result.done })}{result.problems.length > 0 && `. ${t('Not done: {n}', { n: result.problems.length })}`}</p>
          {result.problems.length > 0 && (
            <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-slate">
              {result.problems.map((p) => <li key={p.id}>{p.number && <span className="font-semibold">#{p.number}</span>} {t(p.message)}</li>)}
            </ul>
          )}
        </div>
      )}
      {booking && picked.length > 0 && <BulkBook count={picked.length} busy={busy} onClose={() => setBooking(false)} onBook={(provider, weight) => bulk('book', { provider, weight })} />}
      {rows.length > 0 && (
        <div className={`sticky top-[57px] z-10 flex min-h-12 flex-wrap items-center gap-2 md:top-2 ${picked.length ? 'card -mx-1 px-1 py-1.5' : '-my-4'}`}>
          <label className="flex h-11 items-center gap-3 px-[15px] text-sm font-medium text-slate">
            <input type="checkbox" className="size-5 accent-brand" checked={rows.every((o) => picked.includes(o.id))} onChange={(e) => setPicked(e.target.checked ? [...new Set([...picked, ...rows.map((o) => o.id)])].slice(0, MAX_BULK) : [])} />
            {picked.length ? t('{n} chosen', { n: picked.length }) : t('Choose all')}
          </label>
          {picked.length > 0 && (
            <>
              <select aria-label={t('Mark as')} disabled={busy} className={`${inputClass} !w-auto`} value="" onChange={(e) => bulk('status', { status: e.target.value })}>
                <option value="" disabled>{t('Mark as…')}</option>
                {(['confirmed', 'packed', 'shipped', 'delivered'] as const).map((s) => <option key={s} value={s}>{t(ORDER_LABELS[s])}</option>)}
              </select>
              <Button kind="secondary" disabled={busy} onClick={() => setBooking(true)}>{t('Book courier')}</Button>
              <a href={`/print/orders?ids=${picked.join(',')}`} target="_blank" className={buttonClass('secondary')}>{t('Print')}</a>
            </>
          )}
        </div>
      )}
      {!data && !error && <Skeleton label={t('Loading orders…')} />}
      {data?.orders.length === 0 && (
        <Empty
          icon={ShoppingBag}
          title={search || status ? t('No matching orders') : t('No orders yet')}
          text={search || status ? t('Try another search or status.') : t('Orders from your shop appear here. You can also add ones you take by phone or Messenger.')}
        />
      )}
      {!!data?.orders.length && (
        <ul className="divide-y divide-line overflow-hidden card">
          {data.orders.map((o) => (
            <li key={o.id} className="flex items-stretch transition-colors hover:bg-brand-tint/40">
              <label className="flex w-12 shrink-0 cursor-pointer items-center justify-center pl-2">
                <input
                  type="checkbox"
                  aria-label={t('Choose order {n}', { n: String(o.number) })}
                  className="size-5 accent-brand"
                  checked={picked.includes(o.id)}
                  disabled={!picked.includes(o.id) && picked.length >= MAX_BULK}
                  onChange={(e) => setPicked(e.target.checked ? [...picked, o.id] : picked.filter((x) => x !== o.id))}
                />
              </label>
              <Link href={`/orders/${o.id}`} className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1.5 py-3.5 pl-1 pr-5 md:grid-cols-[1.2fr_1.5fr_210px_92px]">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{o.name}</span>
                  <span className="block text-sm text-muted">#{o.number}, {dateTime(o.createdAt)}</span>
                </span>
                <span className="order-3 col-span-2 min-w-0 text-sm text-slate md:order-none md:col-span-1">
                  <span className="block truncate">{o.summary.map((i) => `${i.quantity} × ${i.name}${i.variantName ? ` (${i.variantName})` : ''}`).join(', ')}</span>
                  <span className="block truncate text-muted">{placeName(o.district)}</span>
                </span>
                <span className="order-4 flex flex-wrap items-center gap-2 md:order-none">
                  {o.status === 'new' && <RiskBadge level={o.riskLevel} />}
                  {o.shipment && !['delivered', 'returned', 'cancelled'].includes(o.shipment.status) && <ShipmentBadge status={o.shipment.status} />}
                  <OrderBadge status={o.status} />
                </span>
                <span className="text-right font-semibold tabular-nums">{formatTaka(o.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data && data.pages > 1 && (
        <div className="flex items-center justify-between">
          <Button kind="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('Newer')}</Button>
          <span className="text-sm text-muted">{t('Page {n} of {total}', { n: data.page, total: data.pages })}</span>
          <Button kind="secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>{t('Older')}</Button>
        </div>
      )}
    </>
  );
}
