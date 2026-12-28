'use client';

import { MAX_BULK, ORDER_STATUSES, type BulkResult, type OrderStatus } from '@sellora/shared';
import { ChevronDown, ChevronUp, Download, Plus, Printer, ShoppingBag, Truck, X } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState, type MouseEvent } from 'react';
import { BulkBook, ShipmentBadge } from '@/components/courier';
import { OrderView } from '@/components/order-view';
import { RiskBadge } from '@/components/risk';
import { Sheet } from '@/components/sheet';
import { Button, Empty, ErrorNote, ORDER_LABELS, OrderBadge, PageHeader, SearchInput, Skeleton, Thumb, buttonClass, clock, tabClass, tabsClass, weekday } from '@/components/ui';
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

  const [open, setOpen] = useState<string | null>(null);
  const place = rows.findIndex((o) => o.id === open);
  const step = useCallback((by: number) => setOpen((id) => rows[rows.findIndex((o) => o.id === id) + by]?.id ?? id), [rows]);
  const refresh = useCallback(() => void api<OrderPage>(`/shops/${shop.id}/orders?${query}`).then(setData, () => undefined), [shop.id, String(query), setData]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea')) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        step(e.key === 'ArrowDown' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, step]);
  /** Beside the list where there is room; on its own page on a phone or in a new tab. */
  const look = (e: MouseEvent, id: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || window.innerWidth < 1024) return;
    e.preventDefault();
    setOpen(id);
  };
  const days = rows.reduce<{ day: string; orders: typeof rows }[]>((list, o) => {
    const day = weekday(o.createdAt);
    if (list.at(-1)?.day === day) list.at(-1)!.orders.push(o);
    else list.push({ day, orders: [o] });
    return list;
  }, []);
  const today = weekday(new Date().toISOString());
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
            <span className={`text-sm tabular-nums ${status === s ? 'opacity-60' : 'text-muted'}`}>{formatNumber(s === 'check' ? (data?.toCheck ?? 0) : s === 'failed' ? (data?.notBooked ?? 0) : s ? (data?.counts[s] ?? 0) : all)}</span>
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
      {!data && !error && <Skeleton label={t('Loading orders…')} />}
      {data?.orders.length === 0 && (
        <Empty
          icon={ShoppingBag}
          title={search || status ? t('No matching orders') : t('No orders yet')}
          text={search || status ? t('Try another search or status.') : t('Orders from your shop appear here. You can also add ones you take by phone or Messenger.')}
        />
      )}
      {rows.length > 0 && (
        <div className="flex flex-col gap-6">
          {days.map(({ day, orders }, n) => (
            <section key={day} aria-label={day} className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between px-1">
                <h2 className="text-[17px] font-semibold tracking-[-0.015em]">{day === today ? t('Today') : day}</h2>
                {n === 0 && (
                  <button type="button" onClick={() => setPicked(rows.every((o) => picked.includes(o.id)) ? [] : [...new Set([...picked, ...rows.map((o) => o.id)])].slice(0, MAX_BULK))} className="text-[15px] text-brand hover:underline">
                    {rows.every((o) => picked.includes(o.id)) ? t('Choose none') : t('Choose all')}
                  </button>
                )}
              </div>
              <ul className="card overflow-hidden py-1.5">
                {orders.map((o) => (
                  <li key={o.id} className={`flex items-stretch transition-colors ${picked.includes(o.id) ? 'bg-brand-tint' : open === o.id ? 'bg-field' : 'hover:bg-field'}`}>
                    <label className="flex w-13 shrink-0 cursor-pointer items-center justify-center pl-3">
                      <input
                        type="checkbox"
                        aria-label={t('Choose order {n}', { n: String(o.number) })}
                        checked={picked.includes(o.id)}
                        disabled={!picked.includes(o.id) && picked.length >= MAX_BULK}
                        onChange={(e) => setPicked(e.target.checked ? [...picked, o.id] : picked.filter((x) => x !== o.id))}
                      />
                    </label>
                    <Link href={`/orders/${o.id}`} onClick={(e) => look(e, o.id)} className="grid min-w-0 flex-1 grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 py-3 pl-2 pr-5 sm:pr-7 md:grid-cols-[auto_1.1fr_1.5fr_190px_96px]">
                      <Thumb src={o.photo} />
                      <span className="min-w-0">
                        <span className="block truncate text-[17px] font-medium leading-6 tracking-[-0.01em]">{o.name}</span>
                        <span className="block truncate text-sm tabular-nums text-muted">#{o.number}, {clock(o.createdAt)}</span>
                      </span>
                      <span className="hidden min-w-0 text-[15px] md:block">
                        <span className="block truncate">{o.summary.map((i) => `${i.quantity} × ${i.name}${i.variantName ? ` (${i.variantName})` : ''}`).join(', ')}</span>
                        <span className="block truncate text-sm text-muted">{placeName(o.district)}</span>
                      </span>
                      <span className="order-4 col-span-2 col-start-2 flex flex-wrap items-center gap-2 md:order-none md:col-span-1 md:col-start-auto">
                        {o.status === 'new' && <RiskBadge level={o.riskLevel} />}
                        {o.shipment && !['delivered', 'returned', 'cancelled'].includes(o.shipment.status) && <ShipmentBadge status={o.shipment.status} />}
                        {!(o.status === 'new' && o.riskLevel !== 'low') && <OrderBadge status={o.status} />}
                      </span>
                      <span className="text-right text-[17px] font-medium tabular-nums tracking-[-0.01em]">{formatTaka(o.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {data && data.pages > 1 && (
        <div className="flex items-center justify-between">
          <Button kind="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('Newer')}</Button>
          <span className="text-sm text-muted">{t('Page {n} of {total}', { n: data.page, total: data.pages })}</span>
          <Button kind="secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>{t('Older')}</Button>
        </div>
      )}
      {picked.length > 0 && (
        <div className="glass float fixed inset-x-3 bottom-24 z-20 mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] animate-in flex-col gap-3 rounded-[28px] p-2 md:bottom-6 md:left-[256px] print:hidden">
          {booking && <div className="max-w-xl"><BulkBook count={picked.length} busy={busy} onClose={() => setBooking(false)} onBook={(provider, weight) => bulk('book', { provider, weight })} /></div>}
          <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none]">
            <button type="button" onClick={() => { setPicked([]); setBooking(false); }} aria-label={t('Choose none')} className="grid size-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-field-strong hover:text-ink"><X aria-hidden size={18} /></button>
            <span className="shrink-0 pr-2 text-[15px] font-medium tabular-nums">{t('{n} chosen', { n: picked.length })}</span>
            <select aria-label={t('Mark as')} disabled={busy} className="h-10 shrink-0 cursor-pointer rounded-full bg-field-strong pl-4 text-[15px] font-medium outline-none focus-visible:outline-3" value="" onChange={(e) => bulk('status', { status: e.target.value })}>
              <option value="" disabled>{t('Mark as…')}</option>
              {(['confirmed', 'packed', 'shipped', 'delivered'] as const).map((s) => <option key={s} value={s}>{t(ORDER_LABELS[s])}</option>)}
            </select>
            <a href={`/print/orders?ids=${picked.join(',')}`} target="_blank" className={`${buttonClass('secondary')} shrink-0`}><Printer aria-hidden />{t('Print')}</a>
            {!booking && <Button className="shrink-0" disabled={busy} onClick={() => setBooking(true)}><Truck aria-hidden />{t('Book courier')}</Button>}
          </div>
        </div>
      )}
      {open && (
        <Sheet
          label={t('Order')}
          onClose={() => setOpen(null)}
          tools={
            <>
              {([[-1, ChevronUp, 'Newer order'], [1, ChevronDown, 'Older order']] as const).map(([by, Icon, label]) => (
                <button key={by} type="button" aria-label={t(label)} disabled={!rows[place + by]} onClick={() => step(by)} className="grid size-9 place-items-center rounded-full bg-field text-slate transition-colors hover:bg-field-strong disabled:opacity-35"><Icon aria-hidden size={19} /></button>
              ))}
              <Link href={`/orders/${open}`} className="ml-2 text-[15px] text-brand hover:underline">{t('Open as a page')}</Link>
              <a href={`/print/orders?ids=${open}`} target="_blank" className="ml-3 text-[15px] text-brand hover:underline">{t('Print')}</a>
            </>
          }
        >
          <OrderView key={open} id={open} beside onChanged={refresh} />
        </Sheet>
      )}
    </>
  );
}
