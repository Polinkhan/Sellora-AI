'use client';

import type { PostComment } from '@sellora/shared';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { usePolled } from '@/components/messages';
import { Badge, Button, Empty, ErrorNote, PageHeader, buttonClass, dateTime, inputClass } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';

type Comments = { inPlan: boolean; comments: PostComment[] };

export default function CommentsPage() {
  const t = useT();
  const { canEdit } = useShop();
  const { data, setData, error } = usePolled<Comments>('/comments', 20_000);
  const waiting = data?.comments.filter((c) => c.status !== 'answered') ?? [];
  const answered = data?.comments.filter((c) => c.status === 'answered') ?? [];
  return (
    <>
      <Link href="/inbox" className="self-start text-sm font-semibold text-brand hover:underline">{t('Back to the inbox')}</Link>
      <PageHeader title={t('Comments')} note={t('Questions under your Facebook posts.')} />
      <ErrorNote>{error && !data && t(error)}</ErrorNote>
      {!data && !error && <p className="text-slate">{t('Loading comments…')}</p>}
      {data && !data.inPlan && (
        <Empty title={t('Answer comments from here')} text={t('Price questions are answered for you, and the rest wait here. Part of the Pro plan.')}>
          {canEdit && <Link href="/settings/plan" className={buttonClass()}>{t('See plans')}</Link>}
        </Empty>
      )}
      {data?.inPlan && !waiting.length && <Empty title={t('Nothing waits for you')} text={t('Comments that need a person appear here.')} />}
      {waiting.length > 0 && <ul className="flex flex-col gap-3">{waiting.map((c) => <Waiting key={c.id} c={c} onChange={setData} />)}</ul>}
      {answered.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-bold">{t('Answered')}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
            {answered.map((c) => <li key={c.id} className="px-5 py-4"><Words c={c} /></li>)}
          </ul>
        </section>
      )}
    </>
  );
}

function Words({ c }: { c: PostComment }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-1">
      <p className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="font-semibold">{c.name || t('Someone')}</span><span className="text-xs text-muted">{dateTime(c.createdAt)}</span></p>
      <p className="whitespace-pre-line break-words">{c.text}</p>
      <p className="text-sm text-muted">{c.post} <a href={c.url} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">{t('See on Facebook')}</a></p>
    </div>
  );
}

function Waiting({ c, onChange }: { c: PostComment; onChange: (next: Comments) => void }) {
  const t = useT();
  const { shop } = useShop();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(path: string, body?: object) {
    setBusy(true);
    setError('');
    try {
      onChange(await api<Comments>(`/shops/${shop.id}/comments/${c.id}/${path}`, { method: 'POST', ...(body ? { body: JSON.stringify(body) } : {}) }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) void run('answer', { text });
  };
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5">
      {c.status === 'failed' && <Badge tone="danger">{t('Our answer didn’t go out')}</Badge>}
      <Words c={c} />
      <form onSubmit={send} className="flex flex-wrap items-end gap-2">
        <textarea aria-label={t('Your answer to {name}', { name: c.name })} rows={1} maxLength={1000} placeholder={t('Everyone can read this answer')} value={text} onChange={(e) => setText(e.target.value)} className={`${inputClass} h-auto min-h-11 !w-auto min-w-52 flex-1 py-2.5 [field-sizing:content]`} />
        <Button type="submit" disabled={busy || !text.trim()}>{t('Answer')}</Button>
        <Button kind="secondary" disabled={busy} onClick={() => run('done')}>{t('No answer needed')}</Button>
      </form>
      <ErrorNote>{error && t(error)}</ErrorNote>
    </li>
  );
}
