'use client';

import { ChevronRight, ImageIcon, Store } from 'lucide-react';
import Link from 'next/link';
import { Badge, ErrorNote, PageHeader, Skeleton } from '@/components/ui';
import type { PageList, PageState } from '@/lib/api';
import { useShopData } from '@/lib/shop';
import { useT } from '@/lib/i18n';

export default function DesignPage() {
  const t = useT();
  const { data, error } = useShopData<PageList>('/pages');
  return (
    <>
      <PageHeader title={t('Design')} note={t('Choose a template, change the words and photos, and publish when it looks right.')} />
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <Skeleton label={t('Loading pages…')} />}
      {data && (
        <>
          <PageRow page={data.home} title={t('Home page')} text={t('The first page buyers see. Its colours and font are used across your shop.')} />
          <section className="flex flex-col gap-3">
            <h2 className="text-[17px] font-semibold tracking-tight">{t('Product pages')}</h2>
            {data.products.length === 0 ? (
              <p className="text-sm text-slate">{t('Products you add get a page here.')}</p>
            ) : (
              <ul className="card divide-y divide-line overflow-hidden">
                {data.products.map((p) => (
                  <li key={p.key}>
                    <PageRow page={p} title={p.name} thumbUrl={p.thumbUrl} text={p.status === 'draft' ? t('This product is hidden from buyers') : undefined} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}

function PageRow({ page, title, text, thumbUrl }: { page: PageState; title: string; text?: string; thumbUrl?: string | null }) {
  const t = useT();
  return (
    <Link href={`/design/${page.key}`} className={`group flex flex-wrap items-center gap-x-4 gap-y-2 sm:flex-nowrap ${thumbUrl === undefined ? 'card card-link p-5 sm:p-6' : 'px-5 py-3 transition-colors hover:bg-brand-tint/40'}`}>
      <span className={`grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl ${thumbUrl === undefined ? 'bg-brand-tint text-brand' : 'bg-paper text-muted'}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
        {thumbUrl ? <img src={thumbUrl} alt="" className="size-full object-cover" /> : thumbUrl === undefined ? <Store aria-hidden size={22} strokeWidth={1.7} /> : <ImageIcon aria-hidden size={18} strokeWidth={1.6} />}
      </span>
      <span className="min-w-0 flex-1 basis-32">
        <span className="block truncate font-semibold">{title}</span>
        {text && <span className="block text-sm text-muted">{text}</span>}
      </span>
      <span className="flex flex-wrap gap-1.5 max-sm:order-last max-sm:w-full max-sm:pl-16 sm:justify-end">
        {page.hasDraft && <Badge tone="warn">{t('Unpublished changes')}</Badge>}
        <Badge tone={page.publishedAt ? 'brand' : 'neutral'}>{page.publishedAt ? t('Your design') : t('Standard page')}</Badge>
      </span>
      <ChevronRight aria-hidden size={18} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
