'use client';

import { ORDER_STATUSES, districtName, formatTaka, type OrderStatus } from '@sellora/shared';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { RiskBadge } from '@/components/risk';
import { Button, Empty, ErrorNote, ORDER_LABELS, OrderBadge, PageHeader, buttonClass, dateTime, inputClass } from '@/components/ui';
import type { OrderPage } from '@/lib/api';
import { useShopData } from '@/lib/shop';

export default function OrdersPage() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}

function Orders() {
  // The dashboard links straight to the orders to check.
  const params = useSearchParams();
  const [status, setStatus] = useState<OrderStatus | 'check' | ''>(params.has('check') ? 'check' : '');
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(typed.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [typed]);

  const query = new URLSearchParams({ page: String(page), search, ...(status === 'check' ? { check: '1' } : status ? { status } : {}) });
  const { data, error } = useShopData<OrderPage>(`/orders?${query}`);
  const all = Object.values(data?.counts ?? {}).reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader title="Orders">
        <Link href="/orders/incomplete" className={buttonClass('secondary')}>Incomplete orders</Link>
        <Link href="/orders/new" className={buttonClass()}>Add order</Link>
      </PageHeader>
      <input
        type="search"
        aria-label="Search orders"
        placeholder="Search by order number, phone or name"
        className={inputClass}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
      />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {(['', 'check', ...ORDER_STATUSES] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => {
              setStatus(s);
              setPage(1);
            }}
            className={`h-10 shrink-0 rounded-full border px-4 text-sm font-semibold ${status === s ? 'border-ink bg-ink text-white' : 'border-line bg-white text-slate hover:border-ink'}`}
          >
            {s === 'check' ? 'To check' : s ? ORDER_LABELS[s] : 'All'}{' '}
            <span className="font-normal tabular-nums">{s === 'check' ? (data?.toCheck ?? 0) : s ? (data?.counts[s] ?? 0) : all}</span>
          </button>
        ))}
      </div>
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <p className="text-slate">Loading orders…</p>}
      {data?.orders.length === 0 && (
        <Empty
          title={search || status ? 'No matching orders' : 'No orders yet'}
          text={search || status ? 'Try another search or status.' : 'Orders from your shop appear here. You can also add ones you take by phone or Messenger.'}
        />
      )}
      {!!data?.orders.length && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {data.orders.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 p-4 hover:bg-paper md:grid-cols-[1.2fr_1.6fr_auto_96px]">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{o.name}</span>
                  <span className="block text-sm text-muted">#{o.number}, {dateTime(o.createdAt)}</span>
                </span>
                <span className="order-3 col-span-2 min-w-0 text-sm text-slate md:order-none md:col-span-1">
                  <span className="block truncate">{o.summary.map((i) => `${i.quantity} × ${i.name}${i.variantName ? ` (${i.variantName})` : ''}`).join(', ')}</span>
                  <span className="block truncate text-muted">{districtName(o.district)}</span>
                </span>
                <span className="order-4 flex gap-1.5 md:order-none md:justify-end">
                  {o.status === 'new' && <RiskBadge level={o.riskLevel} />}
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
          <Button kind="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</Button>
          <span className="text-sm text-muted">Page {data.page} of {data.pages}</span>
          <Button kind="secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Older</Button>
        </div>
      )}
    </>
  );
}
