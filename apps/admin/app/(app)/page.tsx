'use client';

import { PLAN_NAMES, SWITCHES, formatTaka } from '@sellora/shared';
import { Card, ErrorNote, PageHeader } from '@sellora/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Table } from '@/components/bits';
import { dollars, useAdmin, type Overview } from '@/lib/api';

export default function OverviewPage() {
  const { data, error } = useAdmin<Overview>('/overview');
  if (!data) return error ? <ErrorNote>{error}</ErrorNote> : <p className="text-slate">Loading…</p>;
  const { todo, failedToday } = data;
  const work = [
    todo.review > 0 && <Link key="p" href="/payments?status=review">Payments to look at: {todo.review}</Link>,
    todo.reports > 0 && <Link key="r" href="/reports">Open reports: {todo.reports}</Link>,
    ...data.off.map((s) => <Link key={s.key} href="/switches">{SWITCHES[s.key].name}: switched off{s.note && ` (${s.note})`}</Link>),
  ].filter(Boolean) as ReactNode[];
  const numbers: [string, string, string][] = [
    ['Income this month', formatTaka(data.revenue.month), `${formatTaka(data.revenue.lastMonth)} last month`],
    ['New shops', String(data.newShops), 'in 7 days'],
    ['Orders', data.orders.toLocaleString('en'), 'in 30 days, all shops'],
    ['AI cost this month', dollars(data.aiCost), 'paid to Anthropic and others'],
  ];
  return (
    <>
      <PageHeader title="Overview" />
      <Card title="To do">
        {work.length ? <ul className="flex flex-col gap-2 text-sm font-semibold text-brand">{work.map((w, i) => <li key={i}>{w}</li>)}</ul> : <p className="text-sm text-slate">Nothing waits for you.</p>}
      </Card>
      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {numbers.map(([label, value, note]) => (
          <div key={label} className="rounded-2xl border border-line bg-white p-5"><dt className="text-sm text-slate">{label}</dt><dd className="mt-1 text-2xl font-bold tabular-nums tracking-tight">{value}<span className="mt-1 block text-sm font-normal tracking-normal text-muted">{note}</span></dd></div>
        ))}
      </dl>
      <Table head={['Plan', 'Trial', 'Active', 'Payment due', 'Paused']} empty="No shops yet.">
        {data.plans.map((p) => (
          <tr key={p.plan}><td className="font-semibold">{PLAN_NAMES[p.plan]}</td>{(['trial', 'active', 'grace', 'expired'] as const).map((s) => <td key={s}>{p[s] ? <Link className="text-brand hover:underline" href={`/shops?plan=${p.plan}&status=${s}`}>{p[s]}</Link> : 0}</td>)}</tr>
        ))}
      </Table>
      <Card title="Failed in the last day">
        <p className="text-sm text-slate">AI jobs: {failedToday.ai}. Facebook posts: {failedToday.posts}. WhatsApp messages: {failedToday.messages}. A sudden jump usually means the service behind it is down.</p>
      </Card>
    </>
  );
}
