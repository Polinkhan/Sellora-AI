'use client';

import { useT, formatNumber } from '@/lib/i18n';
import { useAi } from './ai';
import { Share } from './chart';
import { CardTop, Skeleton, dateTime, longDay } from './ui';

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

/** What's left, when it expires and where it went. */
export function CreditsCard() {
  const t = useT();
  const ai = useAi();
  if (!ai) return <Skeleton label={t('Loading…')} />;
  return (
    <>
      <section className="card flex flex-col gap-7 p-5 sm:p-7">
        <div>
          <p className="text-[64px] font-semibold leading-none tracking-[-0.05em] tabular-nums">{formatNumber(ai.balance)}</p>
          <p className="mt-2 text-[17px] text-muted">{t('credits left')}</p>
        </div>
        {ai.grants.map((g, i) => (
          <div key={i} className="flex flex-col gap-2.5">
            <p className="flex justify-between gap-4 text-[15px]">
              <span className="font-medium">{t(KINDS[g.kind] ?? g.kind)}</span>
              <span className="tabular-nums text-muted">{t('{n} of {total} left', { n: g.remaining, total: g.amount })}{g.expiresAt && `, ${t('until {day}', { day: longDay(g.expiresAt) })}`}</span>
            </p>
            <Share value={g.remaining} max={g.amount} />
          </div>
        ))}
      </section>
      {!!ai.history.length && (
        <section className="card overflow-hidden pb-3">
          <CardTop title={t('History')} />
          <ul>
            {ai.history.map((h, i) => (
              <li key={i} className="flex items-center justify-between gap-4 px-5 py-2.5 text-[15px] sm:px-7">
                <span>{t(REASONS[h.reason] ?? h.reason)}<span className="block text-sm text-muted">{dateTime(h.createdAt)}</span></span>
                <span className={`text-[17px] tabular-nums ${h.delta > 0 ? 'text-brand' : ''}`}>{h.delta > 0 ? `+${formatNumber(h.delta)}` : formatNumber(h.delta).replace('-', '−')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
