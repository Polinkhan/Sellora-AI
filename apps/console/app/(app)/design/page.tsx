'use client';

import Link from 'next/link';
import { Badge, ErrorNote, PageHeader } from '@/components/ui';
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
      {!data && !error && <p className="text-slate">{t('Loading pages…')}</p>}
      {data && (
        <>
          <PageRow page={data.home} title={t('Home page')} text={t('The first page buyers see. Its colours and font are used across your shop.')} />
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-bold">{t('Product pages')}</h2>
            {data.products.length === 0 ? (
              <p className="text-sm text-slate">{t('Products you add get a page here.')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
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
    <Link href={`/design/${page.key}`} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 hover:border-ink">
      {thumbUrl !== undefined && (
        <span className="size-12 shrink-0 overflow-hidden rounded-xl bg-paper">
          {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
          {thumbUrl && <img src={thumbUrl} alt="" className="size-full object-cover" />}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        {text && <span className="block text-sm text-muted">{text}</span>}
      </span>
      <span className="flex flex-wrap justify-end gap-1.5">
        {page.hasDraft && <Badge tone="strong">{t('Unpublished changes')}</Badge>}
        <Badge tone={page.publishedAt ? 'brand' : 'neutral'}>{page.publishedAt ? t('Your design') : t('Standard page')}</Badge>
      </span>
    </Link>
  );
}
