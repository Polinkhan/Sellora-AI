'use client';

import { type ProductStatus } from '@sellora/shared';
import { ImageIcon, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, Empty, ErrorNote, PageHeader, SearchInput, Skeleton, buttonClass } from '@/components/ui';
import type { Product } from '@/lib/api';
import { useShop, useShopData } from '@/lib/shop';
import { useT, formatTaka, type Translate } from '@/lib/i18n';

const LABELS: Record<ProductStatus, string> = { active: 'Live', draft: 'Hidden', archived: 'Archived' };

/** Drawn at a time, so a list of thousands opens fast. */
const STEP = 100;

export default function ProductsPage() {
  const t = useT();
  const { canEdit } = useShop();
  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(STEP);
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
      {!!data && data.length > 10 && (
        <SearchInput label={t('Search products')} value={search} onChange={(e) => { setSearch(e.target.value); setShown(STEP); }} className="max-w-xl" />
      )}
      {!!data?.length && !found.length && <p className="text-slate">{t('No product matches this.')}</p>}
      {!!found.length && (
        <ul className="divide-y divide-line overflow-hidden card">
          {found.slice(0, shown).map((p) => (
            <li key={p.id}>
              <Link href={`/products/${p.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-brand-tint/40 sm:px-5">
                <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper text-muted ring-1 ring-ink/[0.06]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
                  {p.images[0] ? <img src={p.images[0].thumbUrl} alt="" className="size-full object-cover" /> : <ImageIcon aria-hidden size={20} strokeWidth={1.6} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="block text-sm text-muted">{p.category && `${p.category}, `}{stockText(p, t)}</span>
                </span>
                <span className="hidden sm:block"><Badge tone={p.status === 'active' ? 'brand' : 'neutral'}>{t(LABELS[p.status])}</Badge></span>
                <span className="w-24 text-right font-semibold tabular-nums">{formatTaka(p.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {found.length > shown && <Button kind="secondary" onClick={() => setShown(shown + STEP)} className="self-center">{t('Show more')}</Button>}
      <button type="button" onClick={() => { setArchived(!archived); setShown(STEP); }} className="self-start text-sm font-semibold text-brand hover:underline">
        {archived ? t('Back to products') : t('Show archived products')}
      </button>
    </>
  );
}

function stockText(p: Product, t: Translate): string {
  const stocks = p.variants.length ? p.variants.map((v) => v.stock) : [p.stock];
  const total = stocks.reduce<number>((n, s) => n + (s ?? 0), 0);
  const stock = stocks.some((s) => s === null) ? t('Stock not counted') : total ? t('In stock: {n}', { n: total }) : t('Sold out');
  return p.variants.length ? `${stock}. ${t('Options: {n}', { n: p.variants.length })}` : stock;
}
