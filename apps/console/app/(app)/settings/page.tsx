'use client';

import { EXPORTS, paisaToTaka, takaToPaisa, type ExportKind, type Language } from '@sellora/shared';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { CreditsCard } from '@/components/credits';
import { Button, Card, ErrorNote, Field, PageHeader, TakaInput, buttonClass, inputClass } from '@/components/ui';
import { useLanguage, useT } from '@/lib/i18n';
import { ApiError, api, downloadFrom, errorMessage, type ShopSettings } from '@/lib/api';
import { useShop, useShopData } from '@/lib/shop';

export default function SettingsPage() {
  const { data, error } = useShopData<ShopSettings>('/settings');
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return <p className="text-slate">Loading settings…</p>;
  return <SettingsForm initial={data} />;
}

function SettingsForm({ initial }: { initial: ShopSettings }) {
  const t = useT();
  const { shop, phone, canEdit, isOwner, refresh } = useShop();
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
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    const amounts = { deliveryInside: takaToPaisa(inside), deliveryOutside: takaToPaisa(outside) };
    const freeDeliveryMin = free.trim() ? takaToPaisa(free) : null;
    const found: Record<string, string> = {};
    for (const [field, value] of Object.entries(amounts)) if (value === null) found[field] = 'Enter an amount in taka. Use 0 for free.';
    if (free.trim() && !freeDeliveryMin) found.freeDeliveryMin = 'Enter an amount in taka, or leave it empty.';
    setErrors(found);
    setError('');
    setSaved(false);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await api(`/shops/${shop.id}/settings`, {
        method: 'PATCH',
        body: JSON.stringify({ name, language, contactPhone: contactPhone.trim() || null, ...amounts, freeDeliveryMin, ...more }),
      });
      await refresh();
      setSaved(true);
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((f) => [f.field, f.message])));
      else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <form onSubmit={save} className="flex flex-col gap-6">
      <PageHeader title="Settings" note={shop.url.replace(/^https?:\/\//, '')} />
      <ErrorNote>{error}</ErrorNote>
      {saved && <p role="status" className="rounded-xl bg-brand-tint px-4 py-3 text-sm font-medium text-brand">Saved. Your shop shows the changes now.</p>}
      <fieldset disabled={!canEdit} className="contents">
        <Card title="Shop">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Shop name" error={errors.name}><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Phone for buyers" hint="Optional. Shown on your shop." error={errors.contactPhone}>
              <input type="tel" className={inputClass} placeholder={phone} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
            </Field>
            <Field label={t('WhatsApp number for buyers')} hint={t('Optional. Adds a WhatsApp button to your shop. Any number works.')} error={errors.whatsappNumber}>
              <input type="tel" className={inputClass} {...extra('whatsappNumber')} />
            </Field>
            <Field label="Shop language" hint="Buttons and the order form. Product text stays as you wrote it.">
              <select className={inputClass} value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
                <option value="en">English</option>
                <option value="bn">বাংলা</option>
              </select>
            </Field>
          </div>
        </Card>
        <Card title="Delivery charges">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Inside Dhaka city" error={errors.deliveryInside}><TakaInput value={inside} onChange={(e) => setInside(e.target.value)} /></Field>
            <Field label="Outside Dhaka city" error={errors.deliveryOutside}><TakaInput value={outside} onChange={(e) => setOutside(e.target.value)} /></Field>
            <Field label="Free delivery from" hint="Leave empty for never." error={errors.freeDeliveryMin}><TakaInput value={free} onChange={(e) => setFree(e.target.value)} /></Field>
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
        <Card title="Facebook Pixel">
          <Field label={t('Pixel ID')} hint={t('Measures visits, carts and orders for your ads. Find the number in Meta Events Manager.')} error={errors.pixelId}><input inputMode="numeric" className={`${inputClass} sm:max-w-sm`} {...extra('pixelId')} /></Field>
        </Card>
      </fieldset>
      {canEdit && <Button type="submit" disabled={busy} className="self-start">{busy ? 'Saving…' : 'Save settings'}</Button>}
    </form>
      {isOwner && (
        <Card title={t('Plan and payments')}>
          <p className="text-sm text-slate">{t('Your plan, what you use of it, and receipts.')}</p>
          <Link href="/settings/plan" className={`${buttonClass('secondary')} self-start`}>{t('Open plan')}</Link>
        </Card>
      )}
      {isOwner && (
        <Card title={t('Your own domain')}>
          <p className="text-sm text-slate">{t('Give your shop an address like www.rupkotha.com.')}</p>
          <Link href="/settings/domain" className={`${buttonClass('secondary')} self-start`}>{t('Open domain')}</Link>
        </Card>
      )}
      {canEdit && <CreditsCard />}
      <Account />
      {isOwner && (
        <Card title={t('Staff')}>
          <p className="text-sm text-slate">{t('Invite people to help with orders and products.')}</p>
          <Link href="/settings/staff" className={`${buttonClass('secondary')} self-start`}>{t('Manage staff')}</Link>
        </Card>
      )}
      {canEdit && <Exports />}
      {canEdit && (
        <Card title={t('Facebook and WhatsApp')}>
          <p className="text-sm text-slate">{t('Publish to your Page, and send buyers order messages on WhatsApp.')}</p>
          <Link href="/settings/channels" className={`${buttonClass('secondary')} self-start`}>{t('Manage channels')}</Link>
        </Card>
      )}
      <Card title={t('Couriers')}>
        <p className="text-sm text-slate">{t('Book Steadfast, Pathao or RedX from an order, and follow the parcel here.')}</p>
        <Link href="/settings/couriers" className={`${buttonClass('secondary')} self-start`}>{t('Manage couriers')}</Link>
      </Card>
      {canEdit && (
        <Card title="Order checks">
          <p className="text-sm text-slate">Phone codes, item limits, the blocklist and incomplete orders.</p>
          <Link href="/settings/checks" className={`${buttonClass('secondary')} self-start`}>Open order checks</Link>
        </Card>
      )}
    </>
  );
}

