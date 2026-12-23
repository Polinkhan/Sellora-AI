'use client';

import { districtName, formatTaka } from '@sellora/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button, Card, ErrorNote, OrderBadge, PageHeader, dateTime } from '@/components/ui';
import { api, type CustomerDetail } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

export default function CustomerPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const { shop } = useShop();
  const { data: c, setData, error } = useShopData<CustomerDetail>(`/customers/${id}`);
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!c) return <p className="text-slate">{t('Loading…')}</p>;
  const finished = c.delivered + c.returned;
  const facts = [
    [t('Orders'), String(c.orders.length)],
    [t('Delivered'), String(c.delivered)],
    [t('Returned'), String(c.returned)],
    [t('Spent'), formatTaka(c.spent)],
  ];
  return (
    <>
      <Link href="/customers" className="self-start text-sm font-semibold text-brand hover:underline">{t('Back to customers')}</Link>
      <PageHeader title={c.name} note={t('Customer since {date}', { date: dateTime(c.since) })}>
        <a href={`tel:${c.phone}`} className="inline-flex h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold hover:border-ink">{t('Call {phone}', { phone: c.phone })}</a>
      </PageHeader>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-white p-4">
            <dt className="text-sm font-medium text-muted">{label}</dt>
            <dd className="mt-1 text-xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <Card title={t('Delivery')}>
        {c.address && <p>{c.address.address}, {c.address.area}, {districtName(c.address.district)}</p>}
        <p className="text-sm text-slate">
          {finished ? t('Accepted {n} of {total} finished deliveries.', { n: c.delivered, total: finished }) : t('No finished deliveries yet.')}
        </p>
      </Card>
      {c.offers !== 'no' && (
        <Card title={t('Offers on WhatsApp')}>
          <p className="text-sm text-slate">{c.offers === 'yes' ? t('This buyer asked for offers when ordering.') : t('This buyer gets no more offers. They can ask for them again with their next order.')}</p>
          {c.offers === 'yes' && <Button kind="secondary" className="self-start" onClick={() => void api<CustomerDetail>(`/shops/${shop.id}/customers/${id}/offers/stop`, { method: 'POST' }).then(setData).catch(() => undefined)}>{t('Stop offers')}</Button>}
        </Card>
      )}
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {c.orders.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`} className="flex items-center gap-4 p-4 hover:bg-paper">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">#{o.number} <span className="ml-1 text-sm font-normal text-muted">{dateTime(o.createdAt)}</span></span>
                <span className="block truncate text-sm text-slate">{o.items}</span>
              </span>
              <OrderBadge status={o.status} />
              <span className="w-20 text-right font-semibold tabular-nums">{formatTaka(o.total)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
