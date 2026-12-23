'use client';

import { useState } from 'react';
import { useT } from '@/lib/i18n';
import { useAi } from './ai';
import { Card, dateTime } from './ui';

const REASONS: Record<string, string> = {
  trial_grant: 'Free trial credits',
  monthly_grant: 'Monthly credits',
  topup_grant: 'Credits you bought',
  gift_grant: 'Gift from Sellora AI',
  ai_job: 'AI work',
  bot: 'Messenger answer',
  ai_refund: 'Given back, the work failed',
  expired: 'Expired',
};
const KINDS: Record<string, string> = { trial: 'Free trial', monthly: 'This month', topup: 'Bought', gift: 'Gift' };
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' });

/** What's left, when it expires and where it went. */
export function CreditsCard() {
  const t = useT();
  const ai = useAi();
  const [open, setOpen] = useState(false);
  if (!ai) return null;
  return (
    <div id="credits" className="scroll-mt-6">
      <Card title={t('AI credits')}>
        <p className="text-3xl font-bold tabular-nums tracking-tight">{ai.balance}</p>
        {!!ai.grants.length && (
          <ul className="flex flex-col gap-1.5 text-sm">
            {ai.grants.map((g, i) => (
              <li key={i} className="flex justify-between gap-4">
                <span>{t(KINDS[g.kind] ?? g.kind)}: <span className="font-semibold tabular-nums">{t('{n} of {total} left', { n: g.remaining, total: g.amount })}</span></span>
                {g.expiresAt && <span className="text-muted">{t('until {day}', { day: day(g.expiresAt) })}</span>}
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-slate">{t('Orders, stock, courier booking and editing by hand never use credits.')}</p>
        {!!ai.history.length && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="self-start text-sm font-semibold text-brand hover:underline">{open ? t('Hide history') : t('Show history')}</button>
        )}
        {open && (
          <ul className="divide-y divide-line text-sm">
            {ai.history.map((h, i) => (
              <li key={i} className="flex justify-between gap-4 py-2">
                <span>{t(REASONS[h.reason] ?? h.reason)}<span className="block text-xs text-muted">{dateTime(h.createdAt)}</span></span>
                <span className="font-semibold tabular-nums">{h.delta > 0 ? `+${h.delta}` : h.delta}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
