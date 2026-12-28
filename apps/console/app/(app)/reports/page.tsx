'use client';

import { DISTRICTS, REPORT_DAYS, SOURCE_NAMES, bestHour, profitOf, type Report } from '@sellora/shared';
import { BarChart3 } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Columns, Share, Trend } from '@/components/chart';
import { Card, CardTop, Empty, ErrorNote, PageHeader, Segments, Skeleton, buttonClass } from '@/components/ui';
import { useLanguage, useT, formatNumber, formatTaka, hourOfDay } from '@/lib/i18n';
import { useShopData } from '@/lib/shop';

type Full = Extract<Report, { inPlan: true }>;

export default function ReportsPage() {
  const t = useT();
  const [days, setDays] = useState<(typeof REPORT_DAYS)[number]>(30);
  const { data, error } = useShopData<Report>(`/reports?days=${days}`);
  const loading = !!data && data.inPlan && data.days.length !== days;
  return (
    <>
      <PageHeader title={t('Reports')} note={t('Which visits, posts and products turn into orders.')}>
        {data?.inPlan && <Segments label={t('Period')} value={days} onChange={setDays} options={REPORT_DAYS.map((d) => [d, t('{n} days', { n: d })] as const)} />}
      </PageHeader>
      <ErrorNote>{error && t(error)}</ErrorNote>
      {!data && !error && <Skeleton label={t('Loading your report…')} />}
      {data && !data.inPlan && (
        <Empty icon={BarChart3} title={t('See what sells and why')} text={t('Visitors, orders per 100 visitors, best posts, and where parcels come back. Visits are counted already, so your report starts with the past weeks. Part of the Pro plan.')}>
          <Link href="/settings/plan" className={buttonClass()}>{t('See plans')}</Link>
        </Empty>
      )}
      {data?.inPlan && (
        <>
          <div aria-busy={loading} className={`flex flex-col gap-5 ${loading ? 'opacity-50' : ''}`}><Numbers r={data} /></div>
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
  const number = formatNumber;
  const day = (iso: string) => new Date(iso).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const visitors = r.sources.reduce((n, s) => n + s.visitors, 0);
  const best = bestHour(r.hours);
  const hour = hourOfDay;
  const since = Math.round((Date.parse(r.to) - Date.parse(r.from)) / DAY) + 1;
  return (
    <>
      <Explorer r={r} label={day} days={since} />

      <Profit money={r.money} />

      <div className="grid gap-5 md:grid-cols-2">
        <Card title={t('From visit to order')}>
          <ul className="flex flex-col gap-4">
            {([['Visited your shop', now.visitors], ['Began the order form', now.starts], ['Ordered', now.shopOrders]] as const).map(([label, n]) => (
              <li key={label} className="flex flex-col gap-1.5"><Row name={t(label)} value={number(n)} /><Share value={n} max={Math.max(now.visitors, now.starts, now.shopOrders)} /></li>
            ))}
          </ul>
          <p className="text-[15px] leading-6 text-muted">{t('Orders you add by hand are not in this list.')}</p>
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

      <div className="grid gap-5 md:grid-cols-[2fr_1fr]">
        <section className="card flex flex-col gap-3 p-5 sm:p-7">
          <Columns title={t('Orders by hour')} unit={t('Orders')} points={r.hours.map((value, h) => ({ label: hour(h), value }))} format={number} />
          <p className="text-[15px] leading-6 text-muted">{best.known ? t('Most buyers order from {hour}. Post about an hour earlier.', { hour: hour(best.hour) }) : t('There are too few orders to see a pattern. Until then, 7 to 9 in the evening is a good time to post.')}</p>
        </section>
        <Card title={t('Buyers')}>
          <dl className="flex flex-col gap-4">
            <div><dt className="text-[15px] text-muted">{t('Ordered for the first time')}</dt><dd className="text-[34px] font-semibold leading-10 tracking-[-0.04em] tabular-nums">{number(r.buyers.first)}</dd></div>
            <div><dt className="text-[15px] text-muted">{t('Came back to order again')}</dt><dd className="text-[34px] font-semibold leading-10 tracking-[-0.04em] tabular-nums">{number(r.buyers.again)}</dd></div>
          </dl>
        </Card>
      </div>
    </>
  );
}

/** What is left of the money that came in. Read from top to bottom, like a till receipt. */
function Profit({ money: m }: { money: Full['money'] }) {
  const t = useT();
  const income = m.products + m.delivery - m.discounts;
  const profit = profitOf(m);
  const lines = [
    [t('Products sold'), m.products],
    [t('Delivery paid by buyers'), m.delivery],
    [t('Discounts'), -m.discounts],
    [t('What the products cost you'), -m.cost],
    [m.returned ? t('Courier, with {n} returned parcels', { n: m.returned }) : t('Courier'), -m.courier],
  ] as const;
  return (
    <section className="card grid gap-x-16 gap-y-8 p-5 sm:p-7 lg:grid-cols-[1fr_1.2fr]">
      <div className="flex flex-col">
        <h2 className="text-[21px] font-semibold leading-7 tracking-[-0.02em]">{t('What you keep')}</h2>
        <p className={`mt-6 text-[52px] font-semibold leading-none tracking-[-0.05em] tabular-nums sm:text-[68px] ${profit < 0 ? 'text-danger' : ''}`}>{formatTaka(profit)}</p>
        <p className="mt-4 text-[17px] leading-7 text-muted">{m.delivered ? t('From {n} delivered orders, {percent}% of what came in.', { n: m.delivered, percent: income > 0 ? Math.round((profit / income) * 100) : 0 }) : t('Counted once parcels are delivered.')}</p>
        {m.unknown > 0 && <p className="mt-6 rounded-2xl bg-warn-tint px-5 py-4 text-[15px] leading-6 lg:mt-auto">{t('{n} sold pieces have no cost, so this looks higher than it is. Add “Your cost” to those products.', { n: m.unknown })} <Link href="/products" className="font-medium text-brand hover:underline">{t('Products')}</Link></p>}
      </div>
      <dl className="self-center text-[17px]">
        {lines.map(([name, value]) => (
          <div key={name} className="flex items-baseline justify-between gap-6 border-b border-line py-3.5 last:border-0">
            <dt className="text-slate">{name}</dt>
            <dd className="whitespace-nowrap tabular-nums">{value < 0 ? `−${formatTaka(-value)}` : formatTaka(value)}</dd>
          </div>
        ))}
        <div className="mt-1 text-sm leading-6 text-muted">{t('Orders still on their way are not counted. Ads, packing and pay are not in it either.')}</div>
      </dl>
    </section>
  );
}

const rate = (x: Full['now']) => (x.visitors ? Math.round((x.shopOrders / x.visitors) * 1000) / 10 : null);

/** The four main numbers. The chosen one is drawn day by day below them. */
function Explorer({ r, label, days }: { r: Full; label: (iso: string) => string; days: number }) {
  const t = useT();
  const { now, before } = r;
  const [at, setAt] = useState(0);
  const percent = (n: number | null) => (n === null ? '–' : formatNumber(n));
  const measures = [
    { name: 'Sales', value: formatTaka(now.sales), now: now.sales, before: before.sales, of: (d: Full['days'][number]) => d.sales, format: formatTaka },
    { name: 'Orders', value: formatNumber(now.orders), now: now.orders, before: before.orders, of: (d: Full['days'][number]) => d.orders, format: formatNumber },
    { name: 'Visitors', value: formatNumber(now.visitors), now: now.visitors, before: before.visitors, of: (d: Full['days'][number]) => d.visitors, format: formatNumber },
    { name: 'Orders per 100 visitors', value: percent(rate(now)), now: rate(now) ?? 0, before: rate(before) ?? 0, of: (d: Full['days'][number]) => (d.visitors ? Math.round((d.orders / d.visitors) * 1000) / 10 : 0), format: formatNumber },
  ];
  const m = measures[at]!;
  return (
    <section className="card overflow-hidden">
      <div role="group" aria-label={t('What the chart shows')} className="grid grid-cols-2 gap-1 p-2 lg:grid-cols-4">
        {measures.map((x, i) => {
          const change = x.before ? Math.round(((x.now - x.before) / x.before) * 100) : null;
          return (
            <button key={x.name} type="button" aria-pressed={i === at} onClick={() => setAt(i)} className={`rounded-[16px] px-4 py-4 text-left transition-colors duration-200 sm:px-5 ${i === at ? 'bg-field' : 'hover:bg-field/50'}`}>
              <span className="block text-[15px] text-muted">{t(x.name)}</span>
              <span className="mt-1 block text-[28px] font-semibold leading-9 tracking-[-0.04em] tabular-nums sm:text-[34px] sm:leading-10">{x.value}</span>
              <span className={`mt-1 block text-sm ${change === null || change === 0 ? 'text-muted' : change > 0 ? 'text-brand' : 'text-danger'}`}>{change === null ? t('Nothing to compare yet') : change === 0 ? t('Same as before') : change > 0 ? t('{n}% more', { n: change }) : t('{n}% less', { n: -change })}</span>
            </button>
          );
        })}
      </div>
      <div className="pt-10"><Trend open title={t(m.name)} unit={t(m.name)} points={r.days.map((d) => ({ label: label(d.day), value: m.of(d) }))} format={m.format} className="h-64 sm:h-80" /></div>
      <p className="px-5 pb-6 text-sm text-muted sm:px-7">{t('Compared with the {n} days before. Cancelled orders are left out.', { n: days })}</p>
    </section>
  );
}

const Row = ({ name, value }: { name: string; value: string }) => <span className="flex justify-between gap-4 text-[15px]"><span>{name}</span><span className="tabular-nums">{value}</span></span>;
const Nothing = ({ children }: { children: ReactNode }) => <p className="text-[15px] leading-6 text-muted">{children}</p>;

function Table({ title, heads, rows, none }: { title: string; heads: string[]; none: string; rows: { key: string; href?: string; cells: string[] }[] }) {
  return (
    <section className="card overflow-hidden">
      <CardTop title={title} />
      {!rows.length ? <div className="px-5 pb-6 sm:px-7"><Nothing>{none}</Nothing></div> : (
        <div className="overflow-x-auto">
          <table className="mb-3 w-full text-[15px]">
            <thead><tr className="border-b border-line text-muted">{heads.map((h, i) => <th key={h} scope="col" className={`px-2 py-2 text-sm font-normal sm:px-3 first:pl-5 last:pr-5 sm:first:pl-7 sm:last:pr-7 ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.key}>
                  {r.cells.map((c, i) => i ? <td key={i} className="whitespace-nowrap px-2 py-3 text-right tabular-nums sm:px-3 last:pr-5 sm:last:pr-7">{c}</td> : <th key={i} scope="row" className="min-w-28 py-3 pl-5 pr-2 text-left font-medium sm:pl-7">{r.href ? <Link href={r.href} className="hover:text-brand">{c}</Link> : c}</th>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
