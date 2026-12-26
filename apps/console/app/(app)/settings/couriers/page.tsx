'use client';

import { COURIER_FIELDS, COURIER_NAMES, type ConnectableCourier } from '@sellora/shared';
import { Truck } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { BackArrow, Badge, Button, Card, ErrorNote, Field, PageHeader, backClass, inputClass } from '@/components/ui';
import { api, errorMessage, fieldErrors, type Couriers } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

export default function CouriersPage() {
  const t = useT();
  const { shop, canEdit } = useShop();
  const { data, setData, error: loadError } = useShopData<Couriers>('/couriers');
  const [error, setError] = useState('');
  const [open, setOpen] = useState<ConnectableCourier | ''>('');

  async function run(path: string, method: string, body?: object) {
    setError('');
    try {
      setData(await api<Couriers>(`/shops/${shop.id}/couriers${path}`, { method, body: body && JSON.stringify(body) }));
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <>
      <Link href="/settings" className={backClass}><BackArrow />{t('Back to settings')}</Link>
      <PageHeader title={t('Couriers')} note={t('Connect your own merchant account. The courier pays you directly.')} />
      <ErrorNote>{loadError || error}</ErrorNote>
      {data?.available.map((provider) => {
        const account = data.accounts.find((a) => a.provider === provider);
        return (
          <Card key={provider}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-tint text-brand"><Truck size={20} strokeWidth={1.8} /></span>
              <div className="min-w-0 flex-1">
                <h2 className="flex flex-wrap items-center gap-2 text-[17px] font-semibold">
                  {t(COURIER_NAMES[provider])}
                  {account && !account.problem && <Badge tone="brand">{t('Connected')}</Badge>}
                  {account?.isDefault && data.accounts.length > 1 && <Badge>{t('Used first')}</Badge>}
                </h2>
                {account?.problem && <p className="mt-1 text-sm text-danger">{t('The courier stopped accepting these details. Connect again.')}</p>}
              </div>
              {canEdit && (
                <div className="flex flex-wrap gap-2">
                  {account && !account.isDefault && <Button kind="secondary" onClick={() => run(`/${provider}`, 'PATCH', { isDefault: true })}>{t('Use first')}</Button>}
                  <Button kind={account ? 'secondary' : 'primary'} onClick={() => setOpen(open === provider ? '' : provider)}>{account ? t('Change') : t('Connect')}</Button>
                </div>
              )}
            </div>
            {account && account.stores.length > 1 && (
              <Field label={t('Parcels are picked up from')}>
                <select disabled={!canEdit} className={`${inputClass} sm:max-w-sm`} value={account.storeId ?? ''} onChange={(e) => run(`/${provider}`, 'PATCH', { storeId: e.target.value })}>
                  {account.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
            )}
            {open === provider && canEdit && (
              <ConnectForm
                provider={provider}
                connected={!!account}
                onDone={(next) => {
                  setData(next);
                  setOpen('');
                }}
                onRemove={async () => {
                  await run(`/${provider}`, 'DELETE');
                  setOpen('');
                }}
              />
            )}
          </Card>
        );
      })}
    </>
  );
}

function ConnectForm({ provider, connected, onDone, onRemove }: {
  provider: ConnectableCourier;
  connected: boolean;
  onDone: (c: Couriers) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const { shop } = useShop();
  const { fields, where } = COURIER_FIELDS[provider];
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [webhook, setWebhook] = useState<{ url: string; secret: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const path = `/shops/${shop.id}/couriers`;

  async function connect(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setErrors({});
    try {
      onDone(await api<Couriers>(path, { method: 'POST', body: JSON.stringify({ provider, credentials: values }) }));
    } catch (err) {
      const fields = fieldErrors(err);
      if (fields) setErrors(fields);
      else setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 border-t border-line pt-4">
      <form onSubmit={connect} className="flex flex-col gap-4" autoComplete="off">
        <p className="text-sm text-slate">{t('Find these in: {place}', { place: t(where) })}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((f) => (
            <Field key={f.key} label={t(f.label)} error={errors[`credentials.${f.key}`]}>
              <input
                required
                type={f.secret ? 'password' : 'text'}
                autoComplete="off"
                data-1p-ignore
                className={inputClass}
                value={values[f.key] ?? ''}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              />
            </Field>
          ))}
        </div>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={busy}>{busy ? t('Checking with the courier…') : t('Save and connect')}</Button>
          {connected && !asking && <Button kind="danger" onClick={() => setAsking(true)}>{t('Disconnect')}</Button>}
        </div>
        <p className="text-sm text-muted">{t('We check the details with the courier and store them encrypted. Nobody can see them again, not even you.')}</p>
      </form>
      {asking && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-full text-sm text-slate">{t('Disconnect? Parcels already booked still go out, but their status no longer updates here.')}</p>
          <Button kind="danger" onClick={onRemove}>{t('Disconnect')}</Button>
          <Button kind="secondary" onClick={() => setAsking(false)}>{t('Keep it')}</Button>
        </div>
      )}
      {connected && (
        <div className="flex flex-col gap-2 text-sm">
          <p className="text-slate">{t('We ask the courier for updates every 30 minutes. For faster updates, add our webhook in the courier panel.')}</p>
          {webhook ? (
            <dl className="grid gap-1 break-all rounded-xl bg-paper p-3">
              <dt className="font-semibold">{t('Webhook address')}</dt><dd className="select-all">{webhook.url}</dd>
              <dt className="mt-2 font-semibold">{t('Secret or token')}</dt><dd className="select-all">{webhook.secret}</dd>
            </dl>
          ) : (
            <button type="button" className="h-11 self-start font-semibold text-brand hover:underline" onClick={() => api<{ url: string; secret: string }>(`${path}/${provider}/webhook`).then(setWebhook).catch((e) => setError(errorMessage(e)))}>
              {t('Show webhook details')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
