'use client';

import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { MAX_CATEGORIES } from '@sellora/shared';
import Link from 'next/link';
import { useState, type FormEvent, type ReactNode } from 'react';
import { BackArrow, Button, Card, ErrorNote, PageHeader, backClass, inputClass } from '@/components/ui';
import { api, errorMessage, type Category } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

type Row = { key: string; id?: string; name: string; products: number };
const toRows = (list: Category[]): Row[] => list.map((c) => ({ key: c.id, id: c.id, name: c.name, products: c.products }));

export default function CategoriesPage() {
  const t = useT();
  const { data, error } = useShopData<Category[]>('/categories');
  return (
    <>
      <Link href="/products" className={backClass}><BackArrow />{t('Back to products')}</Link>
      <PageHeader title={t('Categories')} note={t('Buyers use these to browse your shop. A category shows once it has a live product.')} />
      <ErrorNote>{error}</ErrorNote>
      {data && <CategoryList initial={data} />}
    </>
  );
}

function CategoryList({ initial }: { initial: Category[] }) {
  const t = useT();
  const { shop, canEdit } = useShop();
  const [rows, setRows] = useState(() => toRows(initial));
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const change = (next: Row[]) => {
    setRows(next);
    setSaved(false);
  };
  const move = (from: number, to: number) => {
    const next = [...rows];
    next.splice(to, 0, ...next.splice(from, 1));
    change(next);
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const categories = rows.filter((r) => r.id || r.name.trim()).map(({ id, name }) => ({ id, name }));
      setRows(toRows(await api<Category[]>(`/shops/${shop.id}/categories`, { method: 'PUT', body: JSON.stringify({ categories }) })));
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <Card>
        {!rows.length && <p className="text-[15px] leading-6 text-muted">{t('No categories yet. Add one, like Sarees or Gadgets.')}</p>}
        <ul className="flex flex-col gap-2">
          {rows.map((r, i) => (
            <li key={r.key} className="flex flex-wrap items-center gap-x-2 max-sm:border-b max-sm:border-line max-sm:pb-1 sm:flex-nowrap">
              <input
                aria-label={t('Category name')}
                className={inputClass}
                maxLength={40}
                value={r.name}
                disabled={!canEdit}
                onChange={(e) => change(rows.map((x) => (x.key === r.key ? { ...x, name: e.target.value } : x)))}
              />
              <span className="mr-auto w-24 shrink-0 text-sm sm:mr-0 sm:text-right text-muted tabular-nums">{t('Products: {n}', { n: r.products })}</span>
              <IconButton label={t('Move {name} up', { name: r.name })} disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp aria-hidden size={17} /></IconButton>
              <IconButton label={t('Move {name} down', { name: r.name })} disabled={i === rows.length - 1} onClick={() => move(i, i + 1)}><ArrowDown aria-hidden size={17} /></IconButton>
              <IconButton label={t('Remove {name}', { name: r.name })} onClick={() => change(rows.filter((x) => x.key !== r.key))}><X aria-hidden size={17} /></IconButton>
            </li>
          ))}
        </ul>
        {canEdit && rows.length < MAX_CATEGORIES && (
          <Button kind="secondary" className="self-start" onClick={() => change([...rows, { key: crypto.randomUUID(), name: '', products: 0 }])}>{t('Add category')}</Button>
        )}
        <p className="text-sm text-muted">{t('Removing a category keeps its products.')}</p>
      </Card>
      <ErrorNote>{error}</ErrorNote>
      {canEdit && (
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={busy}>{busy ? t('Saving…') : t('Save categories')}</Button>
          <p role="status" className="text-sm font-medium text-brand">{saved && t('Saved.')}</p>
        </div>
      )}
    </form>
  );
}

function IconButton({ label, ...props }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-label={label} {...props} className="flex size-11 shrink-0 items-center justify-center rounded-full text-slate transition-colors hover:bg-field hover:text-ink disabled:opacity-30" />;
}
