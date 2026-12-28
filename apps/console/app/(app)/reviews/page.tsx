'use client';

import type { ReviewStatus } from '@sellora/shared';
import { Star } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from '@/components/toast';
import { Button, Empty, ErrorNote, PageHeader, Segments, Skeleton, Stars, Thumb, dateTime, inputClass } from '@/components/ui';
import { api, errorMessage, type Review, type ReviewPage } from '@/lib/api';
import { formatNumber, useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

const TABS = { waiting: 'New', shown: 'In your shop', hidden: 'Hidden' } as const;
const NONE: Record<ReviewStatus, [title: string, text: string]> = {
  waiting: ['No new reviews', 'Buyers can write one after their parcel arrives, from the page where they follow their order.'],
  shown: ['No reviews in your shop yet', 'Choose “Show in shop” on a new review and it appears on the product.'],
  hidden: ['Nothing is hidden', 'Reviews you hide are kept here.'],
};

export default function ReviewsPage() {
  const t = useT();
  const [status, setStatus] = useState<ReviewStatus>('waiting');
  const [page, setPage] = useState(1);
  const { data, setData, error } = useShopData<ReviewPage>(`/reviews?status=${status}&page=${page}`);
  const count = (s: ReviewStatus) => data?.counts[s] ?? 0;
  const total = count('waiting') + count('shown') + count('hidden');
  /** The one that was just moved leaves this list. */
  const moved = (r: Review, to: ReviewStatus) =>
    data && setData({ ...data, reviews: data.reviews.filter((x) => x.id !== r.id), counts: { ...data.counts, [r.status]: count(r.status) - 1, [to]: count(to) + 1 } });

  return (
    <>
      <PageHeader title={t('Reviews')} note={data?.average ? <span className="flex flex-wrap items-center gap-2.5"><Stars value={data.average} size={18} />{t('{stars} on average, from {n} buyers', { stars: data.average.toFixed(1), n: total })}</span> : t('From buyers who received their parcel.')}>
        <Segments label={t('Reviews')} value={status} onChange={(s) => { setStatus(s); setPage(1); }} options={(Object.keys(TABS) as ReviewStatus[]).map((s) => [s, <span key={s} className="flex gap-1.5">{t(TABS[s])}{count(s) > 0 && <span className="tabular-nums opacity-55">{formatNumber(count(s))}</span>}</span>] as const)} />
      </PageHeader>
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <Skeleton label={t('Loading…')} />}
      {data?.reviews.length === 0 && <Empty icon={Star} title={t(NONE[status][0])} text={t(NONE[status][1])} />}
      {!!data?.reviews.length && <ul className="flex flex-col gap-5">{data.reviews.map((r) => <One key={r.id} review={r} onMoved={(to) => moved(r, to)} />)}</ul>}
      {data && data.pages > 1 && (
        <div className="flex items-center justify-between">
          <Button kind="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('Previous')}</Button>
          <span className="text-sm text-muted">{t('Page {n} of {total}', { n: data.page, total: data.pages })}</span>
          <Button kind="secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>{t('Next')}</Button>
        </div>
      )}
    </>
  );
}

function One({ review: r, onMoved }: { review: Review; onMoved: (to: ReviewStatus) => void }) {
  const t = useT();
  const { shop } = useShop();
  const [reply, setReply] = useState(r.reply);
  const [writing, setWriting] = useState(false);
  const [typed, setTyped] = useState(r.reply);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(change: { status?: 'shown' | 'hidden'; reply?: string }, done: () => void) {
    setBusy(true);
    setError('');
    try {
      await api(`/shops/${shop.id}/reviews/${r.id}`, { method: 'PATCH', body: JSON.stringify(change) });
      done();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const move = (to: 'shown' | 'hidden') => void save({ status: to }, () => {
    toast(t(to === 'shown' ? 'Buyers can see it now.' : 'Hidden from your shop.'));
    onMoved(to);
  });

  return (
    <li className="card p-5 sm:p-7">
      <div className="flex gap-5">
        <Thumb src={r.photo} className="size-16 rounded-2xl max-sm:hidden" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <span className="flex items-center gap-3"><Stars value={r.rating} size={19} /><span className="sr-only">{t('{n} out of 5 stars', { n: r.rating })}</span></span>
            <span className="text-sm text-muted">{dateTime(r.createdAt)}</span>
          </div>
          {r.text ? <p className="mt-3 max-w-3xl whitespace-pre-line text-[19px] leading-[1.45] tracking-[-0.014em]">{r.text}</p> : <p className="mt-3 text-[17px] text-muted">{t('No words, only stars.')}</p>}
          <p className="mt-2.5 text-[15px] text-muted">{r.name}, <Link href={`/orders/${r.orderId}`} className="text-brand hover:underline">{t('Order #{n}', { n: String(r.orderNumber) })}</Link>. <Link href={`/products/${r.productId}`} className="hover:text-ink">{r.product}</Link></p>
          {reply && !writing && <div className="mt-4 rounded-2xl bg-field px-5 py-4 text-[15px] leading-6"><p className="font-medium">{t('Your answer')}</p><p className="whitespace-pre-line text-slate">{reply}</p></div>}
          {writing && (
            <div className="mt-4 flex animate-in flex-col gap-3">
              <textarea autoFocus aria-label={t('Your answer')} rows={3} maxLength={500} placeholder={t('Everyone who reads the review sees this too.')} className={`${inputClass} h-auto py-3`} value={typed} onChange={(e) => setTyped(e.target.value)} />
              <div className="flex gap-2">
                <Button disabled={busy} onClick={() => void save({ reply: typed.trim() }, () => { setReply(typed.trim()); setWriting(false); toast(t('Saved.')); })}>{busy ? t('Saving…') : t('Save answer')}</Button>
                <Button kind="secondary" disabled={busy} onClick={() => { setTyped(reply); setWriting(false); }}>{t('Close')}</Button>
              </div>
            </div>
          )}
          <ErrorNote>{error}</ErrorNote>
          {!writing && (
            <div className="mt-5 flex flex-wrap gap-2">
              {r.status !== 'shown' && <Button disabled={busy} onClick={() => move('shown')}>{t('Show in shop')}</Button>}
              <Button kind="secondary" disabled={busy} onClick={() => setWriting(true)}>{reply ? t('Change answer') : t('Answer')}</Button>
              {r.status !== 'hidden' && <Button kind="secondary" disabled={busy} onClick={() => move('hidden')}>{t('Hide')}</Button>}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
