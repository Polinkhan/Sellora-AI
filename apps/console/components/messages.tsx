'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { API, api, errorMessage, type OrderDetail } from '@/lib/api';
import { MESSAGE_STATUS, type Message } from '@/lib/channels';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { Button, Card, ErrorNote, dateTime } from './ui';

/** Sent on window when a conversation is read, so the count in the menu follows at once. */
export const INBOX_READ = 'sellora-inbox-read';

/** Loads now and again every few seconds, but only while someone is looking. */
export function usePolled<T>(path: string | null, ms: number) {
  const { shop } = useShop();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const latest = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const mine = ++latest.current;
    try {
      const next = await api<T>(`/shops/${shop.id}${path}`);
      if (mine !== latest.current) return;
      setData(next);
      setError('');
    } catch (e) {
      if (mine === latest.current) setError(errorMessage(e));
    }
  }, [shop.id, path]);
  useEffect(() => {
    void load();
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), ms);
    return () => {
      clearInterval(timer);
      latest.current++;
    };
  }, [load, ms]);
  const set = useCallback((next: T) => {
    // An answer already on its way is older than this.
    latest.current++;
    setData(next);
  }, []);
  return { data, setData: set, error, reload: load };
}

export function Bubble({ m }: { m: Message }) {
  const t = useT();
  const { shop } = useShop();
  const file = `${API}/v1/shops/${shop.id}/inbox/files/${m.id}`;
  return (
    <li className={`flex max-w-[85%] flex-col gap-1 sm:max-w-md ${m.outbound ? 'items-end self-end' : 'items-start self-start'}`}>
      <div className={`whitespace-pre-line break-words px-4 py-2.5 text-[15px] leading-relaxed ${m.outbound ? 'rounded-2xl rounded-br-md bg-brand text-white' : 'rounded-2xl rounded-bl-md bg-white shadow-[0_0_0_1px_rgb(9_46_36/0.08)]'}`}>
        {m.file &&
          (m.type === 'image' || m.type === 'sticker' ? (
            // eslint-disable-next-line @next/next/no-img-element -- fetched through the API from WhatsApp
            <a href={file} target="_blank" rel="noreferrer"><img src={file} alt={t('Photo from the buyer')} className="mb-1 max-h-72 rounded-xl" /></a>
          ) : m.type === 'audio' ? (
            <audio controls src={file} className="max-w-full" />
          ) : (
            <a href={file} target="_blank" rel="noreferrer" className="font-semibold underline">{t('Open file')}</a>
          ))}
        {m.body || (!m.file && t('This kind of message can only be seen in the app it came from.'))}
      </div>
      <p className={`px-1 text-xs ${m.status === 'failed' ? 'text-danger' : 'text-muted'}`}>
        {dateTime(m.createdAt)}{m.outbound && `, ${t(MESSAGE_STATUS[m.status])}`}{m.automatic && `, ${t('Automatic')}`}
      </p>
      {m.error && <p className="px-1 text-xs text-danger">{t(m.error)}</p>}
    </li>
  );
}

/** WhatsApp messages about one order, on its page. */
export function OrderMessages({ order, onAnswered }: { order: OrderDetail; onAnswered: () => void }) {
  const t = useT();
  const { shop } = useShop();
  const path = `/orders/${order.id}/messages`;
  const { data, setData } = usePolled<{ connected: boolean; messages: Message[] }>(path, 10_000);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const answers = data?.messages.filter((m) => !m.outbound).length ?? 0;
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (!data) return;
    // The buyer pressed a button, so the order itself changed.
    if (seen.current !== null && answers > seen.current) onAnswered();
    seen.current = answers;
  }, [data, answers, onAnswered]);

  if (!data || (!data.messages.length && !(data.connected && order.status === 'new'))) return null;
  async function ask() {
    setBusy(true);
    setError('');
    try {
      setData(await api(`/shops/${shop.id}${path}/ask`, { method: 'POST' }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="WhatsApp">
      {data.messages.length > 0 && <ol className="flex flex-col gap-3">{data.messages.map((m) => <Bubble key={m.id} m={m} />)}</ol>}
      {data.connected && order.status === 'new' && <Button kind="secondary" className="self-start" disabled={busy} onClick={ask}>{t('Ask the buyer to confirm')}</Button>}
      <ErrorNote>{error && t(error)}</ErrorNote>
    </Card>
  );
}
