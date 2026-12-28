'use client';

import Link from 'next/link';
import { Badge, ErrorNote, PageHeader, Skeleton, Thumb, buttonClass } from '@/components/ui';
import type { PageList, PageState } from '@/lib/api';
import { useShop, useShopData } from '@/lib/shop';
import { useT } from '@/lib/i18n';

export default function DesignPage() {
  const t = useT();
  const { shop } = useShop();
  const { data, error } = useShopData<PageList>('/pages');
  return (
    <>
      <PageHeader title={t('Design')} note={t('Choose a template, change the words and photos, and publish when it looks right.')} />
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <Skeleton label={t('Loading pages…')} />}
      {data && (
        <>
          <section className="card grid items-center gap-x-10 overflow-hidden md:grid-cols-[1fr_1.25fr]">
            <div className="flex flex-col items-start p-6 sm:p-10">
              <State page={data.home} />
              <h2 className="mt-4 text-[32px] font-semibold leading-[1.1] tracking-[-0.035em]">{t('Home page')}</h2>
              <p className="mt-3 text-[17px] leading-7 text-muted">{t('The first page buyers see. Its colours and font are used across your shop.')}</p>
              <div className="mt-7 flex flex-wrap gap-2">
                <Link href={`/design/${data.home.key}`} className={buttonClass()}>{t('Change it')}</Link>
                <a href={shop.url} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>{t('View my shop')}</a>
              </div>
            </div>
            <Collage photos={data.products.map((p) => p.thumbUrl).filter((u) => u !== null)} />
          </section>
          <section className="mt-4 flex flex-col gap-5">
            <h2 className="text-2xl font-semibold tracking-[-0.025em]">{t('Product pages')}</h2>
            {data.products.length === 0 ? (
              <p className="text-[17px] text-muted">{t('Products you add get a page here.')}</p>
            ) : (
              <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5">
                {data.products.map((p) => (
                  <li key={p.key}>
                    <Link href={`/design/${p.key}`} className="group flex flex-col gap-3">
                      <Thumb src={p.thumbUrl} className={`aspect-[4/5] w-full rounded-[24px] [&_img]:transition-transform [&_img]:duration-700 [&_img]:ease-out group-hover:[&_img]:scale-105 ${p.status === 'draft' ? 'opacity-55' : ''}`} />
                      <span className="flex flex-col items-start gap-1.5 px-1">
                        <span className="max-w-full truncate text-[17px] font-medium tracking-[-0.015em]">{p.name}</span>
                        <State page={p} />
                      </span>
                    </Link>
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

function State({ page }: { page: PageState }) {
  const t = useT();
  return page.hasDraft ? <Badge tone="warn">{t('Unpublished changes')}</Badge> : <Badge tone={page.publishedAt ? 'brand' : 'neutral'}>{page.publishedAt ? t('Your design') : t('Standard page')}</Badge>;
}

/** The shop's own photos, as they sit on a shelf. */
function Collage({ photos }: { photos: string[] }) {
  if (photos.length < 6) return null;
  return (
    <div aria-hidden className="hidden h-80 grid-cols-3 gap-3 overflow-hidden md:grid">
      {[0, 1, 2].map((c) => (
        <div key={c} className={`flex flex-col gap-3 ${['-mt-16', '-mt-32', '-mt-6'][c]}`}>
          {[0, 1, 2].map((r) => <Thumb key={r} src={photos[(c + r * 3) % photos.length]} className="aspect-square w-full rounded-2xl" />)}
        </div>
      ))}
    </div>
  );
}
