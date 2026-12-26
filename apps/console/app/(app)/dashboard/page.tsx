'use client';

import { ArrowRight, Check, CheckCheck, Copy, ExternalLink, MessageCircle, PackageX, PhoneCall, Plus, ShoppingBag, Truck, UserRoundX, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { niceMax } from '@/components/chart';
import { Invites } from '@/components/invites';
import { RiskBadge } from '@/components/risk';
import { Card, ErrorNote, OrderBadge, PageHeader, buttonClass, dateTime, longDay } from '@/components/ui';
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
      <PageHeader title={user.name ? `${hello}, ${user.name}` : hello} note={trialEnds ? t('Free trial until {date}', { date: trialEnds }) : t('This is how your shop is doing.')}>
        <Link href="/orders/new" className={buttonClass('secondary')}><Plus aria-hidden />{t('Add order')}</Link>
        {canEdit && <Link href="/products/new" className={buttonClass()}><Plus aria-hidden />{t('Add product')}</Link>}
      </PageHeader>
      <ErrorNote>{error}</ErrorNote>
      <Invites onJoined={refresh} />
      {starting && <FirstSteps done={data.done} />}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1.65fr_1fr] lg:items-start">
        <div className="contents min-w-0 lg:flex lg:flex-col lg:gap-6">
          <Sales data={data} />
          <div className="order-2 lg:order-none"><Recent data={data} /></div>
        </div>
        <div className="contents min-w-0 lg:flex lg:flex-col lg:gap-6">
          <div className="order-1 lg:order-none"><Todo data={data} /></div>
          <div className="order-3 lg:order-none"><ShopLink /></div>
        </div>
      </div>
    </>
  );
}

/** Two weeks of sales on the dark green of the frame: the first thing a seller looks at. */
function Sales({ data }: { data: Overview | null }) {
  const t = useT();
  const [at, setAt] = useState<number | null>(null);
  const days = data?.days ?? [];
  const top = niceMax(Math.max(0, ...days.map((d) => d.sales)));
  const total = days.reduce((n, d) => n + d.sales, 0);
  const shown = at === null ? null : days[at];
  return (
    <section aria-label={t('Sales')} className="overflow-hidden rounded-2xl bg-deep text-white">
      <div className="grid grid-cols-2 gap-y-6 p-6 sm:grid-cols-[1.5fr_1fr_1fr] sm:p-7">
        <div className="col-span-2 sm:col-span-1">
          <p className="text-sm text-white/65">{t('Sales today')}</p>
          <p className="mt-1 text-[40px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{data ? formatTaka(data.salesToday) : '–'}</p>
        </div>
        <Figure label={t('Orders today')} value={data && formatNumber(data.ordersToday)} />
        <Figure label={t('Last 14 days')} value={data && formatTaka(total)} />
      </div>
      <div role="img" aria-label={t('Sales in the last 14 days: {total}', { total: formatTaka(total) })} onPointerLeave={() => setAt(null)} className="flex h-32 items-end gap-1 px-5 sm:gap-1.5 sm:px-6">
        {(days.length ? days : Array.from({ length: 14 }, () => null)).map((d, i) => (
          <span key={i} onPointerEnter={() => d && setAt(i)} className="flex h-full flex-1 items-end">
            <span
              className={`w-full rounded-t-[5px] transition-[height,background-color] duration-500 ease-out ${at === i ? 'bg-white' : i === days.length - 1 ? 'bg-mint' : 'bg-mint/35'}`}
              style={{ height: d?.sales ? `max(6px, ${(d.sales / top) * 100}%)` : 3 }}
            />
          </span>
        ))}
      </div>
      <p className="flex h-11 items-center justify-between bg-deep-2 px-6 text-[13px] tabular-nums text-white/65 sm:px-7">
        {shown ? (
          <><span>{shortDay(shown.day)}</span><span className="font-medium text-white">{formatTaka(shown.sales)}, {t('Orders: {n}', { n: shown.orders })}</span></>
        ) : (
          <><span>{days[0] && shortDay(days[0].day)}</span><span>{t('Today')}</span></>
        )}
      </p>
    </section>
  );
}

function Figure({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex flex-col justify-end">
      <p className="text-sm text-white/65">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">{value ?? '–'}</p>
    </div>
  );
}

