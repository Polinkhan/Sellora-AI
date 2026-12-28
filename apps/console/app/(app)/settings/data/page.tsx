'use client';

import { CLOSED_DAYS, EXPORTS, type ExportKind } from '@sellora/shared';
import Link from 'next/link';
import { useState } from 'react';
import { BackArrow, Button, Card, ErrorNote, Field, PageHeader, backClass, inputClass } from '@/components/ui';
import { api, downloadFrom, errorMessage } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';

export default function DataPage() {
  const t = useT();
  const { isOwner } = useShop();
  return (
    <>
      <Link href="/settings" className={`${backClass} lg:hidden`}><BackArrow />{t('Back to settings')}</Link>
      <PageHeader title={t('Your data')} note={t('It belongs to you. Take it with you whenever you like.')} />
      <Exports />
      {isOwner && <CloseShop />}
    </>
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
      <p className="text-[15px] leading-6 text-muted">{t('Orders, customers and products open in Excel and Google Sheets. Everything is one large file (JSON) with your pages, posts and messages too, for moving to another service.')}</p>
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
          <p className="text-[15px] leading-6 text-muted">{t('Everything in it is still here. Open it again and buyers can order at once.')}</p>
          <Button className="self-start" disabled={busy} onClick={() => send('reopen')}>{t('Open it again')}</Button>
        </>
      ) : (
        <>
          <p className="text-[15px] leading-6 text-muted">{t('Buyers see it closed at once. After {n} days its products, orders, customers and photos are deleted for good. Download your data first.', { n: CLOSED_DAYS })}</p>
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
