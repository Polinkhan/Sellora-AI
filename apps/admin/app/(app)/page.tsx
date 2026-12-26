'use client';

import { PLAN_NAMES, SWITCHES, formatTaka } from '@sellora/shared';
import { Card, ErrorNote, PageHeader, Skeleton } from '@sellora/ui';
import { ChevronRight, CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { Table } from '@/components/bits';
import { dollars, useAdmin, type Overview } from '@/lib/api';

export default function OverviewPage() {
  const { data, error } = useAdmin<Overview>('/overview');
  if (!data) return error ? <ErrorNote>{error}</ErrorNote> : <Skeleton label="Loading…" />;
  const { todo, failedToday } = data;
  const work: { key: string; href: string; text: string; note?: string }[] = [
    ...(todo.review > 0 ? [{ key: 'review', href: '/payments?status=review', text: `Payments to look at: ${todo.review}` }] : []),
    ...(todo.reports > 0 ? [{ key: 'reports', href: '/reports', text: `Open reports: ${todo.reports}` }] : []),
    ...data.off.map((s) => ({ key: s.key, href: '/switches', text: `${SWITCHES[s.key].name}: switched off`, note: s.note })),
  ];
  const numbers: [string, string, string][] = [
    ['New shops', String(data.newShops), 'in 7 days'],
    ['Orders', data.orders.toLocaleString('en'), 'in 30 days, all shops'],
    ['AI cost this month', dollars(data.aiCost), 'paid to Anthropic and others'],
  ];
  return (
    <>
      <PageHeader title="Overview" />
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <section className="flex flex-col justify-between gap-10 rounded-[20px] bg-deep p-6 text-white sm:p-7">
          <div>
            <h2 className="text-[15px] font-medium text-white/65">Income this month</h2>
            <p className="mt-1 text-5xl font-semibold tracking-[-0.035em] tabular-nums">{formatTaka(data.revenue.month)}</p>
            <p className="mt-2 text-sm text-white/65">{formatTaka(data.revenue.lastMonth)} last month</p>
          </div>
          <dl className="grid gap-x-6 gap-y-5 border-t border-white/12 pt-5 sm:grid-cols-3">
            {numbers.map(([label, value, note]) => (
              <div key={label}><dt className="text-sm text-white/65">{label}</dt><dd className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">{value}<span className="block text-xs font-normal tracking-normal text-white/60">{note}</span></dd></div>
            ))}
          </dl>
        </section>
        <Card title="To do">
          {work.length ? (
            <ul className="-mx-2 flex flex-col">
              {work.map((w) => (
                <li key={w.key}><Link href={w.href} className="group flex min-h-12 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-paper"><span aria-hidden className="size-2 shrink-0 rounded-full bg-warn" /><span className="min-w-0 flex-1 text-[15px] font-medium">{w.text}{w.note && <span className="block text-sm font-normal text-muted">{w.note}</span>}</span><ChevronRight aria-hidden size={17} className="text-muted" /></Link></li>
              ))}
            </ul>
          ) : <p className="flex items-center gap-2.5 text-[15px] text-slate"><CircleCheck aria-hidden size={19} className="text-brand" />Nothing waits for you.</p>}
        </Card>
      </div>
      <h2 className="-mb-2 mt-2 text-lg font-semibold tracking-tight">Shops by plan</h2>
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
