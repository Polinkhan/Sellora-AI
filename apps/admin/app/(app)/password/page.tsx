'use client';

import { Button, Card, ErrorNote, Field, PageHeader, inputClass } from '@sellora/ui';
import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';

export default function PasswordPage() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setDone(false);
    if (next !== again) return setError('The two new passwords are not the same.');
    setBusy(true);
    setError('');
    try {
      await api('/admin/password', 'POST', { current, next });
      setCurrent('');
      setNext('');
      setAgain('');
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Change password" note="Signs you out on every other computer and phone." />
      <Card>
        <form onSubmit={submit} className="flex max-w-md flex-col gap-5">
          <Field label="Current password"><input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} className={inputClass} /></Field>
          <Field label="New password" hint="At least 10 characters."><input type="password" autoComplete="new-password" minLength={10} required value={next} onChange={(e) => setNext(e.target.value)} className={inputClass} /></Field>
          <Field label="New password again"><input type="password" autoComplete="new-password" minLength={10} required value={again} onChange={(e) => setAgain(e.target.value)} className={inputClass} /></Field>
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" disabled={busy} className="self-start">{busy ? 'Please wait…' : 'Change password'}</Button>
          <p role="status" className="text-[15px] font-medium text-brand empty:hidden">{done && 'Your password is changed.'}</p>
        </form>
      </Card>
    </>
  );
}
