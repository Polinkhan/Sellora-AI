'use client';

import { CLOSED_DAYS, EXPORTS, paisaToTaka, takaToPaisa, type ExportKind, type Language } from '@sellora/shared';
import { CreditCard, Globe, MessageCircle, ShieldCheck, Truck, UsersRound, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { CreditsCard } from '@/components/credits';
import { Button, Card, ErrorNote, Field, PageHeader, Skeleton, TakaInput, inputClass } from '@/components/ui';
import { useLanguage, useT } from '@/lib/i18n';
import { ApiError, api, downloadFrom, errorMessage, type ShopSettings } from '@/lib/api';
import { useShop, useShopData } from '@/lib/shop';

export default function SettingsPage() {
  const t = useT();
  const { data, error } = useShopData<ShopSettings>('/settings');
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return <Skeleton label={t('Loading settings…')} />;
  return <SettingsForm initial={data} />;
}

type Row = { href: string; icon: LucideIcon; title: string; text: string; show?: boolean };

/** Settings with a page of their own. */
function MoreSettings() {
  const t = useT();
  const { canEdit, isOwner } = useShop();
  const rows: Row[] = [
    { href: '/settings/plan', icon: CreditCard, title: t('Plan and payments'), text: t('Your plan, what you use of it, and receipts.'), show: isOwner },
    { href: '/settings/channels', icon: MessageCircle, title: t('Facebook and WhatsApp'), text: t('Publish to your Page, and send buyers order messages on WhatsApp.'), show: canEdit },
    { href: '/settings/couriers', icon: Truck, title: t('Couriers'), text: t('Book Steadfast, Pathao or RedX from an order, and follow the parcel here.'), show: true },
    { href: '/settings/checks', icon: ShieldCheck, title: t('Order checks'), text: t('Phone codes, item limits, the blocklist and incomplete orders.'), show: canEdit },
    { href: '/settings/staff', icon: UsersRound, title: t('Staff'), text: t('Invite people to help with orders and products.'), show: isOwner },
    { href: '/settings/domain', icon: Globe, title: t('Your own domain'), text: t('Give your shop an address like www.rupkotha.com.'), show: isOwner },
  ];
  return (
    <nav aria-label={t('More settings')}>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.filter((r) => r.show).map((r) => (
          <li key={r.href}>
            <Link href={r.href} className="card card-link flex h-full gap-4 p-5">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-tint text-brand"><r.icon size={20} strokeWidth={1.8} /></span>
              <span><span className="block font-semibold">{r.title}</span><span className="mt-0.5 block text-sm text-muted">{r.text}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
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
      <PageHeader title={t('Settings')} note={shop.url.replace(/^https?:\/\//, '')} />
      <MoreSettings />
      <ErrorNote>{error}</ErrorNote>
      {saved && <p role="status" className="rounded-xl bg-brand-tint px-4 py-3 text-sm font-medium text-brand">{t('Saved. Your shop shows the changes now.')}</p>}
      <fieldset disabled={!canEdit} className="contents">
        <Card title={t('Shop')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('Shop name')} error={errors.name}><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label={t('Phone for buyers')} hint={t('Optional. Shown on your shop.')} error={errors.contactPhone}>
              <input type="tel" className={inputClass} placeholder={phone} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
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
      {canEdit && <Button type="submit" disabled={busy} className="self-start">{busy ? t('Saving…') : t('Save settings')}</Button>}
    </form>
      {canEdit && <CreditsCard />}
      <Account />
      {canEdit && <Exports />}
      {isOwner && <CloseShop />}
    </>
  );
}

/** The seller's own name and console language, the same in every shop they work in. */
function Account() {
  const t = useT();
  const { user, shops, refresh } = useShop();
  const ownsShop = shops.some((s) => s.role === 'owner');
  const [leaving, setLeaving] = useState(false);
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
      <Button kind="secondary" className="self-start" onClick={() => void api('/auth/logout-everywhere', { method: 'POST' }).then(() => window.location.assign('/signup'), (e) => setMessage(errorMessage(e)))}>{t('Sign out on all devices')}</Button>
      {!ownsShop &&
        (leaving ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-slate">{t('You lose access to every shop you help in, at once. The shops stay as they are.')}</p>
            <div className="flex flex-wrap gap-2">
              <Button kind="danger" onClick={() => void api('/auth/me', { method: 'DELETE' }).then(() => window.location.assign('/signup'), (e) => setMessage(errorMessage(e)))}>{t('Delete my account')}</Button>
              <Button kind="secondary" onClick={() => setLeaving(false)}>{t('Keep it')}</Button>
            </div>
          </div>
        ) : (
          <Button kind="secondary" className="self-start" onClick={() => setLeaving(true)}>{t('Delete my account')}</Button>
        ))}
    </Card>
  );
}

const EXPORT_NAMES: Record<ExportKind, string> = { orders: 'Orders', customers: 'Customers', products: 'Products', all: 'Everything' };

function Exports() {
  const t = useT();
  const { shop } = useShop();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function get(kind: ExportKind) {
    setBusy(true);
    setError('');
    try {
      await downloadFrom(`/shops/${shop.id}/export/${kind}`, `${shop.subdomain}-${kind}.${kind === 'all' ? 'json' : 'csv'}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title={t('Download your data')}>
      <p className="text-sm text-slate">{t('Orders, customers and products open in Excel and Google Sheets. Everything is one large file (JSON) with your pages, posts and messages too, for moving to another service.')}</p>
      <div className="flex flex-wrap gap-2">
        {EXPORTS.map((k) => <Button key={k} kind="secondary" disabled={busy} onClick={() => get(k)}>{t(EXPORT_NAMES[k])}</Button>)}
      </div>
      <ErrorNote>{error}</ErrorNote>
    </Card>
  );
}

/** The owner closes the shop here, or opens it again within 30 days. */
function CloseShop() {
  const t = useT();
  const { shop, refresh } = useShop();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(what: 'close' | 'reopen') {
    setBusy(true);
    setError('');
    try {
      await api(`/shops/${shop.id}/${what}`, { method: 'POST', body: JSON.stringify(what === 'close' ? { name } : {}) });
      setOpen(false);
      setName('');
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card id="close" title={t(shop.deleteAt ? 'This shop is closed' : 'Close this shop')}>
      {shop.deleteAt ? (
        <>
          <p className="text-sm text-slate">{t('Everything in it is still here. Open it again and buyers can order at once.')}</p>
          <Button className="self-start" disabled={busy} onClick={() => send('reopen')}>{t('Open it again')}</Button>
        </>
      ) : (
        <>
          <p className="text-sm text-slate">{t('Buyers see it closed at once. After {n} days its products, orders, customers and photos are deleted for good. Download your data first.', { n: CLOSED_DAYS })}</p>
          {open ? (
            <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void send('close'); }}>
              <Field label={t('Type {name} to close it', { name: shop.name })}><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" required /></Field>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" kind="danger" disabled={busy || name.trim() !== shop.name.trim()}>{t('Close this shop')}</Button>
                <Button kind="secondary" onClick={() => setOpen(false)}>{t('Keep it')}</Button>
              </div>
            </form>
          ) : (
            <Button kind="secondary" className="self-start" onClick={() => setOpen(true)}>{t('Close this shop')}</Button>
          )}
        </>
      )}
      <ErrorNote>{error}</ErrorNote>
    </Card>
  );
}
