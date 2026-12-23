'use client';

import { formatTaka } from '@sellora/shared';
import { useParams } from 'next/navigation';
import { Button, ErrorNote } from '@/components/ui';
import type { Payment } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { ShopProvider, useShopData } from '@/lib/shop';

export default function ReceiptPage() {
  return <ShopProvider><Receipt /></ShopProvider>;
}

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' });

function Receipt() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const { data: p, error } = useShopData<Payment & { shop: { name: string; address: string } }>(`/billing/payments/${id}`);
  if (error) return <div className="p-8"><ErrorNote>{t(error)}</ErrorNote></div>;
  if (!p) return <p className="p-8 text-slate">{t('Loading…')}</p>;
  const row = 'flex justify-between gap-6 border-b border-line py-2.5';
  return (
    <div className="min-h-screen bg-paper p-4 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-lg justify-end print:hidden"><Button onClick={() => window.print()}>{t('Print or save as PDF')}</Button></div>
      <article className="mx-auto max-w-lg bg-white p-8 text-sm">
        <header className="flex justify-between gap-6 border-b border-ink pb-4">
          <div><h1 className="text-xl font-bold">Sellora AI</h1><p>{t('Receipt')} SA-{String(p.number).padStart(6, '0')}</p></div>
          <p className="text-right">{day(p.paidAt ?? p.createdAt)}</p>
        </header>
        <p className="mt-5 text-muted">{t('For')}</p>
        <p className="font-bold">{p.shop.name}</p>
        {p.shop.address && <p>{p.shop.address}</p>}
        <dl className="mt-6 tabular-nums">
          <div className={row}><dt>{p.title}{p.periodStart && p.periodEnd && <span className="block text-muted">{day(p.periodStart)} – {day(p.periodEnd)}</span>}</dt><dd>{formatTaka(p.amount + p.discount)}</dd></div>
          {p.discount > 0 && <div className={row}><dt>{t('Unused part of the old plan')}</dt><dd>−{formatTaka(p.discount)}</dd></div>}
          <div className="flex justify-between gap-6 py-3 text-base font-bold"><dt>{t(p.status === 'paid' ? 'Paid' : p.status === 'refunded' ? 'Refunded' : 'Not finished')}</dt><dd>{formatTaka(p.amount)}</dd></div>
        </dl>
        {p.method && <p className="text-muted">{p.method}{p.reference && `, ${p.reference}`}</p>}
      </article>
    </div>
  );
}
