'use client';

import { REPORT_REASONS, REPORT_REASON_NAMES, type Language } from '@sellora/shared';
import { useState, type FormEvent } from 'react';
import { textFor } from '@/lib/text';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export function ReportForm({ subdomain, language }: { subdomain: string; language: Language }) {
  const t = textFor(language);
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)));
    setState('busy');
    const res = await fetch(`${API}/v1/public/shops/${encodeURIComponent(subdomain)}/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).catch(() => null);
    setState(res?.ok ? 'done' : 'failed');
  }

  if (state === 'done') return <p role="status" className="mt-8 text-lg font-semibold">{t.reportDone}</p>;
  const input = 'mt-2 w-full rounded-xl bg-field px-4 text-[17px] outline-none transition-[background-color,box-shadow] focus:bg-white focus:shadow-[0_0_0_2px_var(--color-brand)]';
  return (
    <form onSubmit={send} className="mt-8 flex flex-col gap-5">
      <fieldset>
        <legend className="text-sm font-semibold">{t.reportWhy}</legend>
        <div className="mt-2 flex flex-col">
          {REPORT_REASONS.map((r) => (
            <label key={r} className="flex min-h-11 items-center gap-3"><input type="radio" name="reason" value={r} required className="size-5" />{REPORT_REASON_NAMES[r][language]}</label>
          ))}
        </div>
      </fieldset>
      <label className="text-sm font-semibold">{t.reportMore}<textarea name="text" required minLength={10} maxLength={2000} rows={5} className={`${input} py-2.5 font-normal`} /></label>
      <label className="text-sm font-semibold">{t.reportPhone}<input name="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="01XXXXXXXXX" className={`${input} h-12 font-normal`} /></label>
      {state === 'failed' && <p role="alert" className="text-sm font-medium text-danger">{t.reportFailed}</p>}
      <button type="submit" disabled={state === 'busy'} className="h-12 rounded-button bg-brand font-semibold text-white disabled:opacity-50">{state === 'busy' ? t.sending : t.reportSend}</button>
    </form>
  );
}
