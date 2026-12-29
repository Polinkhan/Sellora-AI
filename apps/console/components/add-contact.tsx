'use client';

import { toAsciiDigits } from '@sellora/shared';
import { HumanCheck } from '@sellora/ui';
import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useLanguage, useT } from '@/lib/i18n';
import { Button, ErrorNote, Field, inputClass } from './ui';

/** Adds a phone or an email to the account, after a code sent there. */
export function AddContact({ kind, onAdded }: { kind: 'phone' | 'email'; onAdded: () => void }) {
  const t = useT();
  const { language } = useLanguage();
  const [value, setValue] = useState('');
  const [code, setCode] = useState('');
  const [human, setHuman] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (sent) {
        await api('/auth/contact/verify', { method: 'POST', body: JSON.stringify({ [kind]: value, code }) });
        onAdded();
      } else {
        await api('/auth/contact/request', { method: 'POST', body: JSON.stringify({ [kind]: value, human }) });
        setSent(true);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setHuman('');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <ErrorNote>{error}</ErrorNote>
      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        {sent ? (
          <Field label={t('Code sent to {to}', { to: value })}>
            <input autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} required className={inputClass} value={code} onChange={(e) => setCode(toAsciiDigits(e.target.value).replace(/\D/g, ''))} />
          </Field>
        ) : kind === 'phone' ? (
          <Field label={t('Mobile number')}><input type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" required className={inputClass} value={value} onChange={(e) => setValue(e.target.value)} /></Field>
        ) : (
          <Field label={t('Email')}><input type="email" autoComplete="email" placeholder="name@example.com" required className={inputClass} value={value} onChange={(e) => setValue(e.target.value)} /></Field>
        )}
        <Button type="submit" kind="secondary" disabled={busy}>{busy ? t('Please wait…') : sent ? t('Verify') : t('Send code')}</Button>
      </div>
      {sent ? (
        <Button kind="quiet" disabled={busy} className="self-start" onClick={() => { setSent(false); setCode(''); setError(''); }}>{kind === 'phone' ? t('Use a different number') : t('Use a different email')}</Button>
      ) : (
        <HumanCheck key={String(busy)} onToken={setHuman} language={language} />
      )}
    </form>
  );
}
