'use client';

import { formatTaka } from '@sellora/shared';
import { Card, ErrorNote, PageHeader, Skeleton, dateTime } from '@sellora/ui';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Act, Pager, PaymentBadge, Table } from '@/components/bits';
import { api, useAdmin, type Payment } from '@/lib/api';

/** A deleted shop has no page any more. */
const ShopName = ({ p }: { p: Row }) => (p.shopId ? <Link href={`/shops/${p.shopId}`} className="font-semibold text-brand hover:underline">{p.shop}</Link> : <span>{p.shop} (deleted)</span>);

type Row = Payment & { shopId: string | null; shop: string };
const TABS = [['', 'Arrived'], ['review', 'Needs a look'], ['pending', 'Waiting'], ['failed', 'Failed'], ['refunded', 'Refunded']] as const;

export default function PaymentsPage() {
  return <Suspense><Payments /></Suspense>;
}

function Payments() {
  const router = useRouter();
  const params = useSearchParams();
  const status = params.get('status') ?? '';
  const { data, error, reload } = useAdmin<{ pages: number; payments: Row[] }>(`/payments?${params}`);
  const act = (p: Row, what: string) => async (note: string) => {
    await api(`/admin/payments/${p.id}/${what}`, 'POST', { note });
    reload();
  };
  return (
    <>
      <PageHeader title="Payments" />
      <div className="flex flex-wrap gap-1">{TABS.map(([key, label]) => <Link key={key} href={key ? `/payments?status=${key}` : '/payments'} aria-current={status === key ? 'page' : undefined} className={`flex h-10 items-center rounded-[10px] px-3.5 text-sm font-semibold transition-colors ${status === key ? 'bg-brand text-white' : 'text-slate hover:bg-ink/5 hover:text-ink'}`}>{label}</Link>)}</div>
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <Skeleton label="Loading…" />}
      {status === 'review' && data?.payments.map((p) => (
        <Card key={p.id} title={`${formatTaka(p.amount)}, ${p.title}`}>
          <p className="text-sm text-slate"><ShopName p={p} />, {dateTime(p.paidAt ?? p.createdAt)}, {p.method}, {p.reference}</p>
          <p className="text-sm font-medium text-danger">{p.problem}</p>
          <p className="text-sm text-slate">Compare it with the SSLCommerz panel. For a risky card, call the owner first.</p>
          <div className="flex flex-wrap gap-2">
            <Act label="It is fine, give them what they paid for" run={act(p, 'approve')} />
            <Act label="Mark as refunded" danger note="Reason. Send the money back in the SSLCommerz panel first" run={act(p, 'refund')} />
          </div>
        </Card>
      ))}
      {data && status !== 'review' && (
        <Table head={['Receipt', 'Shop', 'For', 'Amount', 'Status', 'When', 'Paid with', '']} empty="No payments here.">
          {data.payments.map((p) => (
            <tr key={p.id}>
              <td>SA-{String(p.number).padStart(6, '0')}</td>
              <td><ShopName p={p} /></td>
              <td>{p.title}</td>
              <td>{formatTaka(p.amount)}</td>
              <td><PaymentBadge status={p.status} /></td>
              <td>{dateTime(p.paidAt ?? p.createdAt)}</td>
              <td>{p.method}</td>
              <td>{p.status === 'paid' && <Act label="Mark as refunded" danger note="Reason. Send the money back in the SSLCommerz panel first" run={act(p, 'refund')} />}</td>
            </tr>
          ))}
        </Table>
      )}
      {data && status === 'review' && !data.payments.length && <p className="text-sm text-slate">Nothing waits for you.</p>}
      {data && <Pager page={Number(params.get('page') ?? 1)} pages={data.pages} go={(p) => router.replace(`/payments?${new URLSearchParams({ ...(status ? { status } : {}), page: String(p) })}`)} />}
    </>
  );
}
