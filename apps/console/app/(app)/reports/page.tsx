'use client';

import { DISTRICTS, REPORT_DAYS, SOURCE_NAMES, bestHour, formatTaka, type Report } from '@sellora/shared';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Columns, Share } from '@/components/chart';
import { Card, Empty, ErrorNote, PageHeader, buttonClass } from '@/components/ui';
import { useLanguage, useT } from '@/lib/i18n';
import { useShopData } from '@/lib/shop';

type Full = Extract<Report, { inPlan: true }>;

export default function ReportsPage() {
  const t = useT();
  const [days, setDays] = useState<(typeof REPORT_DAYS)[number]>(30);
  const { data, error } = useShopData<Report>(`/reports?days=${days}`);
  const loading = !!data && data.inPlan && data.days.length !== days;
  return (
    <>
      <PageHeader title={t('Reports')} note={t('Which visits, posts and products turn into orders.')} />
      <ErrorNote>{error && t(error)}</ErrorNote>
      {!data && !error && <p className="text-slate">{t('Loading your report…')}</p>}
      {data && !data.inPlan && (
        <Empty title={t('See what sells and why')} text={t('Visitors, orders per 100 visitors, best posts, and where parcels come back. Visits are counted already, so your report starts with the past weeks. Part of the Pro plan.')}>
          <Link href="/settings/plan" className={buttonClass()}>{t('See plans')}</Link>
        </Empty>
      )}
      {data?.inPlan && (
        <>
          <div role="group" aria-label={t('Period')} className="flex w-fit rounded-xl border border-line bg-white p-1">
            {REPORT_DAYS.map((d) => (
              <button key={d} type="button" aria-pressed={d === days} onClick={() => setDays(d)} className={`h-9 rounded-lg px-4 text-sm font-semibold ${d === days ? 'bg-brand-tint text-brand' : 'text-slate hover:text-ink'}`}>{t('{n} days', { n: d })}</button>
            ))}
          </div>
          <div aria-busy={loading} className={`flex flex-col gap-6 ${loading ? 'opacity-50' : ''}`}><Numbers r={data} /></div>
        </>
      )}
    </>
  );
}

const DAY = 24 * 60 * 60_000;

