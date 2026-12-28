'use client';

import { Check, CheckCheck, ChevronRight, Copy, ExternalLink, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { Ring, Trend } from '@/components/chart';
import { Invites } from '@/components/invites';
import { RiskBadge } from '@/components/risk';
import { Card, CardTop, ErrorNote, OrderBadge, PageHeader, Thumb, buttonClass, dateTime, longDay, rowClass, weekday } from '@/components/ui';
import { api, type Overview } from '@/lib/api';
import { formatNumber, formatTaka, shortDay, useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

const hourInDhaka = () => new Date(Date.now() + 6 * 60 * 60_000).getUTCHours();

export default function DashboardPage() {
  const { shop, user, canEdit, refresh } = useShop();
  const t = useT();
  const { data, error } = useShopData<Overview>('/overview');
  const hour = hourInDhaka();
  const hello = t(hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');
  const trialEnds = shop.subscriptionStatus === 'trial' && shop.periodEnd ? longDay(shop.periodEnd) : null;
  const starting = data && canEdit && Object.values(data.done).some((d) => !d) && !(data.done.order && data.done.product);

  return (
    <>
      <PageHeader title={user.name ? `${hello}, ${user.name}` : hello} note={trialEnds ? t('Free trial until {date}', { date: trialEnds }) : weekday(new Date().toISOString())}>
        <Link href="/orders/new" className={buttonClass('secondary')}><Plus aria-hidden />{t('Add order')}</Link>
        {canEdit && <Link href="/products/new" className={buttonClass()}><Plus aria-hidden />{t('Add product')}</Link>}
      </PageHeader>
      <ErrorNote>{error}</ErrorNote>
      <Invites onJoined={refresh} />
      {starting && <FirstSteps done={data.done} />}
      <div className="grid gap-5 lg:grid-cols-[1.9fr_1fr]">
        <Sales data={data} />
        <Todo data={data} />
      </div>
      <Best data={data} />
      <div className="grid gap-5 lg:grid-cols-[1.9fr_1fr] lg:items-start">
        <Recent data={data} />
        <div className="flex min-w-0 flex-col gap-5">
          <Delivery data={data} />
          <Low data={data} />
          <ShopLink />
        </div>
      </div>
    </>
  );
}

/** Two weeks of sales: the first thing a seller looks at. */
function Sales({ data }: { data: Overview | null }) {
  const t = useT();
  const days = data?.days ?? [];
  const total = days.reduce((n, d) => n + d.sales, 0);
  const change = data?.salesBefore ? Math.round(((total - data.salesBefore) / data.salesBefore) * 100) : null;
  return (
    <section aria-label={t('Sales')} className="card flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4 px-5 pt-5 sm:px-7 sm:pt-6">
        <div>
          <h2 className="text-[17px] text-muted">{t('Sales in the last 14 days')}</h2>
          <p className="mt-1 text-[44px] font-semibold leading-none tracking-[-0.045em] tabular-nums sm:text-[56px]">{data ? formatTaka(total) : '–'}</p>
          {change !== null && (
            <p className="mt-3 flex items-center gap-1.5 text-[15px] text-muted">
              <span className={`inline-flex items-center gap-1 font-medium ${change < 0 ? 'text-danger' : 'text-brand'}`}>{change < 0 ? <TrendingDown aria-hidden size={17} /> : <TrendingUp aria-hidden size={17} />}{t(change < 0 ? '{n}% less' : '{n}% more', { n: Math.abs(change) })}</span>
              {t('than the 14 days before')}
            </p>
          )}
        </div>
        <dl className="flex gap-8">
          <Figure label={t('Today')} value={data && formatTaka(data.salesToday)} />
          <Figure label={t('Orders today')} value={data && formatNumber(data.ordersToday)} />
        </dl>
      </div>
      <div className="mt-auto pt-8">
        {data ? (
          <Trend title={t('Sales per day')} unit={t('Sales')} table={false} open points={days.map((d) => ({ label: shortDay(d.day), value: d.sales }))} format={formatTaka} note={(i) => t('Orders: {n}', { n: days[i]!.orders })} className="h-44 sm:h-52" />
        ) : <div className="h-64" />}
      </div>
    </section>
  );
}

function Figure({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-[15px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-[21px] font-semibold tracking-[-0.025em] tabular-nums">{value ?? '–'}</dd>
    </div>
  );
}

/** Everything that waits for the seller, most urgent first. */
function Todo({ data }: { data: Overview | null }) {
  const t = useT();
  const { shop, canEdit } = useShop();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    api<{ unread: number }>(`/shops/${shop.id}/inbox/unread`).then((r) => setUnread(r.unread), () => undefined);
  }, [shop.id]);
  const all: [number, string, string, boolean][] = data
    ? [
        [data.notBooked, t('Courier said no'), '/orders?failed=1', true],
        [data.toCheck, t('Call before you ship'), '/orders?check=1', true],
        [data.newOrders - data.toCheck, t('New orders to confirm'), '/orders?status=new', false],
        [data.toShip, t('Ready to ship'), '/orders?status=confirmed', false],
        [unread, t('Unread conversations'), '/inbox', false],
        [canEdit ? data.reviews : 0, t('New reviews to read'), '/reviews', false],
        [data.incomplete, t('Left without ordering'), '/orders/incomplete', false],
      ]
    : [];
  const waiting = all.filter(([n]) => n > 0);
  return (
    <section className="card flex flex-col overflow-hidden">
      <CardTop title={t('Waiting for you')} />
      {data && !waiting.length && (
        <div className="grid flex-1 place-items-center px-6 pb-12 pt-6 text-center">
          <span className="flex flex-col items-center gap-3 text-[17px] text-muted"><CheckCheck aria-hidden size={40} strokeWidth={1.3} className="text-brand" />{t('Nothing right now. Well done.')}</span>
        </div>
      )}
      {!data && <div aria-hidden className="flex flex-col gap-3 p-7">{[0, 1, 2, 3].map((i) => <span key={i} className="shimmer h-10 rounded-xl" />)}</div>}
      <ul className="flex flex-1 flex-col pb-3">
        {waiting.map(([n, text, href, urgent]) => (
          <li key={href} className="flex min-h-15 flex-1 border-line not-last:border-b sm:mx-7 max-sm:mx-5">
            <Link href={href} className="group -mx-3 flex flex-1 items-center gap-4 rounded-2xl px-3 transition-colors hover:bg-field">
              <span className={`w-9 text-[26px] font-semibold tracking-[-0.03em] tabular-nums ${urgent ? 'text-warn' : 'text-ink'}`}>{formatNumber(n)}</span>
              <span className="min-w-0 flex-1 text-[15px] leading-5">{text}</span>
              <ChevronRight aria-hidden size={18} className="text-muted transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What sold most, shown by its photo. */
function Best({ data }: { data: Overview | null }) {
  const t = useT();
  if (!data || data.best.length < 3) return null;
  return (
    <section aria-label={t('Best sellers')} className="mt-3 flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-[-0.025em]">{t('Best sellers')} <span className="font-normal text-muted">{t('in 30 days')}</span></h2>
        <Link href="/products" className="text-[15px] text-brand hover:underline">{t('All products')}</Link>
      </div>
      <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none] sm:grid sm:grid-cols-5 sm:gap-4 md:mx-0 md:px-0">
        {data.best.map((p) => (
          <li key={p.id} className="w-40 shrink-0 snap-start sm:w-auto">
            <Link href={`/products/${p.id}`} className="group flex flex-col gap-3">
              <Thumb src={p.photo} className="aspect-square w-full rounded-[22px] [&_img]:transition-transform [&_img]:duration-700 [&_img]:ease-out group-hover:[&_img]:scale-105" />
              <span className="px-1">
                <span className="block truncate text-[15px] font-medium">{p.name}</span>
                <span className="block text-sm tabular-nums text-muted">{t('{n} sold', { n: p.sold })}, {formatTaka(p.sales)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Recent({ data }: { data: Overview | null }) {
  const t = useT();
  if (data && !data.recent.length) {
    return (
      <Card title={t('Newest orders')}>
        <p className="text-[17px] leading-6 text-muted">{t('Orders from your shop appear here. You can also add ones you take by phone or Messenger.')}</p>
      </Card>
    );
  }
  return (
    <section className="card overflow-hidden pb-3">
      <CardTop title={t('Newest orders')}><Link href="/orders" className="text-[15px] text-brand hover:underline">{t('All orders')}</Link></CardTop>
      <ul>
        {!data && [0, 1, 2, 3].map((i) => <li key={i} aria-hidden className="px-7 py-3"><span className="shimmer block h-11 rounded-xl" /></li>)}
        {data?.recent.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`} className={rowClass}>
              <Thumb src={o.photo} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-medium leading-6 tracking-[-0.01em]">{o.name}</span>
                <span className="block truncate text-sm text-muted">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</span>
              </span>
              <span className="hidden shrink-0 sm:block">{o.status === 'new' && o.riskLevel !== 'low' ? <RiskBadge level={o.riskLevel} /> : <OrderBadge status={o.status} />}</span>
              <span className="w-24 shrink-0 text-right">
                <span className="block font-medium tabular-nums">{formatTaka(o.total)}</span>
                <span className="block text-xs text-muted">{dateTime(o.createdAt)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Of the parcels that ended this month, how many were kept. */
function Delivery({ data }: { data: Overview | null }) {
  const t = useT();
  const ended = data?.ended;
  const all = ended ? ended.delivered + ended.returned : 0;
  if (!ended || !all) return null;
  return (
    <section className="card flex items-center gap-6 p-5 sm:p-6">
      <Ring value={ended.delivered} max={all} size={116}><span className="text-[26px] font-semibold tracking-[-0.04em] tabular-nums">{formatNumber(Math.round((ended.delivered / all) * 100))}%</span></Ring>
      <div className="min-w-0">
        <h2 className="text-[19px] font-semibold leading-6 tracking-[-0.02em]">{t('Parcels delivered')}</h2>
        <p className="mt-1.5 text-[15px] leading-6 text-muted">{t('{a} arrived and {b} came back in 30 days.', { a: ended.delivered, b: ended.returned })}</p>
      </div>
    </section>
  );
}

function Low({ data }: { data: Overview | null }) {
  const t = useT();
  if (!data?.low.length) return null;
  return (
    <section className="card overflow-hidden pb-3">
      <CardTop title={t('Running out')} />
      <ul>
        {data.low.map((p) => (
          <li key={p.id}>
            <Link href={`/products/${p.id}`} className={rowClass}>
              <Thumb src={p.photo} className="size-11 rounded-xl" />
              <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{p.name}</span>{p.option && <span className="block truncate text-sm text-muted">{p.option}</span>}</span>
              <span className={`shrink-0 text-[15px] tabular-nums ${p.stock ? 'text-warn' : 'text-danger'}`}>{p.stock ? t('{n} left', { n: p.stock }) : t('Sold out')}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ShopLink() {
  const t = useT();
  const { shop } = useShop();
  const [copied, setCopied] = useState(false);
  const share = shop.url.startsWith('https') ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shop.url)}` : null;
  return (
    <section className="card p-5 sm:p-7">
      <h2 className="text-[21px] font-semibold leading-7 tracking-[-0.02em]">{t('Your shop link')}</h2>
      <p className="mt-1 break-all text-[17px] text-muted">{shop.url.replace(/^https?:\/\//, '')}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={() => navigator.clipboard.writeText(shop.url).then(() => setCopied(true), () => undefined)} className={`${buttonClass('secondary')} flex-1`}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}<span role="status">{copied ? t('Copied') : t('Copy link')}</span>
        </button>
        <a href={shop.url} target="_blank" rel="noreferrer" className={`${buttonClass('secondary')} flex-1`}><ExternalLink aria-hidden />{t('Open')}</a>
        {share && <a href={share} target="_blank" rel="noreferrer" className={`${buttonClass('secondary')} w-full`}>{t('Share on Facebook')}</a>}
      </div>
    </section>
  );
}

/** From an empty shop to the first order. Goes away once it has a product and an order. */
function FirstSteps({ done }: { done: Overview['done'] }) {
  const t = useT();
  const steps: [boolean, string, string, string][] = [
    [done.product, t('Add your first product'), t('A photo and a price are enough.'), '/products/new'],
    [done.design, t('Choose how your shop looks'), t('Pick a design and publish it.'), '/design'],
    [done.facebook, t('Connect your Facebook Page'), t('Then you can publish posts from here.'), '/settings/channels'],
    [done.courier, t('Connect a courier'), t('Book parcels without typing the address again.'), '/settings/couriers'],
    [done.order, t('Get the first order'), t('Share your link with people who already know you.'), '/posts/new'],
  ];
  const finished = steps.filter(([d]) => d).length;
  const next = steps.findIndex(([d]) => !d);
  return (
    <section className="card p-5 sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight">{t('Get your shop ready')}</h2>
        <p className="text-sm text-muted">{t('{n} of {total} done', { n: finished, total: steps.length })}</p>
      </div>
      <ol className="mt-5 grid gap-2 lg:grid-cols-5">
        {steps.map(([isDone, title, text, href], i) => (
          <li key={href}>
            <Link href={href} className={`flex h-full gap-3 rounded-2xl p-4 transition-colors lg:flex-col ${i === next ? 'bg-brand text-on-brand hover:bg-brand-dark' : 'bg-field hover:bg-field-strong'}`}>
              <Mark on={isDone} strong={i === next}>{i + 1}</Mark>
              <span>
                <span className={`block text-[15px] font-semibold leading-5 ${isDone ? 'text-muted line-through decoration-muted/50' : ''}`}>{title}</span>
                {!isDone && <span className={`mt-1 block text-sm leading-5 ${i === next ? 'text-on-brand/80' : 'text-muted'}`}>{text}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Mark({ on, strong, children }: { on: boolean; strong: boolean; children: ReactNode }) {
  return <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold ${on ? 'bg-brand-tint text-brand' : strong ? 'bg-white/20 text-on-brand' : 'bg-surface text-slate'}`}>{on ? <Check size={15} strokeWidth={2.6} /> : children}</span>;
}
