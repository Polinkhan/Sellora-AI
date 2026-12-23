'use client';

import { RISK_REASONS, type RiskLevel, type RiskReason } from '@sellora/shared';
import { useState } from 'react';
import { api, errorMessage, type OrderDetail, type ShopSettings } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';
import { Badge, Button } from './ui';

const LEVELS: Record<Exclude<RiskLevel, 'low'>, string> = { medium: 'Check first', high: 'High risk' };

/** Only orders worth a second look get a badge, so it keeps its meaning. */
export function RiskBadge({ level }: { level: RiskLevel }) {
  const t = useT();
  return level === 'low' ? null : <Badge tone={level === 'high' ? 'danger' : 'neutral'}>{t(LEVELS[level])}</Badge>;
}

/** Why an order needs a call, in plain words, with a way to block the number. */
export function RiskPanel({ order }: { order: OrderDetail }) {
  const { shop, canEdit } = useShop();
  const [state, setState] = useState<'idle' | 'busy' | 'blocked'>('idle');
  const [error, setError] = useState('');
  const t = useT();
  const { data: settings } = useShopData<ShopSettings>('/settings');
  const [copied, setCopied] = useState(false);
  if (order.riskLevel === 'low') return null;
  const high = order.riskLevel === 'high';

  async function block() {
    setState('busy');
    setError('');
    try {
      await api(`/shops/${shop.id}/checks/blocklist`, {
        method: 'POST',
        body: JSON.stringify({ kind: 'phone', value: order.phone, note: t('From order #{n}', { n: String(order.number) }) }),
      });
      setState('blocked');
    } catch (e) {
      setError(errorMessage(e));
      setState('idle');
    }
  }

  return (
    <section aria-label={t('Order check')} className={`rounded-2xl border bg-white p-5 ${high ? 'border-danger' : 'border-line'}`}>
      <h2 className={`text-base font-bold ${high ? 'text-danger' : ''}`}>
        {high ? t('High risk. Call the buyer before you ship.') : t('Worth a call before you ship.')}
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate">
        {order.riskFlags.map((r) => <li key={r}>{t(RISK_REASONS[r as RiskReason]?.text ?? r)}</li>)}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a href={`tel:${order.phone}`} className="inline-flex h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold hover:border-ink">
          {t('Call')} {order.phone}
        </a>
        {settings?.advanceText && (
          <Button kind="secondary" onClick={() => navigator.clipboard.writeText(settings.advanceText).then(() => setCopied(true), () => undefined)}>{copied ? t('Copied') : t('Copy the advance message')}</Button>
        )}
        {canEdit && state !== 'blocked' && !order.riskFlags.includes('blocked') && (
          <Button kind="danger" disabled={state === 'busy'} onClick={block}>{t('Block this number')}</Button>
        )}
        <p role="status" className="text-sm font-medium text-slate empty:hidden">
          {state === 'blocked' && t('Blocked. You can undo this in Settings, Order checks.')}
        </p>
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-medium text-danger">{t(error)}</p>}
    </section>
  );
}
