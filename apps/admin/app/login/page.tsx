'use client';

import { Button, ErrorNote, Field, HumanCheck, inputClass } from '@sellora/ui';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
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
        await api('/auth/otp/verify', 'POST', { phone, code });
        router.replace('/');
      } else {
        await api('/auth/otp/request', 'POST', { phone, human });
        setSent(true);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-5">
      <h1 className="text-2xl font-bold tracking-tight">Sellora AI admin</h1>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Mobile number"><input type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={sent} required placeholder="01XXXXXXXXX" className={inputClass} /></Field>
        {sent && <Field label="Code from the SMS"><input autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required className={inputClass} /></Field>}
        {!sent && <HumanCheck key={String(busy)} onToken={setHuman} />}
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" disabled={busy}>{busy ? 'Please wait…' : sent ? 'Sign in' : 'Send code'}</Button>
      </form>
    </main>
  );
}