/** The seller's own name and console language, the same in every shop they work in. */
function Account() {
  const t = useT();
  const { user, refresh } = useShop();
  const { language, setLanguage } = useLanguage();
  const [name, setName] = useState(user.name ?? '');
  const [message, setMessage] = useState('');

  async function save(change: { name?: string; language?: Language }) {
    try {
      await api('/auth/me', { method: 'PATCH', body: JSON.stringify(change) });
      if (change.language) setLanguage(change.language);
      await refresh();
      setMessage('Saved.');
    } catch (e) {
      setMessage(errorMessage(e));
    }
  }

  return (
    <Card title={t('Your account')}>
      <form
        className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void save({ name });
        }}
      >
        <Field label={t('Your name')}><input className={inputClass} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={t('Console language')}>
          <select className={inputClass} value={language} onChange={(e) => void save({ language: e.target.value as Language })}>
            <option value="en">English</option>
            <option value="bn">বাংলা</option>
          </select>
        </Field>
        <Button type="submit" kind="secondary">{t('Save name')}</Button>
      </form>
      <p role="status" className="text-sm font-medium text-slate empty:hidden">{message && t(message)}</p>
    </Card>
  );
}

const EXPORT_NAMES: Record<ExportKind, string> = { orders: 'Orders', customers: 'Customers', products: 'Products' };

function Exports() {
  const t = useT();
  const { shop } = useShop();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function get(kind: ExportKind) {
    setBusy(true);
    setError('');
    try {
      await downloadFrom(`/shops/${shop.id}/export/${kind}`, `${shop.subdomain}-${kind}.csv`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title={t('Download your data')}>
      <p className="text-sm text-slate">{t('Files open in Excel and Google Sheets.')}</p>
      <div className="flex flex-wrap gap-2">
        {EXPORTS.map((k) => <Button key={k} kind="secondary" disabled={busy} onClick={() => get(k)}>{t(EXPORT_NAMES[k])}</Button>)}
      </div>
      <ErrorNote>{error}</ErrorNote>
    </Card>
  );
}
