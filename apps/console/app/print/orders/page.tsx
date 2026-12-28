'use client';

import { cashToCollect } from '@sellora/shared';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Button, ErrorNote, dateTime } from '@/components/ui';
import type { PrintData } from '@/lib/api';
import { useT, placeName, formatTaka } from '@/lib/i18n';
import { ShopProvider, useShopData } from '@/lib/shop';

/** Invoices (one per page) and packing slips (four per A4 page). The browser prints them or saves a PDF. */
export default function PrintPage() {
  return (
    <Suspense>
      <ShopProvider><Print /></ShopProvider>
    </Suspense>
  );
}

function Print() {
  const t = useT();
  const params = useSearchParams();
  const [kind, setKind] = useState<'invoice' | 'slip'>(params.get('kind') === 'slip' ? 'slip' : 'invoice');
  const { data, error } = useShopData<PrintData>(`/orders/print?ids=${encodeURIComponent(params.get('ids') ?? '')}`);
  if (error) return <div className="p-8"><ErrorNote>{error}</ErrorNote></div>;
  if (!data) return <p className="p-8 text-slate">{t('Loading…')}</p>;
  const tab = (k: typeof kind, label: string) => (
    <button type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`h-11 rounded-xl px-4 text-sm font-semibold ${kind === k ? 'bg-ink text-white' : 'text-slate hover:text-ink'}`}>{label}</button>
  );
  return (
    <div className="min-h-screen bg-paper print:bg-white">
      <style>{'@page { size: A4; margin: 12mm; }'}</style>
      <div className="sticky top-0 flex flex-wrap items-center gap-2 border-b border-line bg-white p-3 print:hidden">
        {tab('invoice', t('Invoices'))}
        {tab('slip', t('Packing slips'))}
        <Button className="ml-auto" onClick={() => window.print()}>{t('Print or save as PDF')}</Button>
      </div>
      {kind === 'invoice' ? (
        data.orders.map((o) => (
          <article key={o.id} className="mx-auto my-6 max-w-[190mm] bg-white p-8 text-sm break-after-page last:break-after-auto print:m-0 print:p-0">
            <header className="flex justify-between gap-6 border-b border-ink pb-4">
              <div>
                <h1 className="text-xl font-bold">{data.shop.name}</h1>
                {data.shop.phone && <p>{data.shop.phone}</p>}
              </div>
              <div className="text-right">
                <p className="text-xl font-bold">{t('Invoice')} #{o.number}</p>
                <p>{dateTime(o.createdAt)}</p>
              </div>
            </header>
            <p className="mt-5 font-bold">{o.name}</p>
            <p>{o.phone}</p>
            <p>{o.address}, {o.area}, {placeName(o.district)}</p>
            <table className="mt-6 w-full tabular-nums">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="py-2">{t('Item')}</th><th className="text-right">{t('Price')}</th><th className="text-right">{t('Quantity')}</th><th className="text-right">{t('Amount')}</th>
                </tr>
              </thead>
              <tbody>
                {o.items.map((i, n) => (
                  <tr key={n} className="border-b border-line">
                    <td className="py-2">{i.name}{i.variantName && `, ${i.variantName}`}</td>
                    <td className="text-right">{formatTaka(i.unitPrice)}</td>
                    <td className="text-right">{i.quantity}</td>
                    <td className="text-right">{formatTaka(i.unitPrice * i.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="ml-auto mt-4 grid w-64 grid-cols-[1fr_auto] gap-y-1 tabular-nums">
              <dt>{t('Subtotal')}</dt><dd className="text-right">{formatTaka(o.subtotal)}</dd>
              <dt>{t('Delivery')}</dt><dd className="text-right">{formatTaka(o.deliveryCharge)}</dd>
              {o.discount > 0 && <><dt>{t('Discount')}</dt><dd className="text-right">−{formatTaka(o.discount)}</dd></>}
              {o.advancePaid > 0 && <><dt>{t('Paid in advance')}</dt><dd className="text-right">−{formatTaka(o.advancePaid)}</dd></>}
              <dt className="border-t border-ink pt-1 text-base font-bold">{t('To pay')}</dt><dd className="border-t border-ink pt-1 text-right text-base font-bold">{formatTaka(cashToCollect(o))}</dd>
            </dl>
          </article>
        ))
      ) : (
        <div className="mx-auto my-6 grid max-w-[190mm] grid-cols-2 gap-[4mm] bg-white p-[4mm] print:m-0 print:p-0">
          {data.orders.map((o) => (
            <article key={o.id} className="flex h-[132mm] break-inside-avoid flex-col gap-2 border border-ink p-[5mm] text-sm">
              <header className="flex justify-between border-b border-ink pb-2 font-bold">
                <span>{data.shop.name}{data.shop.phone && <span className="block font-normal">{data.shop.phone}</span>}</span>
                <span className="text-lg">#{o.number}</span>
              </header>
              {o.shipment && (
                <p>
                  {t(o.shipment.courier)}
                  {o.shipment.trackingCode && <span className="block text-lg font-bold tracking-wide">{o.shipment.trackingCode}</span>}
                </p>
              )}
              <p className="text-base">
                <span className="block font-bold">{o.name}</span>
                <span className="block text-lg font-bold">{o.phone}</span>
                <span className="block">{o.address}, {o.area}, {placeName(o.district)}</span>
              </p>
              <ul className="min-h-0 flex-1 overflow-hidden border-t border-line pt-2">
                {o.items.map((i, n) => <li key={n}>{i.quantity} × {i.name}{i.variantName && `, ${i.variantName}`}</li>)}
              </ul>
              {o.note && <p className="line-clamp-2">{o.note}</p>}
              <p className="flex justify-between border-t border-ink pt-2 text-lg font-bold"><span>{t('To collect')}</span><span>{formatTaka(cashToCollect(o))}</span></p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
