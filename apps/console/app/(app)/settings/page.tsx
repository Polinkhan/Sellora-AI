'use client';

import { paisaToTaka, takaToPaisa, type Language } from '@sellora/shared';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button, Card, ErrorNote, Field, PageHeader, TakaInput, buttonClass, inputClass } from '@/components/ui';
import { ApiError, api, errorMessage, storefrontUrl, type ShopSettings } from '@/lib/api';
import { useShop, useShopData } from '@/lib/shop';

export default function SettingsPage() {
  const { data, error } = useShopData<ShopSettings>('/settings');
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return <p className="text-slate">Loading settings…</p>;
  return <SettingsForm initial={data} />;
}

function SettingsForm({ initial }: { initial: ShopSettings }) {
  const { shop, phone, canEdit, refresh } = useShop();
  const [name, setName] = useState(initial.name);
  const [language, setLanguage] = useState<Language>(initial.language);
  const [contactPhone, setContactPhone] = useState(initial.contactPhone ?? '');
  const [inside, setInside] = useState(paisaToTaka(initial.deliveryInside));
  const [outside, setOutside] = useState(paisaToTaka(initial.deliveryOutside));
  const [free, setFree] = useState(paisaToTaka(initial.freeDeliveryMin));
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
        body: JSON.stringify({ name, language, contactPhone: contactPhone.trim() || null, ...amounts, freeDeliveryMin }),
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
    <form onSubmit={save} className="flex flex-col gap-6">
      <PageHeader title="Settings" note={storefrontUrl(shop.subdomain).replace(/^https?:\/\//, '')} />
      <ErrorNote>{error}</ErrorNote>
      {saved && <p role="status" className="rounded-xl bg-brand-tint px-4 py-3 text-sm font-medium text-brand">Saved. Your shop shows the changes now.</p>}
      <fieldset disabled={!canEdit} className="contents">
        <Card title="Shop">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Shop name" error={errors.name}><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Phone for buyers" hint="Optional. Shown on your shop." error={errors.contactPhone}>
              <input type="tel" className={inputClass} placeholder={phone} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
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
      </fieldset>
      {canEdit && <Button type="submit" disabled={busy} className="self-start">{busy ? 'Saving…' : 'Save settings'}</Button>}
      {canEdit && (
        <Card title="Order checks">
          <p className="text-sm text-slate">Phone codes, item limits, the blocklist and incomplete orders.</p>
          <Link href="/settings/checks" className={`${buttonClass('secondary')} self-start`}>Open order checks</Link>
        </Card>
      )}
      <button
        type="button"
        className="self-start text-sm font-semibold text-slate hover:text-ink md:hidden"
        onClick={async () => {
          await api('/auth/logout', { method: 'POST' });
          window.location.assign('/signup');
        }}
      >
        Sign out
      </button>
    </form>
  );
}
