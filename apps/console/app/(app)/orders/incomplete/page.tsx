'use client';

import { formatTaka } from '@sellora/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, Empty, ErrorNote, PageHeader, buttonClass, dateTime } from '@/components/ui';
import { api, errorMessage, type IncompleteOrder } from '@/lib/api';
import { useShop, useShopData } from '@/lib/shop';
import { useT } from '@/lib/i18n';

export default function IncompletePage() {
  const t = useT();
  const { shop } = useShop();
  const { data, setData, error: loadError } = useShopData<IncompleteOrder[]>('/incomplete');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  async function run(id: string, change: () => Promise<IncompleteOrder[]>) {
    setBusy(id);
    setError('');
    try {
      setData(await change());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy('');
    }
  }

  const called = (row: IncompleteOrder) =>
    run(row.id, async () => {
      const next = await api<IncompleteOrder>(`/shops/${shop.id}/incomplete/${row.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ called: !row.calledAt }),
      });
      return data!.map((r) => (r.id === row.id ? next : r));
    });
  const remove = (row: IncompleteOrder) =>
    run(row.id, async () => {
      await api(`/shops/${shop.id}/incomplete/${row.id}`, { method: 'DELETE' });
      return data!.filter((r) => r.id !== row.id);
    });

  return (
    <>
      <Link href="/orders" className="self-start text-sm font-semibold text-brand hover:underline">{t('Back to orders')}</Link>
      <PageHeader title={t('Incomplete orders')} note={t("Buyers who typed their phone number but didn't order. Kept for 30 days.")} />
      <ErrorNote>{loadError || error}</ErrorNote>
      {!data && !loadError && <p className="text-slate">{t('Loading…')}</p>}
      {data?.length === 0 && (
        <Empty title={t('No incomplete orders')} text={t('A buyer appears here about 10 minutes after they stop filling in the order form.')} />
      )}
      {!!data?.length && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {data.map((r) => (
            <li key={r.id} className="grid gap-3 p-4 md:grid-cols-[1fr_1.3fr_auto] md:items-center md:gap-5">
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-semibold">
                  <span className="truncate">{r.name || t('No name given')}</span>
                  {r.calledAt && <Badge tone="brand">{t('Called')}</Badge>}
                </p>
                <a href={`tel:${r.phone}`} className="font-semibold text-brand hover:underline">{r.phone}</a>
                <p className="text-sm text-muted">{dateTime(r.lastSeenAt)}</p>
              </div>
              <div className="min-w-0 text-sm text-slate">
                {r.items.map((i) => (
                  <p key={`${i.productId}:${i.variantId}`}>{i.quantity} × {i.name}{i.variantName && ` (${i.variantName})`}</p>
                ))}
                <p className="font-semibold text-ink tabular-nums">{formatTaka(r.items.reduce((n, i) => n + i.unitPrice * i.quantity, 0))}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/orders/new?from=${r.id}`} className={buttonClass()}>{t('Create order')}</Link>
                <Button kind="secondary" disabled={busy === r.id} onClick={() => called(r)}>{r.calledAt ? t('Not called') : t('Mark called')}</Button>
                <Button kind="danger" aria-label={t('Remove {name}', { name: r.name || r.phone })} disabled={busy === r.id} onClick={() => remove(r)}>{t('Remove')}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
