'use client';

import { paisaToTaka, takaToPaisa, type Language } from '@sellora/shared';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { SaveBar } from '@/components/save-bar';
import { toast } from '@/components/toast';
import { BackArrow, Card, ErrorNote, Field, PageHeader, Skeleton, TakaInput, backClass, inputClass } from '@/components/ui';
import { ApiError, api, errorMessage, type ShopSettings } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

export default function ShopSettingsPage() {
  const t = useT();
  const { data, error } = useShopData<ShopSettings>('/settings');
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return <Skeleton label={t('Loading settings…')} />;
  return <SettingsForm initial={data} />;
}

function SettingsForm({ initial }: { initial: ShopSettings }) {
  const t = useT();
  const { shop, user, canEdit, refresh } = useShop();
  const [name, setName] = useState(initial.name);
  const [language, setLanguage] = useState<Language>(initial.language);
  const [contactPhone, setContactPhone] = useState(initial.contactPhone ?? '');
  const [inside, setInside] = useState(paisaToTaka(initial.deliveryInside));
  const [outside, setOutside] = useState(paisaToTaka(initial.deliveryOutside));
  const [free, setFree] = useState(paisaToTaka(initial.freeDeliveryMin));
  const [more, setMore] = useState({ about: initial.about, address: initial.address, facebookUrl: initial.facebookUrl, returnPolicy: initial.returnPolicy, pixelId: initial.pixelId, whatsappNumber: initial.whatsappNumber, advanceText: initial.advanceText });
  const extra = (key: keyof typeof more) => ({ value: more[key], onChange: (e: { target: { value: string } }) => setMore({ ...more, [key]: e.target.value }) });
  const area = `${inputClass} h-auto py-2.5`;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const now = JSON.stringify([name, language, contactPhone, inside, outside, free, more]);
  const [kept, setKept] = useState(now);
  const undo = () => {
    const [a, b, c, d, f, g, h] = JSON.parse(kept) as [string, Language, string, string, string, string, typeof more];
    setName(a);
    setLanguage(b);
    setContactPhone(c);
    setInside(d);
    setOutside(f);
    setFree(g);
    setMore(h);
    setErrors({});
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    const amounts = { deliveryInside: takaToPaisa(inside), deliveryOutside: takaToPaisa(outside) };
    const freeDeliveryMin = free.trim() ? takaToPaisa(free) : null;
    const found: Record<string, string> = {};
    for (const [field, value] of Object.entries(amounts)) if (value === null) found[field] = 'Enter an amount in taka. Use 0 for free.';
    if (free.trim() && !freeDeliveryMin) found.freeDeliveryMin = 'Enter an amount in taka, or leave it empty.';
    setErrors(found);
    setError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await api(`/shops/${shop.id}/settings`, {
        method: 'PATCH',
        body: JSON.stringify({ name, language, contactPhone: contactPhone.trim() || null, ...amounts, freeDeliveryMin, ...more }),
      });
      await refresh();
      setKept(now);
      toast(t('Saved. Your shop shows the changes now.'));
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((f) => [f.field, f.message])));
      else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <Link href="/settings" className={`${backClass} lg:hidden`}><BackArrow />{t('Back to settings')}</Link>
      <PageHeader title={t('Shop')} note={shop.url.replace(/^https?:\/\//, '')} />
      <ErrorNote>{error}</ErrorNote>
      <fieldset disabled={!canEdit} className="contents">
        <Card title={t('Name and contact')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('Shop name')} error={errors.name}><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label={t('Phone for buyers')} hint={t('Optional. Shown on your shop.')} error={errors.contactPhone}>
              <input type="tel" className={inputClass} placeholder={user.phone ?? '01XXXXXXXXX'} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
            </Field>
            <Field label={t('WhatsApp number for buyers')} hint={t('Optional. Adds a WhatsApp button to your shop. Any number works.')} error={errors.whatsappNumber}>
              <input type="tel" className={inputClass} {...extra('whatsappNumber')} />
            </Field>
            <Field label={t('Shop language')} hint={t('Buttons and the order form. Product text stays as you wrote it.')}>
              <select className={inputClass} value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
                <option value="en">English</option>
                <option value="bn">বাংলা</option>
              </select>
            </Field>
          </div>
        </Card>
        <Card title={t('Delivery charges')}>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t('Inside Dhaka city')} error={errors.deliveryInside}><TakaInput value={inside} onChange={(e) => setInside(e.target.value)} /></Field>
            <Field label={t('Outside Dhaka city')} error={errors.deliveryOutside}><TakaInput value={outside} onChange={(e) => setOutside(e.target.value)} /></Field>
            <Field label={t('Free delivery from')} hint={t('Leave empty for never.')} error={errors.freeDeliveryMin}><TakaInput value={free} onChange={(e) => setFree(e.target.value)} /></Field>
          </div>
        </Card>
        <Card title={t('Bottom of every page')}>
          <Field label={t('About your shop')} hint={t('One or two sentences.')} error={errors.about}><textarea rows={2} maxLength={300} className={area} {...extra('about')} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('Address')} hint={t('Optional.')} error={errors.address}><input maxLength={200} className={inputClass} {...extra('address')} /></Field>
            <Field label={t('Facebook page link')} hint={t('Optional.')} error={errors.facebookUrl}><input className={inputClass} placeholder="https://facebook.com/…" {...extra('facebookUrl')} /></Field>
          </div>
          <Field label={t('Returns and refunds')} hint={t('Gets its own page. Only promise what you will do.')} error={errors.returnPolicy}><textarea rows={4} maxLength={3000} className={area} {...extra('returnPolicy')} /></Field>
        </Card>
        <Card title={t('Asking for an advance')}>
          <Field label={t('Message for risky orders')} hint={t('You send it yourself from the order page. The money goes straight to you.')} error={errors.advanceText}>
            <textarea rows={3} maxLength={400} className={area} placeholder={t('Please send ৳200 in advance to my bKash 01XXXXXXXXX, and we will ship your order today.')} {...extra('advanceText')} />
          </Field>
        </Card>
        <Card title={t('Facebook Pixel')}>
          <Field label={t('Pixel ID')} hint={t('Measures visits, carts and orders for your ads. Find the number in Meta Events Manager.')} error={errors.pixelId}><input inputMode="numeric" className={`${inputClass} sm:max-w-sm`} {...extra('pixelId')} /></Field>
        </Card>
      </fieldset>
      {canEdit && <SaveBar show={now !== kept} busy={busy} onUndo={undo} />}
    </form>
  );
}
