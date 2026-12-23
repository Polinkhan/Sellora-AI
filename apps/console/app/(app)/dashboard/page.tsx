'use client';

import { formatTaka } from '@sellora/shared';
import Link from 'next/link';
import { Invites } from '@/components/invites';
import { ErrorNote, PageHeader, buttonClass, longDay } from '@/components/ui';
import { type Overview } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

export default function DashboardPage() {
  const { shop, canEdit, refresh } = useShop();
  const t = useT();
  const { data, error } = useShopData<Overview>('/overview');
  const url = shop.url;
  const trialEnds =
    shop.subscriptionStatus === 'trial' && shop.periodEnd
      ? longDay(shop.periodEnd)
      : null;

  return (
    <>
      <PageHeader title={shop.name} note={trialEnds ? t('Free trial until {date}', { date: trialEnds }) : undefined}>
        <Link href="/orders/new" className={buttonClass('secondary')}>{t('Add order')}</Link>
        {canEdit && <Link href="/products/new" className={buttonClass()}>{t('Add product')}</Link>}
      </PageHeader>
      <ErrorNote>{error}</ErrorNote>
      <Invites onJoined={refresh} />

      <section className="rounded-2xl bg-brand p-6 text-white">
        <p className="text-sm text-white/80">{data?.activeProducts === 0 ? t('Your shop needs its first product') : t('Your shop is live')}</p>
        <a href={url} target="_blank" rel="noreferrer" className="mt-1 block break-all text-2xl font-bold underline-offset-4 hover:underline">
          {url.replace(/^https?:\/\//, '')}
        </a>
        {data?.activeProducts === 0 && (
          <p className="mt-2 text-sm text-white/80">{t('Add a product with a photo and a price, and buyers can order from this link.')}</p>
        )}
      </section>

      {data && data.toCheck + data.incomplete + data.notBooked > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {data.toCheck > 0 && (
            <Todo href="/orders?check=1" text={t('New orders to call before you ship: {n}', { n: data.toCheck })} />
          )}
          {data.notBooked > 0 && <Todo href="/orders?failed=1" text={t('Orders the courier did not accept: {n}', { n: data.notBooked })} />}
          {data.incomplete > 0 && (
            <Todo href="/orders/incomplete" text={t('Buyers who left without finishing an order: {n}', { n: data.incomplete })} />
          )}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t('New orders')} value={data && String(data.newOrders)} href="/orders" />
        <Stat label={t('To ship')} value={data && String(data.toShip)} href="/orders" />
        <Stat label={t('Orders today')} value={data && String(data.ordersToday)} />
        <Stat label={t('Sales today')} value={data && formatTaka(data.salesToday)} />
      </div>
    </>
  );
}

function Todo({ href, text }: { href: string; text: string }) {
  const t = useT();
  return (
    <li>
      <Link href={href} className="flex min-h-14 items-center justify-between gap-4 px-5 py-3 font-semibold hover:bg-paper">
        {text}
        <span className="shrink-0 text-sm text-brand">{t('View')}</span>
      </Link>
    </li>
  );
}

function Stat({ label, value, href }: { label: string; value: string | null; href?: string }) {
  const body = (
    <>
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{value ?? '–'}</p>
    </>
  );
  const box = 'rounded-2xl border border-line bg-white p-5';
  return href ? <Link href={href} className={`${box} hover:border-ink`}>{body}</Link> : <div className={box}>{body}</div>;
}