/** Everything that waits for the seller, most urgent first. */
function Todo({ data }: { data: Overview | null }) {
  const t = useT();
  const { shop } = useShop();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    api<{ unread: number }>(`/shops/${shop.id}/inbox/unread`).then((r) => setUnread(r.unread), () => undefined);
  }, [shop.id]);
  const all: [number, string, string, LucideIcon, boolean][] = data
    ? [
        [data.notBooked, t('Courier said no'), '/orders?failed=1', PackageX, true],
        [data.toCheck, t('Call before you ship'), '/orders?check=1', PhoneCall, true],
        [data.newOrders - data.toCheck, t('New orders to confirm'), '/orders?status=new', ShoppingBag, false],
        [data.toShip, t('Ready to ship'), '/orders?status=confirmed', Truck, false],
        [unread, t('Unread conversations'), '/inbox', MessageCircle, false],
        [data.incomplete, t('Left without ordering'), '/orders/incomplete', UserRoundX, false],
      ]
    : [];
  const waiting = all.filter(([n]) => n > 0);
  return (
    <section className="card overflow-hidden">
      <h2 className="px-5 pb-2 pt-5 text-[17px] font-semibold tracking-tight sm:px-6">{t('Waiting for you')}</h2>
      {data && !waiting.length && (
        <p className="flex items-center gap-3 px-5 pb-6 pt-2 text-[15px] text-slate sm:px-6"><CheckCheck aria-hidden size={20} className="text-brand" />{t('Nothing right now. Well done.')}</p>
      )}
      {!data && <div aria-hidden className="flex flex-col gap-3 p-5 sm:px-6">{[0, 1, 2].map((i) => <span key={i} className="shimmer h-9 rounded-lg" />)}</div>}
      <ul className="pb-2">
        {waiting.map(([n, text, href, Icon, urgent]) => (
          <li key={href}>
            <Link href={href} className="group flex min-h-13 items-center gap-3.5 px-5 py-2 transition-colors hover:bg-brand-tint/50 sm:px-6">
              <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${urgent ? 'bg-warn-tint text-warn' : 'bg-brand-tint text-brand'}`}><Icon size={18} /></span>
              <span className="min-w-0 flex-1 text-[15px] font-medium">{text}</span>
              <span className="text-[17px] font-semibold tabular-nums">{formatNumber(n)}</span>
              <ArrowRight aria-hidden size={16} className="text-muted transition-transform group-hover:translate-x-0.5" />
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
        <p className="text-[15px] text-slate">{t('Orders from your shop appear here. You can also add ones you take by phone or Messenger.')}</p>
      </Card>
    );
  }
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between px-5 pb-3 pt-5 sm:px-6">
        <h2 className="text-[17px] font-semibold tracking-tight">{t('Newest orders')}</h2>
        <Link href="/orders" className="text-sm font-semibold text-brand hover:underline">{t('All orders')}</Link>
      </div>
      <ul className="divide-y divide-line border-t border-line">
        {!data && [0, 1, 2, 3].map((i) => <li key={i} aria-hidden className="px-6 py-4"><span className="shimmer block h-8 rounded-lg" /></li>)}
        {data?.recent.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1 px-5 py-3 transition-colors hover:bg-brand-tint/40 sm:grid-cols-[1fr_170px_84px] sm:px-6">
              <span className="min-w-0">
                <span className="block truncate font-medium">{o.name}</span>
                <span className="block truncate text-sm text-muted">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</span>
              </span>
              <span className="order-3 flex items-center gap-2 sm:order-none">{o.status === 'new' && <RiskBadge level={o.riskLevel} />}<OrderBadge status={o.status} /></span>
              <span className="text-right">
                <span className="block font-semibold tabular-nums">{formatTaka(o.total)}</span>
              </span>
              <span className="order-4 text-right text-xs text-muted sm:hidden">{dateTime(o.createdAt)}</span>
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
    <Card title={t('Your shop link')}>
      <p className="break-all rounded-xl bg-paper px-4 py-3 text-[15px] font-medium">{shop.url.replace(/^https?:\/\//, '')}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => navigator.clipboard.writeText(shop.url).then(() => setCopied(true), () => undefined)} className={buttonClass('secondary')}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}<span role="status">{copied ? t('Copied') : t('Copy link')}</span>
        </button>
        <a href={shop.url} target="_blank" rel="noreferrer" className={buttonClass('secondary')}><ExternalLink aria-hidden />{t('Open')}</a>
        {share && <a href={share} target="_blank" rel="noreferrer" className={`${buttonClass('secondary')} col-span-2`}>{t('Share on Facebook')}</a>}
      </div>
    </Card>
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
            <Link href={href} className={`flex h-full gap-3 rounded-xl p-4 transition-colors lg:flex-col ${i === next ? 'bg-brand text-white hover:bg-brand-dark' : 'bg-paper hover:bg-brand-tint'}`}>
              <Mark on={isDone} strong={i === next}>{i + 1}</Mark>
              <span>
                <span className={`block text-[15px] font-semibold leading-5 ${isDone ? 'text-muted line-through decoration-muted/50' : ''}`}>{title}</span>
                {!isDone && <span className={`mt-1 block text-sm leading-5 ${i === next ? 'text-white/75' : 'text-muted'}`}>{text}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Mark({ on, strong, children }: { on: boolean; strong: boolean; children: ReactNode }) {
  return <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold ${on ? 'bg-brand-tint text-brand' : strong ? 'bg-mint text-deep' : 'bg-white text-slate'}`}>{on ? <Check size={15} strokeWidth={2.6} /> : children}</span>;
}
