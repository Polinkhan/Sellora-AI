'use client';

import { type ProductStatus } from '@sellora/shared';
import { LayoutGrid, Plus, Rows3 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, Button, Empty, ErrorNote, PageHeader, SearchInput, Segments, Skeleton, Thumb, buttonClass, rowClass } from '@/components/ui';
import type { Product } from '@/lib/api';
import { useShop, useShopData } from '@/lib/shop';
import { useT, formatTaka, type Translate } from '@/lib/i18n';

const LABELS: Record<ProductStatus, string> = { active: 'Live', draft: 'Hidden', archived: 'Archived' };

/** Drawn at a time, so a list of thousands opens fast. */
const STEP = 100;
const VIEW = 'sellora-products-view';

export default function ProductsPage() {
  const t = useT();
  const { canEdit } = useShop();
  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(STEP);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  useEffect(() => {
    if (localStorage.getItem(VIEW) === 'list') setView('list');
  }, []);
  const { data, error } = useShopData<Product[]>(archived ? '/products?status=archived' : '/products');
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = data?.filter((p) => words.every((w) => `${p.name} ${p.category ?? ''}`.toLowerCase().includes(w))) ?? [];

  return (
    <>
      <PageHeader title={t('Products')}>
        {canEdit && <Link href="/products/categories" className={buttonClass('secondary')}>{t('Categories')}</Link>}
        {canEdit && <Link href="/products/import" className={buttonClass('secondary')}>{t('Import')}</Link>}
        {canEdit && <Link href="/products/new" className={buttonClass()}><Plus aria-hidden />{t('Add product')}</Link>}
      </PageHeader>
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <Skeleton label={t('Loading products…')} />}
      {data?.length === 0 &&
        (archived ? (
          <Empty title={t('Nothing archived')} text={t('Products you archive appear here. You can bring them back at any time.')} />
        ) : (
          <Empty title={t('Add your first product')} text={t('A photo, a name and a price are enough to start taking orders. Already have a product list? Import it from a spreadsheet.')} />
        ))}
      {!!data?.length && (
        <div className="flex items-center gap-3">
          <SearchInput label={t('Search products')} value={search} onChange={(e) => { setSearch(e.target.value); setShown(STEP); }} className="max-w-xl flex-1" />
          <Segments
            label={t('Show as')}
            value={view}
            onChange={(v) => { setView(v); localStorage.setItem(VIEW, v); }}
            options={[['grid', <LayoutGrid key="g" aria-label={t('Pictures')} size={18} />], ['list', <Rows3 key="l" aria-label={t('List')} size={18} />]]}
            className="ml-auto shrink-0 [&>button]:px-3"
          />
        </div>
      )}
      {!!data?.length && !found.length && <p className="py-10 text-center text-[17px] text-muted">{t('No product matches this.')}</p>}
      {!!found.length && view === 'grid' && (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 pt-2 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5">
          {found.slice(0, shown).map((p) => (
            <li key={p.id}>
              <Link href={`/products/${p.id}`} className="group flex flex-col gap-3">
                <span className="relative block">
                  <Thumb src={p.images[0]?.url} className={`aspect-square w-full rounded-[24px] [&_img]:transition-transform [&_img]:duration-700 [&_img]:ease-out group-hover:[&_img]:scale-105 ${p.status === 'active' ? '' : 'opacity-55'}`} />
                  {p.status !== 'active' && <span className="glass absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-medium">{t(LABELS[p.status])}</span>}
                </span>
                <span className="px-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-[17px] font-medium tracking-[-0.015em]">{p.name}</span>
                    <span className="shrink-0 text-[17px] tabular-nums tracking-[-0.015em]">{formatTaka(p.price)}</span>
                  </span>
                  <span className={`block truncate text-[15px] ${left(p) === 0 ? 'text-danger' : 'text-muted'}`}>{stockText(p, t)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!!found.length && view === 'list' && (
        <ul className="card overflow-hidden py-2">
          {found.slice(0, shown).map((p) => (
            <li key={p.id}>
              <Link href={`/products/${p.id}`} className={rowClass}>
                <Thumb src={p.images[0]?.thumbUrl} className="size-14 rounded-xl" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-medium tracking-[-0.01em]">{p.name}</span>
                  <span className="block text-sm text-muted">{p.category && `${p.category}, `}{stockText(p, t)}</span>
                </span>
                {p.status !== 'active' && <Badge>{t(LABELS[p.status])}</Badge>}
                <span className="w-24 text-right text-[17px] tabular-nums">{formatTaka(p.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {found.length > shown && <Button kind="secondary" onClick={() => setShown(shown + STEP)} className="self-center">{t('Show more')}</Button>}
      <button type="button" onClick={() => { setArchived(!archived); setShown(STEP); }} className="self-start text-[15px] text-brand hover:underline">
        {archived ? t('Back to products') : t('Show archived products')}
      </button>
    </>
  );
}

/** Pieces left over all options, or null when they are not counted. */
function left(p: Product): number | null {
  const stocks = p.variants.length ? p.variants.map((v) => v.stock) : [p.stock];
  return stocks.some((s) => s === null) ? null : stocks.reduce<number>((n, s) => n + (s ?? 0), 0);
}

function stockText(p: Product, t: Translate): string {
  const n = left(p);
  const stock = n === null ? t('Stock not counted') : n ? t('In stock: {n}', { n }) : t('Sold out');
  return p.variants.length ? `${stock}. ${t('Options: {n}', { n: p.variants.length })}` : stock;
}
