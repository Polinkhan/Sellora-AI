'use client';

import { formatTaka } from '@sellora/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, Button, Empty, ErrorNote, PageHeader, dateTime, inputClass } from '@/components/ui';
import type { CustomerPage } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShopData } from '@/lib/shop';

const SORTS = { recent: 'Newest order', orders: 'Most orders', spent: 'Highest spending' };

export default function CustomersPage() {
  const t = useT();
  const [typed, setTyped] = useState('');
  const [query, setQuery] = useState({ search: '', sort: 'recent', page: 1 });

  useEffect(() => {
    const timer = setTimeout(() => setQuery((q) => (q.search === typed.trim() ? q : { ...q, search: typed.trim(), page: 1 })), 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const { data, error } = useShopData<CustomerPage>(`/customers?${new URLSearchParams({ ...query, page: String(query.page) })}`);

  return (
    <>
      <PageHeader title={t('Customers')} note={t('Everyone who has ordered from your shop.')} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <input type="search" aria-label={t('Search customers')} placeholder={t('Search by name or phone')} className={inputClass} value={typed} onChange={(e) => setTyped(e.target.value)} />
        <select aria-label={t('Sort by')} className={`${inputClass} sm:w-52`} value={query.sort} onChange={(e) => setQuery({ ...query, sort: e.target.value, page: 1 })}>
          {Object.entries(SORTS).map(([k, label]) => <option key={k} value={k}>{t(label)}</option>)}
        </select>
      </div>
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <p className="text-slate">{t('Loading…')}</p>}
      {data?.customers.length === 0 && (
        <Empty title={query.search ? t('No matching customers') : t('No customers yet')} text={query.search ? t('Try another name or number.') : t('Buyers appear here after their first order.')} />
      )}
      {!!data?.customers.length && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {data.customers.map((c) => (
            <li key={c.id}>
              <Link href={`/customers/${c.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 p-4 hover:bg-paper md:grid-cols-[1.4fr_1fr_1fr_110px]">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{c.name}</span>
                  <span className="block text-sm text-muted">{c.phone}</span>
                </span>
                <span className="hidden text-sm text-slate md:block">{dateTime(c.lastOrderAt)}</span>
                <span className="col-start-1 flex flex-wrap items-center gap-1.5 text-sm text-slate md:col-start-auto">
                  {t('Orders: {n}', { n: c.orders })}
                  {c.returned > 0 && <Badge tone="danger">{t('Returned: {n}', { n: c.returned })}</Badge>}
                </span>
                <span className="col-start-2 row-start-1 text-right font-semibold tabular-nums md:col-start-auto md:row-start-auto">{formatTaka(c.spent)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data && data.pages > 1 && (
        <div className="flex items-center justify-between">
          <Button kind="secondary" disabled={query.page <= 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}>{t('Previous')}</Button>
          <span className="text-sm text-muted">{t('Page {n} of {total}', { n: data.page, total: data.pages })}</span>
          <Button kind="secondary" disabled={query.page >= data.pages} onClick={() => setQuery({ ...query, page: query.page + 1 })}>{t('Next')}</Button>
        </div>
      )}
    </>
  );
}
