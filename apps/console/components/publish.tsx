'use client';

import { MAX_SCHEDULE_DAYS } from '@sellora/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { Channels } from '@/lib/channels';
import { useT, formatNumber } from '@/lib/i18n';
import type { Post } from '@/lib/posts';
import { useShop, useShopData } from '@/lib/shop';
import { dhaka, next } from '@/lib/time';
import { Button, Card, ErrorNote, Field, buttonClass, dateTime, inputClass } from './ui';

/** Puts a post on a connected Facebook Page, now or later. */
export function PublishCard({ post, saveCaption, onChange }: { post: Post; /** Stores what the seller typed a moment ago. */ saveCaption: () => Promise<Post | null>; onChange: (p: Post) => void }) {
  const t = useT();
  const { shop } = useShop();
  const { data } = useShopData<Channels>('/channels');
  const pages = data?.pages.filter((p) => !p.problem) ?? [];
  const [channelId, setChannelId] = useState('');
  const planned = post.plannedAt && Date.parse(post.plannedAt) > Date.now() + 5 * 60_000 ? post.plannedAt : null;
  const [at, setAt] = useState(planned ? dhaka(Date.parse(planned)) : '');
  const [later, setLater] = useState(!!planned);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const page = channelId || post.channel?.id || pages[0]?.id || '';
  const base = `/shops/${shop.id}/posts/${post.id}`;

  // Publishing takes a few seconds, so ask until it is settled.
  const waiting = post.status === 'publishing' || (post.status === 'scheduled' && !!post.scheduledAt && Date.parse(post.scheduledAt) < Date.now() + 60_000);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void api<Post>(base).then(onChange).catch(() => undefined), 2000);
    return () => clearInterval(timer);
  }, [waiting, base, onChange]);

  async function run(method: string, body?: object) {
    setBusy(true);
    setError('');
    try {
      if (method === 'POST') {
        const { warnings } = (await saveCaption()) ?? post;
        if (!later && warnings.length && !window.confirm(t('There are warnings about this caption. Publish anyway?'))) return;
      }
      onChange(await api<Post>(`${base}/publish`, { method, body: body && JSON.stringify(body) }));
      setLater(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (post.status === 'published') {
    return (
      <Card title={t('On Facebook')}>
        <p className="text-[15px] leading-6 text-muted">{post.channel?.name}{post.publishedAt && `, ${dateTime(post.publishedAt)}`}</p>
        <dl className="flex gap-10">
          <div><dt className="text-sm text-muted">{t('Orders from this post')}</dt><dd className="mt-1 text-[2rem] font-semibold tabular-nums tracking-[-0.04em]">{formatNumber(post.orders)}</dd></div>
        </dl>
        <p className="text-sm text-muted">{t('Counted when a buyer orders within 7 days of opening the link in this post.')}</p>
        <div className="flex flex-wrap gap-2">
          {post.permalink && <a href={post.permalink} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>{t('See it on Facebook')}</a>}
          <Link href={`/posts/boost?post=${post.id}`} className={buttonClass('secondary')}>{t('How to boost it')}</Link>
        </div>
      </Card>
    );
  }
  if (!data) return null;
  if (waiting) return <Card title={t('Publish on Facebook')}><p role="status" className="text-[15px] leading-6 text-muted">{t('Publishing…')}</p></Card>;
  return (
    <Card title={t('Publish on Facebook')}>
      <ErrorNote>{(error || post.problem) && t(error || post.problem!)}</ErrorNote>
      {post.status === 'scheduled' ? (
        <>
          <p className="text-sm">{t('Goes to {page} on {time}.', { page: post.channel?.name ?? '', time: dateTime(post.scheduledAt!) })}</p>
          <Button kind="secondary" className="self-start" disabled={busy} onClick={() => run('DELETE')}>{t('Cancel this time')}</Button>
        </>
      ) : !data.plan.facebook ? (
        <p className="text-[15px] leading-6 text-muted">{t('Part of the {plan} plan and larger ones.', { plan: 'Starter' })} <Link href="/settings/plan" className="text-brand hover:underline">{t('See plans')}</Link></p>
      ) : !pages.length ? (
        <>
          <p className="text-[15px] leading-6 text-muted">{data.ready ? t('Connect your Facebook Page once, then publish from here.') : t('Publishing from here opens soon. Until then, share it yourself below.')}</p>
          {data.ready && <Link href="/settings/channels" className={`${buttonClass('secondary')} self-start`}>{t('Connect a Page')}</Link>}
        </>
      ) : (
        <>
          {pages.length > 1 && (
            <Field label={t('Page')}>
              <select className={`${inputClass} sm:max-w-sm`} value={page} onChange={(e) => setChannelId(e.target.value)}>{pages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            </Field>
          )}
          {later && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                {[['13:00', 'Next 1 PM'], ['20:00', 'Next 8 PM'], ['22:00', 'Next 10 PM']].map(([hour, label]) => <Button key={hour} kind="secondary" onClick={() => setAt(next(hour!))}>{t(label!)}</Button>)}
              </div>
              <Field label={t('Date and time in Bangladesh')}>
                <input type="datetime-local" className={`${inputClass} sm:max-w-sm`} min={dhaka(Date.now())} max={dhaka(Date.now() + MAX_SCHEDULE_DAYS * 24 * 60 * 60_000)} value={at} onChange={(e) => setAt(e.target.value)} />
              </Field>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {later ? (
              <>
                <Button disabled={busy || !at} onClick={() => run('POST', { channelId: page, at: `${at}:00+06:00` })}>{t('Schedule')}</Button>
                <Button kind="secondary" onClick={() => setLater(false)}>{t('Back')}</Button>
              </>
            ) : (
              <>
                <Button disabled={busy} onClick={() => run('POST', { channelId: page })}>{busy ? t('Publishing…') : t('Publish now')}</Button>
                <Button kind="secondary" disabled={busy} onClick={() => setLater(true)}>{t('Choose a time')}</Button>
              </>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
