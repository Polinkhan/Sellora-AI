'use client';

import { DISTRICTS, districtName, paisaToTaka, takaToPaisa, type BlockAction, type BlockKind, type VerifyMode } from '@sellora/shared';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button, Card, ErrorNote, Field, PageHeader, TakaInput, inputClass } from '@/components/ui';
import { ApiError, api, errorMessage, type OrderChecks } from '@/lib/api';
import { useShop, useShopData } from '@/lib/shop';

const KINDS: Record<BlockKind, string> = { phone: 'Phone number', area: 'Area', district: 'District' };

export default function ChecksPage() {
  const { canEdit } = useShop();
  if (!canEdit) return <ErrorNote>Only the shop owner or a manager can change order checks.</ErrorNote>;
  return <Checks />;
}

function Checks() {
  const { data, setData, error } = useShopData<OrderChecks>('/checks');
  return (
    <>
      <Link href="/settings" className="self-start text-sm font-semibold text-brand hover:underline">Back to settings</Link>
      <PageHeader title="Order checks" note="Every order gets a risk level. These rules decide what else happens." />
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <p className="text-slate">Loading…</p>}
      {data && <RulesForm checks={data} onSaved={setData} />}
      {data && <Blocklist checks={data} onChange={setData} />}
    </>
  );
}

function RulesForm({ checks, onSaved }: { checks: OrderChecks; onSaved: (c: OrderChecks) => void }) {
  const { shop } = useShop();
  const [rules, setRules] = useState(checks.rules);
  const [above, setAbove] = useState(paisaToTaka(checks.rules.verifyAbove));
  const [most, setMost] = useState(String(checks.rules.maxPerOrder ?? ''));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const change = (next: Partial<typeof rules>) => {
    setRules({ ...rules, ...next });
    setSaved(false);
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    const verifyAbove = above.trim() ? takaToPaisa(above) : null;
    const maxPerOrder = most.trim() ? Number(most) : null;
    const found: Record<string, string> = {};
    if (above.trim() && !verifyAbove) found.verifyAbove = 'Enter an amount in taka, or leave it empty.';
    if (maxPerOrder !== null && !Number.isInteger(maxPerOrder)) found.maxPerOrder = 'Enter a whole number, or leave it empty.';
    setErrors(found);
    setError('');
    setSaved(false);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      onSaved(await api<OrderChecks>(`/shops/${shop.id}/checks`, { method: 'PATCH', body: JSON.stringify({ ...rules, verifyAbove, maxPerOrder }) }));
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
      <Card title="Before an order is placed">
        {!checks.smsReady && (
          <p className="rounded-xl bg-paper px-4 py-3 text-sm">SMS isn&apos;t connected yet, so buyers aren&apos;t asked for a code. Orders still arrive with their risk level.</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Confirm the phone with an SMS code" hint="Stops wrong and borrowed numbers. It adds a step for the buyer.">
            <select className={inputClass} value={rules.verifyMode} onChange={(e) => change({ verifyMode: e.target.value as VerifyMode })}>
              <option value="off">Never</option>
              <option value="risky">Only risky or large orders</option>
              <option value="all">Every order</option>
            </select>
          </Field>
          {rules.verifyMode === 'risky' && (
            <Field label="An order is large from" hint="Leave empty to ask only for risky orders." error={errors.verifyAbove}>
              <TakaInput value={above} onChange={(e) => { setAbove(e.target.value); setSaved(false); }} />
            </Field>
          )}
          <Field label="Most items in one order" hint="Leave empty for no limit. Orders you add yourself aren't limited." error={errors.maxPerOrder}>
            <input inputMode="numeric" className={inputClass} value={most} onChange={(e) => { setMost(e.target.value); setSaved(false); }} />
          </Field>
          <Field label="Orders from the blocklist" hint={rules.blockAction === 'refuse' ? 'The buyer is asked to call the shop.' : 'The order arrives marked as high risk.'}>
            <select className={inputClass} value={rules.blockAction} onChange={(e) => change({ blockAction: e.target.value as BlockAction })}>
              <option value="refuse">Refuse them</option>
              <option value="hold">Take them, marked high risk</option>
            </select>
          </Field>
        </div>
      </Card>
      <Card title="Incomplete orders">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 size-5 accent-brand" checked={rules.saveIncomplete} onChange={(e) => change({ saveIncomplete: e.target.checked })} />
          <span>
            <span className="block font-semibold">Save a buyer&apos;s phone number while they type</span>
            <span className="mt-0.5 block text-muted">So you can call buyers who leave. The order form tells them this. Numbers are deleted after 30 days.</span>
          </span>
        </label>
      </Card>
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save rules'}</Button>
        <p role="status" className="text-sm font-medium text-brand">{saved && 'Saved.'}</p>
      </div>
    </form>
  );
}

function Blocklist({ checks, onChange }: { checks: OrderChecks; onChange: (c: OrderChecks) => void }) {
  const { shop } = useShop();
  const [kind, setKind] = useState<BlockKind>('phone');
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(path: string, init: RequestInit) {
    setBusy(true);
    setError('');
    try {
      onChange(await api<OrderChecks>(`/shops/${shop.id}/checks/blocklist${path}`, init));
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    if (await run('', { method: 'POST', body: JSON.stringify({ kind, value, note }) })) {
      setValue('');
      setNote('');
    }
  }

  return (
    <Card title="Blocklist">
      <form onSubmit={add} className="grid gap-3 sm:grid-cols-[180px_1fr_1fr_auto] sm:items-end">
        <Field label="Block a">
          <select className={inputClass} value={kind} onChange={(e) => { setKind(e.target.value as BlockKind); setValue(''); }}>
            {Object.entries(KINDS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </Field>
        <Field label={KINDS[kind]}>
          {kind === 'district' ? (
            <select className={inputClass} required value={value} onChange={(e) => setValue(e.target.value)}>
              <option value="">Choose</option>
              {DISTRICTS.map((d) => <option key={d.id} value={d.id}>{d.en}</option>)}
            </select>
          ) : (
            <input className={inputClass} required type={kind === 'phone' ? 'tel' : 'text'} placeholder={kind === 'phone' ? '01XXXXXXXXX' : 'Mirpur'} value={value} onChange={(e) => setValue(e.target.value)} />
          )}
        </Field>
        <Field label="Reason (only you see it)"><input className={inputClass} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <Button type="submit" kind="secondary" disabled={busy}>Block</Button>
      </form>
      {kind === 'area' && <p className="text-sm text-muted">Matches any area with this text in it. Buyers may write an area in Bangla or English, so block both spellings.</p>}
      <ErrorNote>{error}</ErrorNote>
      {checks.blocklist.length === 0 ? (
        <p className="border-t border-line pt-4 text-sm text-muted">Nothing is blocked.</p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {checks.blocklist.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-4 py-2">
              <span className="min-w-0 text-sm">
                <span className="font-semibold">{b.kind === 'district' ? districtName(b.value) : b.value}</span>
                <span className="block text-muted">{KINDS[b.kind]}{b.note && `, ${b.note}`}</span>
              </span>
              <button type="button" disabled={busy} onClick={() => run(`/${b.id}`, { method: 'DELETE' })} className="h-11 px-2 text-sm font-semibold text-slate hover:text-danger">Unblock</button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
