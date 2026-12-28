'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Badge, Button, Card, ErrorNote, PageHeader, buttonClass } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import type { Channels } from '@/lib/channels';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';

type Choice = { ticket: string; pages: { id: string; name: string; picture: string | null; connected: boolean }[] };

/** Facebook sends the seller back here after they allow access. */
export default function ConnectFacebookPage() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const { shop } = useShop();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const asked = useRef(false);
  const base = `/shops/${shop.id}/channels/facebook`;

  useEffect(() => {
    // The code works once.
    if (asked.current) return;
    asked.current = true;
    const [code, state] = [params.get('code'), params.get('state')];
    if (!code || !state) return setError('Facebook did not give access, so nothing was connected.');
    api<Choice>(`${base}/finish`, { method: 'POST', body: JSON.stringify({ code, state }) })
      .then((c) => {
        setChoice(c);
        setChosen(c.pages.length === 1 ? [c.pages[0]!.id] : c.pages.filter((p) => p.connected).map((p) => p.id));
      })
      .catch((e) => setError(errorMessage(e)));
  }, [base, params]);

  async function connect() {
    setBusy(true);
    setError('');
    try {
      await api<Channels>(`${base}/pages`, { method: 'POST', body: JSON.stringify({ ticket: choice!.ticket, pageIds: chosen }) });
      router.replace('/settings/channels');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title={t('Choose your Pages')} note={shop.name} />
      <ErrorNote>{error && t(error)}</ErrorNote>
      {!choice && !error && <p className="text-slate">{t('Asking Facebook for your Pages…')}</p>}
      {choice?.pages.length === 0 && <Card><p className="text-[15px] leading-6 text-muted">{t("Facebook showed no Pages. You need full control of a Page, and it must be ticked in Facebook's window.")}</p></Card>}
      {!!choice?.pages.length && (
        <Card>
          <ul className="flex flex-col gap-1">
            {choice.pages.map((p) => (
              <li key={p.id}>
                <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl px-3 text-[17px] font-medium transition-colors hover:bg-field">
                  <input type="checkbox" checked={chosen.includes(p.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, p.id] : chosen.filter((x) => x !== p.id))} />
                  {/* eslint-disable-next-line @next/next/no-img-element -- Facebook's picture of the Page */}
                  {p.picture && <img src={p.picture} alt="" className="size-9 rounded-full" />}
                  {p.name}
                  {p.connected && <Badge tone="brand">{t('Connected')}</Badge>}
                </label>
              </li>
            ))}
          </ul>
          <Button disabled={busy || !chosen.length} onClick={connect} className="self-start">{busy ? t('Connecting…') : t('Connect')}</Button>
        </Card>
      )}
      {(error || choice?.pages.length === 0) && <Link href="/settings/channels" className={`${buttonClass('secondary')} self-start`}>{t('Back')}</Link>}
    </>
  );
}
