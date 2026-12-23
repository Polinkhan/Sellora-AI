'use client';

import { formatTaka } from '@sellora/shared';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { Inbox, Thread } from '@/lib/channels';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { Bubble, INBOX_READ, usePolled } from './messages';
import { Badge, Button, Empty, ErrorNote, OrderBadge, PageHeader, buttonClass, dateTime, inputClass } from './ui';

/** The list, with the open conversation beside it. On phones one at a time. */
export function InboxView({ open }: { open?: string }) {
  const t = useT();
  const { canEdit } = useShop();
  const { data, error, reload } = usePolled<Inbox>('/inbox', 15_000);
  const none = data && !data.conversations.length;
  return (
    <>
      <div className={open ? 'hidden md:block' : ''}><PageHeader title={t('Inbox')} /></div>
      <ErrorNote>{error && !data && t(error)}</ErrorNote>
      {!data && !error && <p className="text-slate">{t('Loading messages…')}</p>}
      {data && !data.inPlan && (
        <Empty title={t('Answer buyers here')} text={t('You and your staff share one inbox, with each buyer’s orders beside the chat. Part of the Growth plan and larger ones.')}>
          {canEdit && <Link href="/settings/plan" className={buttonClass()}>{t('See plans')}</Link>}
        </Empty>
      )}
      {!!data?.comments && (
        <Link href="/inbox/comments" className={`flex items-center justify-between gap-4 rounded-2xl border border-line bg-white px-5 py-4 font-semibold hover:border-ink ${open ? '!hidden' : ''}`}>
          <span>{t('Comments waiting for an answer: {n}', { n: data.comments })}</span>
          <span className="text-sm text-brand">{t('Read them')}</span>
        </Link>
      )}
      {data?.inPlan && none && (
        <Empty title={t('No messages yet')} text={data.connected ? t('Messages buyers send to your WhatsApp number or your Page appear here.') : t('Connect your WhatsApp number, and messages from buyers appear here.')}>
          {!data.connected && canEdit && <Link href="/settings/channels" className={buttonClass()}>{t('Connect WhatsApp')}</Link>}
        </Empty>
      )}
      {!!data?.conversations.length && (
        <div className="md:grid md:grid-cols-[300px_1fr] md:gap-4">
          <ul className={`divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white md:max-h-[calc(100vh-9rem)] md:self-start md:overflow-y-auto ${open ? 'hidden md:block' : ''}`}>
            {data.conversations.map((c) => (
              <li key={c.id}>
                <Link href={`/inbox/${c.id}`} aria-current={c.id === open ? 'page' : undefined} className={`flex flex-col gap-1 px-4 py-3 hover:bg-paper ${c.id === open ? 'bg-paper' : ''}`}>
                  <span className="flex items-center justify-between gap-2">
                    <span className={`truncate ${c.unread ? 'font-bold' : 'font-semibold'}`}>{c.name || c.contact}</span>
                    {c.needsPerson && <Badge tone="danger">{t('Needs you')}</Badge>}
                    {c.unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">{c.unread}<span className="sr-only"> {t('unread')}</span></span>}
                  </span>
                  <span className="flex items-center justify-between gap-3 text-sm text-muted">
                    <span className="truncate">{c.last?.body || (c.last?.file ? t('Photo or file') : '')}</span>
                    <span className="shrink-0 text-xs">{dateTime(c.lastMessageAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {open ? <Conversation key={open} id={open} onRead={reload} /> : <p className="hidden place-content-center rounded-2xl border border-line bg-white text-sm text-muted md:grid md:min-h-96">{t('Choose a conversation')}</p>}
        </div>
      )}
    </>
  );
}

function Conversation({ id, onRead }: { id: string; onRead: () => void }) {
  const t = useT();
  const { shop } = useShop();
  const { data, setData, error: loadError } = usePolled<Thread>(`/inbox/${id}`, 5000);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const count = data?.messages.length ?? 0;
  const unread = data?.unread ?? 0;

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [count]);
  useEffect(() => {
    if (unread) void api(`/shops/${shop.id}/inbox/${id}/read`, { method: 'POST' }).then(() => {
      onRead();
      window.dispatchEvent(new Event(INBOX_READ));
    }).catch(() => undefined);
  }, [unread, count, shop.id, id, onRead]);

  async function switchBot(on: boolean) {
    setBusy(true);
    setError('');
    try {
      setData(await api<Thread>(`/shops/${shop.id}/inbox/${id}/bot`, { method: 'POST', body: JSON.stringify({ on }) }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      setData(await api<Thread>(`/shops/${shop.id}/inbox/${id}/messages`, { method: 'POST', body: JSON.stringify({ text }) }));
      setText('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!data) return loadError ? <ErrorNote>{t(loadError)}</ErrorNote> : <p className="p-4 text-slate">{t('Loading messages…')}</p>;
  return (
    <section aria-label={data.name || data.contact} className="flex h-[calc(100dvh-8.5rem)] flex-col overflow-hidden rounded-2xl border border-line bg-paper md:h-[calc(100vh-9rem)]">
      <header className="flex flex-col gap-2 border-b border-line bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/inbox" className="text-sm font-semibold text-brand hover:underline md:hidden">{t('Back')}</Link>
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-bold">{data.name || data.contact}</h2>
            {data.kind === 'messenger' ? <p className="text-sm text-muted">Messenger</p> : /^\d+$/.test(data.contact) && <a href={`tel:${data.contact}`} className="text-sm text-brand hover:underline">{data.contact}</a>}
          </div>
        </div>
        {data.bot && (
          <label className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
            <input type="checkbox" className="size-5 accent-brand" disabled={busy} checked={data.bot === 'on'} onChange={(e) => void switchBot(e.target.checked)} />
            <span className="font-semibold">{t('Answer automatically')}</span>
            {data.needsPerson && <span className="text-danger">{t('This buyer waits for you.')}</span>}
          </label>
        )}
        {data.orders.length > 0 && (
          <ul className="flex gap-2 overflow-x-auto">
            {data.orders.map((o) => (
              <li key={o.id}><Link href={`/orders/${o.id}`} className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-line px-3 py-1.5 text-sm font-semibold hover:border-ink">#{o.number} {formatTaka(o.total)} <OrderBadge status={o.status} /></Link></li>
            ))}
          </ul>
        )}
      </header>
      <ol ref={list} tabIndex={0} aria-label={t('Messages')} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">{data.messages.map((m) => <Bubble key={m.id} m={m} />)}</ol>
      <div className="flex flex-col gap-2 border-t border-line bg-white p-3">
        <ErrorNote>{error && t(error)}</ErrorNote>
        {data.canReply ? (
          <form onSubmit={send} className="flex items-end gap-2">
            <textarea aria-label={t('Your reply')} rows={1} maxLength={2000} placeholder={t('Your reply')} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && send(e)} className={`${inputClass} h-auto max-h-40 min-h-11 py-2.5 [field-sizing:content]`} />
            <Button type="submit" disabled={busy || !text.trim()}>{t('Send')}</Button>
          </form>
        ) : (
          <p className="px-1 py-2 text-sm text-slate">{data.kind === 'messenger' ? t('You can write once this person writes to you, for 24 hours.') : t('You can write for 24 hours after a buyer’s last message. After that, WhatsApp only allows approved messages, so call them instead.')}</p>
        )}
      </div>
    </section>
  );
}
