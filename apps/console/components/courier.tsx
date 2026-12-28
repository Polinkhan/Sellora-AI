'use client';

import {
  COURIER_NAMES,
  DEFAULT_WEIGHT,
  LIVE_SHIPMENTS,
  SHIPMENT_LABELS,
  type ConnectableCourier,
  type ShipmentStatus,
} from '@sellora/shared';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { api, errorMessage, type Couriers, type OrderDetail, type Shipment } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';
import { Badge, Button, Card, ErrorNote, Field, buttonClass, inputClass } from './ui';

export function ShipmentBadge({ status }: { status: ShipmentStatus }) {
  const t = useT();
  const tone = status === 'failed' || status === 'returned' ? 'danger' : status === 'delivered' ? 'brand' : 'neutral';
  return <Badge tone={tone}>{t(SHIPMENT_LABELS[status])}</Badge>;
}

export const isLive = (s: Shipment | null | undefined) => !!s && (LIVE_SHIPMENTS as readonly string[]).includes(s.status);

/** Booking and following the parcel, on the order page. */
export function CourierCard({ order, onChange }: { order: OrderDetail; onChange: (o: OrderDetail) => void }) {
  const t = useT();
  const { shop } = useShop();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const path = `/shops/${shop.id}/orders/${order.id}/shipments`;
  const current = order.shipments[0];
  const live = isLive(current);
  const bookable = !live && (order.status === 'confirmed' || order.status === 'packed');

  async function run(url: string, method: string, body?: object) {
    setBusy(true);
    setError('');
    try {
      onChange(await api<OrderDetail>(url, { method, body: body && JSON.stringify(body) }));
      setAsking(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (!current && !bookable) return null;
  return (
    <Card title={t('Courier')}>
      {current && (
        <div className="flex flex-col gap-1.5 text-[15px]">
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-[17px] font-medium">{t(current.courier)}</span>
            <ShipmentBadge status={current.status} />
          </p>
          {current.trackingCode && (
            <p className="text-slate">
              {t('Tracking')}{' '}
              {current.trackingUrl ? (
                <a href={current.trackingUrl} target="_blank" rel="noreferrer" className="text-brand hover:underline">{current.trackingCode}</a>
              ) : (
                <span className="font-semibold text-ink">{current.trackingCode}</span>
              )}
            </p>
          )}
          {current.problem && <p className={current.status === 'failed' ? 'text-danger' : 'text-slate'}>{t(current.problem)}</p>}
        </div>
      )}
      <ErrorNote>{error}</ErrorNote>
      {live && current && current.provider !== 'manual' && ['booked', 'in_transit', 'held'].includes(current.status) && (
        <Button kind="secondary" className="self-start" disabled={busy} onClick={() => run(`${path}/refresh`, 'POST')}>{busy ? t('Checking…') : t('Check status now')}</Button>
      )}
      {live && current && ['booked', 'held'].includes(current.status) &&
        (asking ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="w-full text-[15px] leading-6 text-muted">{t('Cancel this booking? You can book the order again after.')}</p>
            <Button kind="danger" disabled={busy} onClick={() => run(`${path}/${current.id}`, 'DELETE')}>{t('Cancel booking')}</Button>
            <Button kind="secondary" onClick={() => setAsking(false)}>{t('Keep it')}</Button>
          </div>
        ) : (
          <button type="button" className="h-11 self-start text-[15px] text-muted hover:text-danger" onClick={() => setAsking(true)}>{t('Cancel booking')}</button>
        ))}
      {bookable && <BookForm district={order.district} area={order.area} busy={busy} onBook={(b) => run(path, 'POST', b)} onManual={(b) => run(`${path}/manual`, 'POST', b)} />}
    </Card>
  );
}

type Area = { id: string; name: string };

function BookForm({ district, area, busy, onBook, onManual }: {
  district: string;
  area: string;
  busy: boolean;
  onBook: (body: object) => void;
  onManual: (body: object) => void;
}) {
  const t = useT();
  const { shop, canEdit } = useShop();
  const { data } = useShopData<Couriers>('/couriers');
  const [chosen, setChosen] = useState<ConnectableCourier | 'manual' | ''>('');
  const [weight, setWeight] = useState(String(DEFAULT_WEIGHT / 1000));
  const [note, setNote] = useState('');
  const [areas, setAreas] = useState<Area[]>([]);
  const [areaId, setAreaId] = useState('');
  const [manual, setManual] = useState({ courierName: '', trackingCode: '', trackingUrl: '' });
  const [error, setError] = useState('');
  const provider = chosen || data?.accounts.find((a) => a.isDefault)?.provider || data?.accounts[0]?.provider || 'manual';
  const needsArea = !!data?.accounts.find((a) => a.provider === provider)?.needsArea;

  useEffect(() => {
    if (!needsArea) return;
    let current = true;
    api<Area[]>(`/shops/${shop.id}/couriers/${provider}/areas?district=${district}`)
      .then((list) => {
        if (!current) return;
        setAreas(list);
        setAreaId(list.find((a) => a.name.toLowerCase() === area.trim().toLowerCase())?.id ?? '');
      })
      .catch((e) => current && setError(errorMessage(e)));
    return () => {
      current = false;
    };
  }, [needsArea, provider, shop.id, district, area]);

  if (!data) return null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (provider === 'manual') onManual(manual);
    else onBook({ provider, note, weight: Math.round(Number(weight) * 1000), areaId: areaId || undefined });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {!data.accounts.length && canEdit && (
        <p className="text-[15px] leading-6 text-muted">
          {t('Connect your courier account to book from here.')} <Link href="/settings/couriers" className="text-brand hover:underline">{t('Connect a courier')}</Link>
        </p>
      )}
      {data.accounts.length > 0 && (
        <Field label={t('Book with')}>
          <select className={inputClass} value={provider} onChange={(e) => setChosen(e.target.value as ConnectableCourier)}>
            {data.accounts.map((a) => <option key={a.provider} value={a.provider}>{t(COURIER_NAMES[a.provider])}</option>)}
            <option value="manual">{t(COURIER_NAMES.manual)}</option>
          </select>
        </Field>
      )}
      {provider === 'manual' ? (
        <>
          <Field label={t('Courier name')}><input required minLength={2} maxLength={40} className={inputClass} value={manual.courierName} onChange={(e) => setManual({ ...manual, courierName: e.target.value })} /></Field>
          <Field label={t('Tracking code')} hint={t('Optional.')}><input maxLength={60} className={inputClass} value={manual.trackingCode} onChange={(e) => setManual({ ...manual, trackingCode: e.target.value })} /></Field>
          <Field label={t('Tracking link')} hint={t('Optional.')}><input type="url" className={inputClass} placeholder="https://" value={manual.trackingUrl} onChange={(e) => setManual({ ...manual, trackingUrl: e.target.value })} /></Field>
        </>
      ) : (
        <>
          {needsArea && (
            <Field label={t('Delivery area')}>
              <select required className={inputClass} value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                <option value="">{t('Choose an area')}</option>
                {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
          )}
          <Field label={t('Weight in kg')}><input required type="number" min="0.05" max="10" step="0.05" className={inputClass} value={weight} onChange={(e) => setWeight(e.target.value)} /></Field>
          <Field label={t('Note for the rider')} hint={t("Empty sends the buyer's own note.")}><input maxLength={200} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </>
      )}
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" disabled={busy} className="self-start">{busy ? t('Booking…') : provider === 'manual' ? t('Save courier') : t('Book courier')}</Button>
    </form>
  );
}

/** Courier choice for many orders at once. */
export function BulkBook({ count, busy, onBook, onClose }: { count: number; busy: boolean; onBook: (provider: string, weight: number) => void; onClose: () => void }) {
  const t = useT();
  const { data } = useShopData<Couriers>('/couriers');
  const [provider, setProvider] = useState('');
  const [weight, setWeight] = useState('0.5');
  if (!data) return null;
  if (!data.accounts.length) {
    return (
      <Card>
        <p className="text-[15px] leading-6 text-muted">{t('Connect your courier account to book from here.')}</p>
        <div className="flex gap-2">
          <Link href="/settings/couriers" className={buttonClass()}>{t('Connect a courier')}</Link>
          <Button kind="secondary" onClick={onClose}>{t('Close')}</Button>
        </div>
      </Card>
    );
  }
  const value = provider || data.accounts.find((a) => a.isDefault)?.provider || data.accounts[0]!.provider;
  return (
    <Card title={t('Book courier for {n} orders', { n: count })}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Book with')}>
          <select className={inputClass} value={value} onChange={(e) => setProvider(e.target.value)}>
            {data.accounts.map((a) => <option key={a.provider} value={a.provider}>{t(COURIER_NAMES[a.provider])}</option>)}
          </select>
        </Field>
        <Field label={t('Weight of each, in kg')}><input type="number" min="0.05" max="10" step="0.05" className={inputClass} value={weight} onChange={(e) => setWeight(e.target.value)} /></Field>
      </div>
      <p className="text-sm text-muted">{t('Only confirmed and packed orders that are not booked yet are sent.')}</p>
      <div className="flex gap-2">
        <Button disabled={busy} onClick={() => onBook(value, Math.round(Number(weight) * 1000))}>{busy ? t('Booking…') : t('Book now')}</Button>
        <Button kind="secondary" onClick={onClose}>{t('Close')}</Button>
      </div>
    </Card>
  );
}
