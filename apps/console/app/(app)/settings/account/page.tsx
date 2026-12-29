'use client';

import type { Language } from '@sellora/shared';
import Link from 'next/link';
import { useState } from 'react';
import { AddContact } from '@/components/add-contact';
import { ThemeChoice } from '@/components/shell';
import { toast } from '@/components/toast';
import { BackArrow, Button, Card, Field, PageHeader, backClass, inputClass } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useLanguage, useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';

/** The seller's own name and console language, the same in every shop they work in. */
export default function AccountPage() {
  const t = useT();
  const { user, contact, shops, refresh } = useShop();
  const ownsShop = shops.some((s) => s.role === 'owner');
  const missing = !user.phone ? 'phone' : !user.email ? 'email' : null;
  const [leaving, setLeaving] = useState(false);
  const { language, setLanguage } = useLanguage();
  const [name, setName] = useState(user.name ?? '');
  const [message, setMessage] = useState('');

  async function save(change: { name?: string; language?: Language }) {
    try {
      await api('/auth/me', { method: 'PATCH', body: JSON.stringify(change) });
      if (change.language) setLanguage(change.language);
      await refresh();
      toast(t('Saved.'));
      setMessage('');
    } catch (e) {
      setMessage(errorMessage(e));
    }
  }

  return (
    <>
      <Link href="/settings" className={`${backClass} lg:hidden`}><BackArrow />{t('Back to settings')}</Link>
    <PageHeader title={t('Your account')} note={contact} />
    <Card title={t('How the console looks')} note={t('Only on this device.')}>
      <ThemeChoice />
    </Card>
    <Card title={t('Name and language')}>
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
    <Card title={t('How you sign in')} note={missing === 'phone' ? t('Add your mobile number too. Invitations from other shops go there.') : missing ? t('Add your email too, so you can still get in when an SMS does not arrive.') : user.phone && user.email ? t('A code to either one signs you in.') : undefined}>
      <dl className="flex flex-col gap-2 text-[15px]">
        {user.phone && <div className="flex justify-between gap-4"><dt className="text-muted">{t('Mobile number')}</dt><dd className="tabular-nums">{user.phone}</dd></div>}
        {user.email && <div className="flex justify-between gap-4"><dt className="text-muted">{t('Email')}</dt><dd className="min-w-0 break-all">{user.email}</dd></div>}
      </dl>
      {missing && <AddContact key={missing} kind={missing} onAdded={() => void refresh().then(() => toast(t('Saved.')))} />}
    </Card>
    <Card title={t('Signed in somewhere else?')} note={t('Signs you out here and on every other phone and computer.')}>
      <Button kind="secondary" className="self-start" onClick={() => void api('/auth/logout-everywhere', { method: 'POST' }).then(() => window.location.assign('/signup'), (e) => setMessage(errorMessage(e)))}>{t('Sign out on all devices')}</Button>
      {!ownsShop &&
        (leaving ? (
          <div className="flex flex-col gap-3">
            <p className="text-[15px] leading-6 text-muted">{t('You lose access to every shop you help in, at once. The shops stay as they are.')}</p>
            <div className="flex flex-wrap gap-2">
              <Button kind="danger" onClick={() => void api('/auth/me', { method: 'DELETE' }).then(() => window.location.assign('/signup'), (e) => setMessage(errorMessage(e)))}>{t('Delete my account')}</Button>
              <Button kind="secondary" onClick={() => setLeaving(false)}>{t('Keep it')}</Button>
            </div>
          </div>
        ) : (
          <Button kind="secondary" className="self-start" onClick={() => setLeaving(true)}>{t('Delete my account')}</Button>
        ))}
    </Card>
    </>
  );
}
