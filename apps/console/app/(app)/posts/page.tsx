'use client';

import Link from 'next/link';
import { Badge, Empty, ErrorNote, PageHeader, buttonClass, dateTime } from '@/components/ui';
import { POST_STATUS, type Post } from '@/lib/posts';
import { useT } from '@/lib/i18n';
import { useShopData } from '@/lib/shop';

export default function PostsPage() {
  const t = useT();
  const { data, error } = useShopData<Post[]>('/posts');
  return (
    <>
      <PageHeader title={t('Posts')}><Link href="/posts/calendar" className={buttonClass('secondary')}>{t('Calendar')}</Link><Link href="/posts/boost" className={buttonClass('secondary')}>{t('How to boost')}</Link><Link href="/posts/new" className={buttonClass()}>{t('New post')}</Link></PageHeader>
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <p className="text-slate">{t('Loading posts…')}</p>}
      {data?.length === 0 && (
        <Empty title={t('Make your first post')} text={t('Pick a product and get pictures, captions and an order link, ready for Facebook.')}>
          <Link href="/posts/new" className={buttonClass()}>{t('New post')}</Link>
        </Empty>
      )}
      {!!data?.length && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {data.map((p) => (
            <li key={p.id}>
              <Link href={`/posts/${p.id}`} className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white hover:border-ink">
                <span className="block aspect-[4/5] bg-paper">
                  {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
                  {p.images[0] && <img src={p.images[0].thumbUrl} alt="" className="size-full object-cover" />}
                </span>
                <span className="flex flex-1 flex-col gap-2 p-3">
                  <span className="line-clamp-2 text-sm font-semibold">{p.product?.name ?? p.caption}</span>
                  <span className="mt-auto flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <Badge tone={POST_STATUS[p.status].tone}>{t(POST_STATUS[p.status].label)}</Badge>
                    {p.orders > 0 ? t('Orders: {n}', { n: p.orders }) : dateTime(p.scheduledAt ?? p.publishedAt ?? p.createdAt)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
