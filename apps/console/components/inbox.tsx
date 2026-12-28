'use client';

import { ArrowLeft, MessagesSquare, ArrowUp } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { Inbox, Thread } from '@/lib/channels';
import { useT, formatTaka } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { Bubble, INBOX_READ, usePolled } from './messages';
import { Badge, Button, Empty, ErrorNote, Initial, OrderBadge, PageHeader, Skeleton, buttonClass, dateTime, inputClass, Switch } from './ui';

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
      {!data && !error && <Skeleton label={t('Loading messages…')} />}
      {data && !data.inPlan && (
        <Empty icon={MessagesSquare} title={t('Answer buyers here')} text={t('You and your staff share one inbox, with each buyer’s orders beside the chat. Part of the Growth plan and larger ones.')}>
          {canEdit && <Link href="/settings/plan" className={buttonClass()}>{t('See plans')}</Link>}
        </Empty>
      )}
      {!!data?.comments && (
        <Link href="/inbox/comments" className={`card card-link flex items-center justify-between gap-4 px-5 py-4 font-medium ${open ? '!hidden' : ''}`}>
          <span>{t('Comments waiting for an answer: {n}', { n: data.comments })}</span>
          <span className="text-sm text-brand">{t('Read them')}</span>
        </Link>
      )}
      {data?.inPlan && none && (
        <Empty icon={MessagesSquare} title={t('No messages yet')} text={data.connected ? t('Messages buyers send to your WhatsApp number or your Page appear here.') : t('Connect your WhatsApp number, and messages from buyers appear here.')}>
          {!data.connected && canEdit && <Link href="/settings/channels" className={buttonClass()}>{t('Connect WhatsApp')}</Link>}
        </Empty>
      )}
      {!!data?.conversations.length && (
        <div className="md:card md:grid md:h-[calc(100vh-13rem)] md:min-h-[500px] md:grid-cols-[340px_1fr] md:overflow-hidden">
          <ul className={`overflow-hidden p-2 max-md:card md:min-h-0 md:overflow-y-auto md:border-r md:border-line ${open ? 'hidden md:block' : ''}`}>
            {data.conversations.map((c) => (
              <li key={c.id}>
                <Link href={`/inbox/${c.id}`} aria-current={c.id === open ? 'page' : undefined} className={`flex items-center gap-3.5 rounded-2xl px-3 py-3 transition-colors ${c.id === open ? 'bg-field-strong' : 'hover:bg-field'}`}>
                  <Initial name={c.name || c.contact} className="size-12 rounded-full bg-field-strong text-[17px] text-slate" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className={`truncate text-[17px] tracking-[-0.01em] ${c.unread ? 'font-semibold' : 'font-medium'}`}>{c.name || c.contact}</span>
                    {c.needsPerson && <Badge tone="warn">{t('Needs you')}</Badge>}
                    {c.unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-semibold text-on-brand">{c.unread}<span className="sr-only"> {t('unread')}</span></span>}
                  </span>
                  <span className="flex items-center justify-between gap-3 text-[15px] text-muted">
                    <span className="truncate">{c.last?.body || (c.last?.file ? t('Photo or file') : '')}</span>
                    <span className="shrink-0 text-xs">{dateTime(c.lastMessageAt)}</span>
                  </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {open ? <Conversation key={open} id={open} onRead={reload} /> : <div className="hidden place-content-center justify-items-center gap-4 text-[17px] text-muted md:grid"><MessagesSquare aria-hidden size={48} strokeWidth={1.1} /><p>{t('Choose a conversation')}</p></div>}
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

  if (!data) return loadError ? <ErrorNote>{t(loadError)}</ErrorNote> : <Skeleton label={t('Loading messages…')} />;
  return (
    <section aria-label={data.name || data.contact} className="flex h-[calc(100dvh-13rem)] min-h-80 flex-col overflow-hidden max-md:card md:h-auto md:min-h-0">
      <header className="flex flex-col gap-3 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-3">
          <Link href="/inbox" aria-label={t('Back')} className="-ml-2 grid size-10 place-items-center rounded-lg text-slate md:hidden"><ArrowLeft aria-hidden size={20} /></Link>
          <Initial name={data.name || data.contact} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[17px] font-semibold tracking-[-0.015em]">{data.name || data.contact}</h2>
            {data.kind === 'messenger' ? <p className="text-sm text-muted">{t('Messenger')}</p> : /^\d+$/.test(data.contact) && <a href={`tel:${data.contact}`} className="text-sm text-brand hover:underline">{data.contact}</a>}
          </div>
        </div>
        {data.bot && (
          <label className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
            <Switch disabled={busy} checked={data.bot === 'on'} onChange={(e) => void switchBot(e.target.checked)} />
            <span className="text-[15px]">{t('Answer automatically')}</span>
            {data.needsPerson && <span className="text-warn">{t('This buyer waits for you.')}</span>}
          </label>
        )}
        {data.orders.length > 0 && (
          <ul className="flex gap-2 overflow-x-auto">
            {data.orders.map((o) => (
              <li key={o.id}><Link href={`/orders/${o.id}`} className="flex items-center gap-2 whitespace-nowrap rounded-full bg-field px-4 py-2 text-sm font-medium transition-colors hover:bg-field-strong">#{o.number} {formatTaka(o.total)} <OrderBadge status={o.status} /></Link></li>
            ))}
          </ul>
        )}
      </header>
      <ol ref={list} tabIndex={0} aria-label={t('Messages')} className="flex flex-1 flex-col gap-3 overflow-y-auto p-5">{data.messages.map((m) => <Bubble key={m.id} m={m} />)}</ol>
      <div className="flex flex-col gap-2 p-3">
        <ErrorNote>{error && t(error)}</ErrorNote>
        {data.canReply ? (
          <form onSubmit={send} className="flex items-end gap-2">
            <textarea aria-label={t('Your reply')} rows={1} maxLength={2000} placeholder={t('Your reply')} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && send(e)} className={`${inputClass} h-auto max-h-40 min-h-11 !rounded-[22px] px-5 py-2.5 [field-sizing:content]`} />
            <Button type="submit" disabled={busy || !text.trim()} className="!size-11 shrink-0 !px-0" aria-label={t('Send')}><ArrowUp aria-hidden strokeWidth={2.4} className="!m-0 !size-5" /></Button>
          </form>
        ) : (
          <p className="px-1 py-2 text-sm text-slate">{data.kind === 'messenger' ? t('You can write once this person writes to you, for 24 hours.') : t('You can write for 24 hours after a buyer’s last message. After that, WhatsApp only allows approved messages, so call them instead.')}</p>
        )}
      </div>
    </section>
  );
}
