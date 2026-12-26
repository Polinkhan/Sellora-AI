'use client';


import { Phone } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { BackArrow, Button, Card, ErrorNote, OrderBadge, PageHeader, Skeleton, backClass, buttonClass, dateTime } from '@/components/ui';
import { api, type CustomerDetail } from '@/lib/api';
import { useT, placeName, formatTaka } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

export default function CustomerPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const { shop } = useShop();
  const { data: c, setData, error } = useShopData<CustomerDetail>(`/customers/${id}`);
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!c) return <Skeleton label={t('Loading…')} />;
  const finished = c.delivered + c.returned;
  const facts = [
    [t('Orders'), String(c.orders.length)],
    [t('Delivered'), String(c.delivered)],
    [t('Returned'), String(c.returned)],
    [t('Spent'), formatTaka(c.spent)],
  ];
  return (
    <>
      <Link href="/customers" className={backClass}><BackArrow />{t('Back to customers')}</Link>
      <PageHeader title={c.name} note={t('Customer since {date}', { date: dateTime(c.since) })}>
        <a href={`tel:${c.phone}`} className={buttonClass('secondary')}><Phone aria-hidden />{t('Call {phone}', { phone: c.phone })}</a>
      </PageHeader>
      <dl className="card grid grid-cols-2 gap-px overflow-hidden bg-line sm:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="bg-white px-5 py-4 sm:px-6 sm:py-5">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <Card title={t('Delivery')}>
        {c.address && <p>{c.address.address}, {c.address.area}, {placeName(c.address.district)}</p>}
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
      <ul className="divide-y divide-line overflow-hidden card">
        {c.orders.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 px-5 sm:grid-cols-[1fr_auto_80px] py-3.5 transition-colors hover:bg-brand-tint/40">
              <span className="min-w-0">
                <span className="block font-semibold">#{o.number} <span className="ml-1 text-sm font-normal text-muted">{dateTime(o.createdAt)}</span></span>
                <span className="block truncate text-sm text-slate">{o.items}</span>
              </span>
              <span className="max-sm:order-last"><OrderBadge status={o.status} /></span>
              <span className="text-right font-semibold tabular-nums">{formatTaka(o.total)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
