'use client';

import { IMPORT_COLUMNS, formatTaka, readProductSheet, toCsv } from '@sellora/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Button, Card, ErrorNote, PageHeader, inputClass } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { downloadText } from '@/lib/download';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';

const EXAMPLE = [
  [...IMPORT_COLUMNS],
  ['Cotton Saree', 1850, 2200, 12, 'Sarees', '', 'Soft handloom cotton, 12 hands.'],
  ['T-shirt', 450, '', 8, 'Men', 'M', 'Export quality cotton.'],
  ['T-shirt', 450, '', 5, 'Men', 'L', ''],
];

export default function ImportPage() {
  const t = useT();
  const router = useRouter();
  const { shop } = useShop();
  const [text, setText] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { products, problems } = useMemo(() => (text.trim() ? readProductSheet(text) : { products: [], problems: [] }), [text]);

  async function open(file: File | undefined) {
    if (!file) return;
    setError('');
    if (/\.(xlsx?|ods|numbers)$/i.test(file.name)) {
      return setError(t('Save the sheet as CSV first, or copy its cells and paste them below.'));
    }
    if (file.size > 2_000_000) return setError(t('This file is too large. Import up to 300 products at a time.'));
    setText(await file.text());
  }

  async function add() {
    setBusy(true);
    setError('');
    try {
      await api(`/shops/${shop.id}/products/import`, { method: 'POST', body: JSON.stringify({ products, show }) });
      router.push('/products');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <>
      <Link href="/products" className="self-start text-sm font-semibold text-brand hover:underline">{t('Back to products')}</Link>
      <PageHeader title={t('Import products')} note={t('Bring your product list from Excel or Google Sheets.')} />
      <Card title={t('Your list')}>
        <p className="text-sm text-slate">
          {t('Copy the cells from your sheet, headings included, and paste them here. Or choose a CSV file.')}
        </p>
        <textarea
          aria-label={t('Product list')}
          rows={8}
          className={`${inputClass} h-auto py-3 font-mono text-sm`}
          placeholder={'Name\tPrice\tOld price\tStock\tCategory\tOption\tDescription'}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex h-11 cursor-pointer items-center rounded-xl border border-line px-4 text-sm font-semibold focus-within:border-brand hover:border-ink">
            {t('Choose a CSV file')}
            <input
              type="file"
              accept=".csv,.tsv,.txt,text/csv"
              className="sr-only"
              onChange={(e) => {
                void open(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          <Button kind="secondary" onClick={() => downloadText('sellora-products.csv', toCsv(EXAMPLE))}>{t('Download an example')}</Button>
        </div>
        <p className="text-sm text-muted">{t('Only Name and Price are needed. For sizes or colours, repeat the name on a new row with a different option.')}</p>
      </Card>
      <ErrorNote>{error}</ErrorNote>

      {problems.length > 0 && (
        <Card title={t('Rows to fix: {n}', { n: problems.length })}>
          <ul className="max-h-60 space-y-1 overflow-y-auto text-sm">
            {problems.map((p, i) => <li key={i}><span className="font-semibold tabular-nums">{t('Row {n}', { n: p.row })}</span> <span className="text-slate">{t(p.message)}</span></li>)}
          </ul>
          <p className="text-sm text-muted">{t('These rows are left out unless you fix them.')}</p>
        </Card>
      )}

      {products.length > 0 && (
        <Card title={t('Products ready: {n}', { n: products.length })}>
          <ul className="max-h-96 divide-y divide-line overflow-y-auto border-y border-line text-sm">
            {products.map((p) => (
              <li key={p.name} className="flex justify-between gap-4 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="block truncate text-muted">
                    {[p.category, p.variants.map((v) => v.name).join(', ')].filter(Boolean).join(' · ') || t('No category')}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{formatTaka(p.price)}</span>
              </li>
            ))}
          </ul>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 size-5 accent-brand" checked={show} onChange={(e) => setShow(e.target.checked)} />
            <span>
              <span className="block font-semibold">{t('Show them in my shop right away')}</span>
              <span className="mt-0.5 block text-muted">{t('Otherwise they stay hidden, so you can add photos first.')}</span>
            </span>
          </label>
          <Button disabled={busy} className="self-start" onClick={add}>{busy ? t('Adding…') : t('Add these products')}</Button>
        </Card>
      )}
    </>
  );
}
