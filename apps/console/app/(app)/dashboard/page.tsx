'use client';

import { formatTaka } from '@sellora/shared';
import Link from 'next/link';
import { Invites } from '@/components/invites';
import { ErrorNote, PageHeader, buttonClass } from '@/components/ui';
import { storefrontUrl, type Overview } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

export default function DashboardPage() {
  const { shop, canEdit, refresh } = useShop();
  const t = useT();
  const { data, error } = useShopData<Overview>('/overview');
  const url = storefrontUrl(shop.subdomain);
  const trialEnds =
    shop.subscriptionStatus === 'trial' && shop.trialEndsAt
      ? new Date(shop.trialEndsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'Asia/Dhaka' })
      : null;

  return (
    <>
      <PageHeader title={shop.name} note={trialEnds ? `Free trial until ${trialEnds}` : undefined}>
        <Link href="/orders/new" className={buttonClass('secondary')}>Add order</Link>
        {canEdit && <Link href="/products/new" className={buttonClass()}>Add product</Link>}
      </PageHeader>
      <ErrorNote>{error}</ErrorNote>
      <Invites onJoined={refresh} />

      <section className="rounded-2xl bg-brand p-6 text-white">
        <p className="text-sm text-white/80">{data?.activeProducts === 0 ? 'Your shop needs its first product' : 'Your shop is live'}</p>
        <a href={url} target="_blank" rel="noreferrer" className="mt-1 block break-all text-2xl font-bold underline-offset-4 hover:underline">
          {url.replace(/^https?:\/\//, '')}
        </a>
        {data?.activeProducts === 0 && (
          <p className="mt-2 text-sm text-white/80">Add a product with a photo and a price, and buyers can order from this link.</p>
        )}
      </section>

      {data && data.toCheck + data.incomplete + data.notBooked > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {data.toCheck > 0 && (
            <Todo href="/orders?check=1" text={`${data.toCheck} new ${data.toCheck === 1 ? 'order needs' : 'orders need'} a call before you ship`} />
          )}
          {data.notBooked > 0 && <Todo href="/orders?failed=1" text={t('Orders the courier did not accept: {n}', { n: data.notBooked })} />}
          {data.incomplete > 0 && (
            <Todo href="/orders/incomplete" text={`${data.incomplete} ${data.incomplete === 1 ? 'buyer' : 'buyers'} left without finishing an order`} />
          )}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="New orders" value={data && String(data.newOrders)} href="/orders" />
        <Stat label="To ship" value={data && String(data.toShip)} href="/orders" />
        <Stat label="Orders today" value={data && String(data.ordersToday)} />
        <Stat label="Sales today" value={data && formatTaka(data.salesToday)} />
      </div>
    </>
  );
}

function Todo({ href, text }: { href: string; text: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-14 items-center justify-between gap-4 px-5 py-3 font-semibold hover:bg-paper">
        {text}
        <span className="shrink-0 text-sm text-brand">View</span>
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
