'use client';

import { Button, ErrorNote, Field, HumanCheck, Mark, inputClass } from '@sellora/ui';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [human, setHuman] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/admin/login', 'POST', { email, password, human });
      router.replace('/');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="card w-full max-w-[420px] p-7 sm:p-10">
      <Mark size={44} />
      <h1 className="display mb-8 mt-6 text-[2.25rem] leading-[1.05]">Admin sign in</h1>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label="Email"><input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} /></Field>
        <Field label="Password"><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required className={inputClass} /></Field>
        <HumanCheck key={String(busy)} onToken={setHuman} />
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Sign in'}</Button>
      </form>
      </div>
    </main>
  );
}
