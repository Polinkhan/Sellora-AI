'use client';

import { PLAN_FEATURES, PLAN_NAMES, type Plan } from '@sellora/shared';
import { Card, ErrorNote, PageHeader, Skeleton } from '@sellora/ui';
import Link from 'next/link';
import { Table } from '@/components/bits';
import { dollars, useAdmin } from '@/lib/api';

type Row = { key: string; cost: number; calls: number };
type Ai = { days: Row[]; plans: (Row & { shops: number })[]; tasks: Row[]; shops: (Row & { name: string })[]; jobs: { type: string; jobs: number; failed: number; credits: number }[] };
/** Assumed in the masterplan. Only used to compare cost with price. */
const TAKA_PER_DOLLAR = 122;

export default function AiPage() {
  const { data, error } = useAdmin<Ai>('/ai');
  if (!data) return error ? <ErrorNote>{error}</ErrorNote> : <Skeleton label="Loading…" />;
  const total = data.days.reduce((n, d) => n + d.cost, 0);
  const most = Math.max(...data.days.map((d) => d.cost), 0.01);
  return (
    <>
      <PageHeader title="AI cost" note={`${dollars(total)} in the last 30 days`} />
      <Card title="Each day">
        {data.days.length ? (
          <ul className="flex flex-col gap-1.5 text-sm tabular-nums">
            {data.days.map((d) => <li key={d.key} className="flex items-center gap-3"><span className="w-24 shrink-0 text-muted">{d.key}</span><span className="h-3 rounded-r bg-brand" style={{ width: `${(d.cost / most) * 60}%`, minWidth: 2 }} /><span>{dollars(d.cost)}</span></li>)}
          </ul>
        ) : <p className="text-[15px] leading-6 text-muted">No AI work in 30 days.</p>}
      </Card>
      <h2 className="-mb-2 mt-2 text-lg font-semibold tracking-tight">By plan</h2>
      <Table head={['Plan', 'Shops using AI', 'Cost', 'Per shop', 'Of the monthly price']} empty="No AI work in 30 days.">
        {data.plans.map((p) => {
          const each = p.cost / p.shops;
          return <tr key={p.key}><td className="font-semibold">{PLAN_NAMES[p.key as Plan]}</td><td>{p.shops}</td><td>{dollars(p.cost)}</td><td>{dollars(each)}</td><td>{((each * TAKA_PER_DOLLAR * 100) / PLAN_FEATURES[p.key as Plan].monthly * 100).toFixed(1)}%</td></tr>;
        })}
      </Table>
      <h2 className="-mb-2 mt-2 text-lg font-semibold tracking-tight">By job</h2>
      <Table head={['Job', 'Started', 'Failed', 'Credits used']} empty="No AI work in 30 days.">
        {data.jobs.map((j) => <tr key={j.type}><td className="font-semibold">{j.type}</td><td>{j.jobs}</td><td>{j.failed}</td><td>{j.credits}</td></tr>)}
      </Table>
      <h2 className="-mb-2 mt-2 text-lg font-semibold tracking-tight">By model call</h2>
      <Table head={['Task and model', 'Calls', 'Cost', 'Per call']} empty="No AI work in 30 days.">
        {data.tasks.map((r) => <tr key={r.key}><td className="font-semibold">{r.key}</td><td>{r.calls}</td><td>{dollars(r.cost)}</td><td>${(r.cost / r.calls).toFixed(4)}</td></tr>)}
      </Table>
      <h2 className="-mb-2 mt-2 text-lg font-semibold tracking-tight">Shops that cost the most</h2>
      <Table head={['Shop', 'Calls', 'Cost']} empty="No AI work in 30 days.">
        {data.shops.map((r) => <tr key={r.key}><td><Link href={`/shops/${r.key}`} className="font-medium hover:text-brand">{r.name}</Link></td><td>{r.calls}</td><td>{dollars(r.cost)}</td></tr>)}
      </Table>
    </>
  );
}