function Numbers({ r }: { r: Full }) {
  const t = useT();
  const { language } = useLanguage();
  const { now, before } = r;
  const number = (n: number) => n.toLocaleString('en-IN');
  const day = (iso: string) => new Date(iso).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const rate = (x: Full['now']) => (x.visitors ? Math.round((x.shopOrders / x.visitors) * 1000) / 10 : null);
  const visitors = r.sources.reduce((n, s) => n + s.visitors, 0);
  const best = bestHour(r.hours);
  const hour = (h: number) => new Date(Date.UTC(2026, 0, 1, h % 24)).toLocaleTimeString(language === 'bn' ? 'bn-BD' : 'en-US', { hour: 'numeric', timeZone: 'UTC' });
  const since = Math.round((Date.parse(r.to) - Date.parse(r.from)) / DAY) + 1;
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t('Sales')} value={formatTaka(now.sales)} now={now.sales} before={before.sales} />
        <Stat label={t('Orders')} value={number(now.orders)} now={now.orders} before={before.orders} />
        <Stat label={t('Visitors')} value={number(now.visitors)} now={now.visitors} before={before.visitors} />
        <Stat label={t('Orders per 100 visitors')} value={rate(now) === null ? '–' : String(rate(now))} now={rate(now) ?? 0} before={rate(before) ?? 0} />
      </dl>
      <p className="-mt-3 text-sm text-muted">{t('Compared with the {n} days before. Cancelled orders are left out.', { n: since })}</p>

      <section className="rounded-2xl border border-line bg-white p-5"><Columns title={t('Sales per day')} unit={t('Sales')} points={r.days.map((d) => ({ label: day(d.day), value: d.sales }))} format={(n) => formatTaka(n)} short={(n) => (n >= 10_000_000 ? `৳${number(Math.round(n / 1_000_000) / 100)}L` : n >= 1_000_000 ? `৳${number(Math.round(n / 10_000) / 10)}K` : formatTaka(n))} /></section>
      <section className="rounded-2xl border border-line bg-white p-5"><Columns title={t('Visitors per day')} unit={t('Visitors')} points={r.days.map((d) => ({ label: day(d.day), value: d.visitors }))} format={number} /></section>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title={t('From visit to order')}>
          <ul className="flex flex-col gap-4">
            {([['Visited your shop', now.visitors], ['Began the order form', now.starts], ['Ordered', now.shopOrders]] as const).map(([label, n]) => (
              <li key={label} className="flex flex-col gap-1.5"><Row name={t(label)} value={number(n)} /><Share value={n} max={Math.max(now.visitors, now.starts, now.shopOrders)} /></li>
            ))}
          </ul>
          <p className="text-sm text-slate">{t('Orders you add by hand are not in this list.')}</p>
        </Card>
        <Card title={t('Where visitors come from')}>
          {r.sources.length ? (
            <ul className="flex flex-col gap-4">
              {r.sources.map((s) => <li key={s.source} className="flex flex-col gap-1.5"><Row name={t(SOURCE_NAMES[s.source])} value={`${Math.round((s.visitors / visitors) * 100)}%`} /><Share value={s.visitors} max={visitors} /></li>)}
            </ul>
          ) : <Nothing>{t('No visits yet. Share your shop link to get the first ones.')}</Nothing>}
        </Card>
      </div>

      <Table title={t('Products')} heads={[t('Product'), t('Page views'), t('Sold'), t('Sales')]} none={t('Nothing was seen or sold in these days.')} rows={r.products.map((p) => ({ key: p.id, href: `/products/${p.id}`, cells: [p.name, number(p.views), number(p.sold), formatTaka(p.sales)] }))} />
      <Table title={t('Posts')} heads={[t('Post'), t('Opened'), t('Orders'), t('Sales')]} none={t('No post brought visitors yet. Use the link from the post, so its orders are counted.')} rows={r.posts.map((p) => ({ key: p.id, href: `/posts/${p.id}`, cells: [p.name, number(p.visits), number(p.orders), formatTaka(p.sales)] }))} />
      <Table
        title={t('Delivery by district')}
        heads={[t('District'), t('Delivered'), t('Returned'), t('Came back')]}
        none={t('No parcel has arrived or come back yet.')}
        rows={r.districts.map((d) => ({ key: d.district, cells: [DISTRICTS.find((x) => x.id === d.district)?.[language] ?? d.district, number(d.delivered), number(d.returned), `${Math.round((d.returned / (d.delivered + d.returned)) * 100)}%`] }))}
      />

      <div className="grid gap-6 md:grid-cols-[2fr_1fr]">
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
          <Columns title={t('Orders by hour')} unit={t('Orders')} points={r.hours.map((value, h) => ({ label: hour(h), value }))} format={number} />
          <p className="text-sm text-slate">{best.known ? t('Most buyers order from {hour}. Post about an hour earlier.', { hour: hour(best.hour) }) : t('There are too few orders to see a pattern. Until then, 7 to 9 in the evening is a good time to post.')}</p>
        </section>
        <Card title={t('Buyers')}>
          <dl className="flex flex-col gap-4">
            <div><dt className="text-sm text-muted">{t('Ordered for the first time')}</dt><dd className="text-2xl font-bold tracking-tight">{number(r.buyers.first)}</dd></div>
            <div><dt className="text-sm text-muted">{t('Came back to order again')}</dt><dd className="text-2xl font-bold tracking-tight">{number(r.buyers.again)}</dd></div>
          </dl>
        </Card>
      </div>
    </>
  );
}

function Stat({ label, value, now, before }: { label: string; value: string; now: number; before: number }) {
  const t = useT();
  const change = before ? Math.round(((now - before) / before) * 100) : null;
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <dt className="text-sm font-medium text-muted">{label}</dt>
      <dd className="mt-2 text-2xl font-bold tracking-tight">{value}</dd>
      <dd className={`mt-1 text-sm ${change === null || change === 0 ? 'text-muted' : change > 0 ? 'text-brand' : 'text-danger'}`}>{change === null ? t('Nothing to compare yet') : change === 0 ? t('Same as before') : change > 0 ? t('{n}% more', { n: change }) : t('{n}% less', { n: -change })}</dd>
    </div>
  );
}

const Row = ({ name, value }: { name: string; value: string }) => <span className="flex justify-between gap-4 text-sm"><span className="font-semibold">{name}</span><span className="tabular-nums">{value}</span></span>;
const Nothing = ({ children }: { children: ReactNode }) => <p className="text-sm text-slate">{children}</p>;

function Table({ title, heads, rows, none }: { title: string; heads: string[]; none: string; rows: { key: string; href?: string; cells: string[] }[] }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      <h2 className="px-5 pt-5 text-base font-bold">{title}</h2>
      {!rows.length ? <div className="px-5 pb-5 pt-3"><Nothing>{none}</Nothing></div> : (
        <div className="overflow-x-auto">
          <table className="mt-2 w-full text-sm">
            <thead><tr className="border-b border-line text-muted">{heads.map((h, i) => <th key={h} scope="col" className={`px-2 py-2 font-medium sm:px-3 first:pl-5 last:pr-5 ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.key}>
                  {r.cells.map((c, i) => i ? <td key={i} className="whitespace-nowrap px-2 py-3 text-right tabular-nums sm:px-3 last:pr-5">{c}</td> : <th key={i} scope="row" className="min-w-28 py-3 pl-5 pr-2 text-left font-semibold">{r.href ? <Link href={r.href} className="hover:text-brand hover:underline">{c}</Link> : c}</th>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
