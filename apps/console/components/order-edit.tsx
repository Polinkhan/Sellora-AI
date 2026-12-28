'use client';

import { DISTRICTS, paisaToTaka, takaToPaisa } from '@sellora/shared';
import { useState, type FormEvent } from 'react';
import { api, errorMessage, fieldErrors, type OrderDetail } from '@/lib/api';
import { useT, placeName } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { Button, Card, ErrorNote, Field, TakaInput, inputClass } from './ui';

/** Fixes a typo or a short address before the parcel is booked, and records money paid in advance. */
export function EditOrder({ order, onSaved, onClose }: { order: OrderDetail; onSaved: (o: OrderDetail) => void; onClose: () => void }) {
  const t = useT();
  const { shop } = useShop();
  const [form, setForm] = useState({
    name: order.name,
    phone: order.phone,
    address: order.address,
    area: order.area,
    district: order.district,
    note: order.note,
    deliveryCharge: String(paisaToTaka(order.deliveryCharge)),
    discount: order.discount ? String(paisaToTaka(order.discount)) : '',
    advancePaid: order.advancePaid ? String(paisaToTaka(order.advancePaid)) : '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  });

  async function save(e: FormEvent) {
    e.preventDefault();
    const deliveryCharge = takaToPaisa(form.deliveryCharge || '0');
    const advancePaid = takaToPaisa(form.advancePaid || '0');
    const discount = takaToPaisa(form.discount || '0');
    const amount = t('Enter an amount in taka.');
    setErrors({ ...(deliveryCharge === null && { deliveryCharge: amount }), ...(discount === null && { discount: amount }), ...(advancePaid === null && { advancePaid: amount }) });
    if (deliveryCharge === null || discount === null || advancePaid === null) return;
    setBusy(true);
    setError('');
    try {
      onSaved(await api<OrderDetail>(`/shops/${shop.id}/orders/${order.id}`, { method: 'PATCH', body: JSON.stringify({ ...form, deliveryCharge, discount, advancePaid }) }));
    } catch (err) {
      const fields = fieldErrors(err);
      if (fields) setErrors(fields);
      else setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Card title={t('Edit order')}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Name')} error={errors.name}><input className={inputClass} {...field('name')} /></Field>
          <Field label={t('Phone')} error={errors.phone}><input type="tel" className={inputClass} {...field('phone')} /></Field>
        </div>
        <Field label={t('Address')} error={errors.address}><input className={inputClass} {...field('address')} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Area or thana')} error={errors.area}><input className={inputClass} {...field('area')} /></Field>
          <Field label={t('District')} error={errors.district}>
            <select className={inputClass} {...field('district')}>{DISTRICTS.map((d) => <option key={d.id} value={d.id}>{placeName(d.id)}</option>)}</select>
          </Field>
          <Field label={t('Delivery charge')} error={errors.deliveryCharge}><TakaInput {...field('deliveryCharge')} /></Field>
          <Field label={t('Discount')} error={errors.discount}><TakaInput {...field('discount')} /></Field>
          <Field label={t('Paid in advance')} hint={t('The courier collects the rest.')} error={errors.advancePaid}><TakaInput {...field('advancePaid')} /></Field>
        </div>
        <Field label={t('Note')} error={errors.note}><input maxLength={500} className={inputClass} {...field('note')} /></Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{busy ? t('Saving…') : t('Save changes')}</Button>
          <Button kind="secondary" onClick={onClose}>{t('Close')}</Button>
        </div>
      </form>
    </Card>
  );
}
