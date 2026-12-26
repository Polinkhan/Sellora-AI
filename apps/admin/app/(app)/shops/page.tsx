'use client';

import { PLANS, PLAN_NAMES } from '@sellora/shared';
import { ErrorNote, PageHeader, Skeleton, inputClass } from '@sellora/ui';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Pager, PlanBadge, Table } from '@/components/bits';
import { STATUS_NAMES, day, useAdmin, type ShopRow } from '@/lib/api';

export default function ShopsPage() {
  return <Suspense><Shops /></Suspense>;
}

function Shops() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const { data, error } = useAdmin<{ total: number; pages: number; shops: ShopRow[] }>(`/shops?${params}`);
  const go = (change: Record<string, string>) => {
    const next = new URLSearchParams(params);
    if (!('page' in change)) next.delete('page');
    for (const [k, v] of Object.entries(change)) if (v) next.set(k, v); else next.delete(k);
    router.replace(`/shops?${next}`);
  };
  useEffect(() => {
    if (q === (params.get('q') ?? '')) return;
    const timer = setTimeout(() => go({ q }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing starts a search
  }, [q]);
  const select = `${inputClass} !w-auto`;
  return (
    <>
      <PageHeader title="Shops" note={data ? `${data.total.toLocaleString('en')} found` : undefined} />
      <div className="flex flex-wrap gap-3">
        <input type="search" aria-label="Search" placeholder="Name, link, domain or owner's phone" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputClass} min-w-0 sm:!w-auto sm:flex-1`} />
        <select aria-label="Status" value={params.get('status') ?? ''} onChange={(e) => go({ status: e.target.value })} className={select}>
          <option value="">Any status</option>
          {Object.entries(STATUS_NAMES).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
          <option value="suspended">Closed by us</option>
        </select>
        <select aria-label="Plan" value={params.get('plan') ?? ''} onChange={(e) => go({ plan: e.target.value })} className={select}>
          <option value="">Any plan</option>
          {PLANS.map((p) => <option key={p} value={p}>{PLAN_NAMES[p]}</option>)}
        </select>
      </div>
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <Skeleton label="Loading…" />}
      {data && (
        <Table head={['Shop', 'Owner', 'Plan', 'Until', 'Products', 'Orders', 'Opened']} empty="No shop matches this.">
          {data.shops.map((s) => (
            <tr key={s.id}>
              <td><Link href={`/shops/${s.id}`} className="font-semibold text-brand hover:underline">{s.name}</Link><span className="block text-muted">{s.subdomain}</span></td>
              <td>{s.owner}</td>
              <td><span className="flex items-center gap-2">{PLAN_NAMES[s.plan]}<PlanBadge status={s.status} suspended={s.suspended} /></span></td>
              <td>{s.covered ? 'Other shop pays' : day(s.periodEnd)}</td>
              <td>{s.products}</td>
              <td>{s.orders}</td>
              <td>{day(s.createdAt)}</td>
            </tr>
          ))}
        </Table>
      )}
      {data && <Pager page={Number(params.get('page') ?? 1)} pages={data.pages} go={(p) => go({ page: String(p) })} />}
    </>
  );
}
