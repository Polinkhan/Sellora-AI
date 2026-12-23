'use client';

import { useEffect, useState } from 'react';
import { api, errorMessage, type Invite } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { Button, ErrorNote } from './ui';

const ROLES: Record<string, string> = { manager: 'manager', order_handler: 'order handler' };

/** Invitations to work in other people's shops, sent to this phone number. */
export function Invites({ onJoined }: { onJoined: () => void }) {
  const t = useT();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Invite[]>('/invites').then(setInvites).catch(() => undefined);
  }, []);

  async function answer(invite: Invite, accept: boolean) {
    setBusy(true);
    setError('');
    try {
      await api(`/invites/${invite.id}/${accept ? 'accept' : 'decline'}`, { method: 'POST' });
      setInvites((list) => list.filter((i) => i.id !== invite.id));
      if (accept) onJoined();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (!invites.length && !error) return null;
  return (
    <div className="flex flex-col gap-3">
      <ErrorNote>{error}</ErrorNote>
      {invites.map((i) => (
        <section key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand bg-white p-5">
          <p><span className="font-bold">{i.shopName}</span> {t('invited you to join as {role}.', { role: t(ROLES[i.role] ?? i.role) })}</p>
          <span className="flex gap-2">
            <Button disabled={busy} onClick={() => answer(i, true)}>{t('Join')}</Button>
            <Button kind="secondary" disabled={busy} onClick={() => answer(i, false)}>{t('Decline')}</Button>
          </span>
        </section>
      ))}
    </div>
  );
}
