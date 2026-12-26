'use client';

import { PLANS, PLAN_NAMES, REPORT_REASON_NAMES, formatTaka, type Plan } from '@sellora/shared';
import { BackArrow, Card, ErrorNote, PageHeader, Skeleton, backClass, dateTime, inputClass } from '@sellora/ui';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Act, PaymentBadge, PlanBadge } from '@/components/bits';
import { api, day, dollars, useAdmin, words, type ShopDetail } from '@/lib/api';

const ROLES: Record<string, string> = { owner: 'Owner', manager: 'Manager', order_handler: 'Order handler' };

export default function ShopPage() {
  const { id } = useParams<{ id: string }>();
  const { data: s, setData, error } = useAdmin<ShopDetail>(`/shops/${id}`);
  const [days, setDays] = useState('7');
  const [credits, setCredits] = useState('50');
  const [plan, setPlan] = useState<Plan>('starter');
  if (!s) return error ? <ErrorNote>{error}</ErrorNote> : <Skeleton label="Loading…" />;
  const act = (what: string, body: object = {}) => async (note: string) => setData(await api<ShopDetail>(`/admin/shops/${id}/${what}`, 'POST', { ...body, note }));
  const row = 'flex justify-between gap-6 py-2';
  return (
    <>
      <Link href="/shops" className={backClass}><BackArrow />All shops</Link>
      <PageHeader title={s.name} note={<a href={s.url} target="_blank" rel="noreferrer" className="hover:underline">{s.url.replace(/^https?:\/\//, '')}</a>}><PlanBadge status={s.subscription.status} suspended={s.suspended} /></PageHeader>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Plan">
          {s.deleteAt && <p className="rounded-xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger">Closed. Everything is deleted on {day(s.deleteAt)}.</p>}
          <dl className="divide-y divide-line text-sm">
            <div className={row}><dt className="text-slate">Plan</dt><dd className="font-semibold">{PLAN_NAMES[s.subscription.plan]}, {s.subscription.cycle}</dd></div>
            <div className={row}><dt className="text-slate">Until</dt><dd className="font-semibold">{day(s.subscription.periodEnd)}</dd></div>
            {s.subscription.nextPlan && <div className={row}><dt className="text-slate">Next period</dt><dd className="font-semibold">{PLAN_NAMES[s.subscription.nextPlan]}</dd></div>}
            {s.parent && <div className={row}><dt className="text-slate">Paid by</dt><dd><Link href={`/shops/${s.parent.id}`} className="font-semibold text-brand">{s.parent.name}</Link></dd></div>}
            {s.children.map((c) => <div key={c.id} className={row}><dt className="text-slate">Also covers</dt><dd><Link href={`/shops/${c.id}`} className="font-semibold text-brand">{c.name}</Link></dd></div>)}
            <div className={row}><dt className="text-slate">AI credits</dt><dd className="font-semibold">{s.credits}</dd></div>
            <div className={row}><dt className="text-slate">AI cost, 30 days</dt><dd className="font-semibold">{dollars(s.ai.cost)}</dd></div>
          </dl>
          <div className="flex flex-wrap gap-2">
            {!s.parent && <Act label="Move the end date" field={<input type="number" aria-label="Days" value={days} onChange={(e) => setDays(e.target.value)} className={inputClass} title="Days to add. A minus takes days away" />} run={act('extend', { days: Number(days) })} />}
            {!s.parent && <Act label="Change plan" field={<select aria-label="Plan" value={plan} onChange={(e) => setPlan(e.target.value as Plan)} className={inputClass}>{PLANS.map((p) => <option key={p} value={p}>{PLAN_NAMES[p]}</option>)}</select>} run={act('plan', { plan })} />}
            <Act label="Give credits" field={<input type="number" min={1} aria-label="Credits" value={credits} onChange={(e) => setCredits(e.target.value)} className={inputClass} />} run={act('credits', { credits: Number(credits) })} />
            {s.deleteAt ? <Act label="Do not delete it" run={act('keep')} /> : (s.suspended || s.subscription.status === 'expired') && <Act label="Delete in 30 days" danger note="Reason, for the log. The owner gets an SMS and can still come back" run={act('delete')} />}
            {s.suspended ? <Act label="Open again" run={act('reactivate')} /> : <Act label="Close this shop" danger note="Reason, for the log. The seller sees that we closed the shop" run={act('suspend')} />}
          </div>
        </Card>
        <Card title="Shop">
          <dl className="divide-y divide-line text-sm">
            <div className={row}><dt className="text-slate">Opened</dt><dd className="font-semibold">{day(s.createdAt)}</dd></div>
            <div className={row}><dt className="text-slate">Products</dt><dd className="font-semibold">{s.counts.products}</dd></div>
            <div className={row}><dt className="text-slate">Orders</dt><dd className="font-semibold">{s.counts.orders} ({s.counts.orders30} in 30 days)</dd></div>
            <div className={row}><dt className="text-slate">Posts</dt><dd className="font-semibold">{s.counts.posts}</dd></div>
            {s.domain && <div className={row}><dt className="text-slate">Own domain</dt><dd className="font-semibold">{s.domain.host}, {s.domain.status}</dd></div>}
            {s.channels.map((c, i) => <div key={i} className={row}><dt className="text-slate">{c.kind === 'facebook' ? 'Facebook Page' : 'WhatsApp'}</dt><dd className="text-right font-semibold">{c.name}{c.problem && <span className="block font-normal text-danger">{c.problem}</span>}</dd></div>)}
            {s.members.map((m) => <div key={m.phone} className={row}><dt className="text-slate">{ROLES[m.role]}</dt><dd className="font-semibold">{m.name && `${m.name}, `}{m.phone}</dd></div>)}
          </dl>
        </Card>
        <Card title="Payments">
          {s.payments.length ? <ul className="divide-y divide-line text-sm">{s.payments.map((p) => <li key={p.id} className={row}><span><Link href={`/payments?status=${p.status}`} className="font-semibold">{p.title}</Link><span className="block text-muted">{dateTime(p.createdAt)}</span></span><span className="flex items-center gap-3"><PaymentBadge status={p.status} />{formatTaka(p.amount)}</span></li>)}</ul> : <p className="text-sm text-slate">No payments yet.</p>}
        </Card>
        <Card title="Reports">
          {s.reports.length ? <ul className="divide-y divide-line text-sm">{s.reports.map((r) => <li key={r.id} className="py-2"><p className="font-semibold">{REPORT_REASON_NAMES[r.reason].en}</p><p className="whitespace-pre-line text-slate">{r.text}</p><p className="text-muted">{dateTime(r.createdAt)}. {r.answer ?? 'Open'}</p></li>)}</ul> : <p className="text-sm text-slate">Nobody complained about this shop.</p>}
        </Card>
        <Card title="Log">
          <ul className="divide-y divide-line text-sm">{s.log.map((l) => <li key={l.id} className="py-2"><span className="inline-block font-semibold first-letter:uppercase">{words(l.action)}</span>{l.note && `: ${l.note}`}<span className="block text-muted">{dateTime(l.createdAt)}{l.who && `, ${l.who}`}</span></li>)}</ul>
        </Card>
        <Card title="Credit history">
          <ul className="divide-y divide-line text-sm tabular-nums">{s.ledger.map((l, i) => <li key={i} className={row}><span><span className="inline-block first-letter:uppercase">{words(l.reason)}</span><span className="block text-muted">{dateTime(l.createdAt)}</span></span><span className="font-semibold">{l.delta > 0 ? `+${l.delta}` : l.delta}</span></li>)}</ul>
        </Card>
      </div>
    </>
  );
}
