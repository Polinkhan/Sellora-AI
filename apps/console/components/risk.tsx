'use client';

import { RISK_REASONS, type RiskLevel, type RiskReason } from '@sellora/shared';
import { Phone, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { api, errorMessage, type OrderDetail, type ShopSettings } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';
import { Badge, Button, buttonClass } from './ui';

const LEVELS: Record<Exclude<RiskLevel, 'low'>, string> = { medium: 'Check first', high: 'High risk' };

/** Only orders worth a second look get a badge, so it keeps its meaning. */
export function RiskBadge({ level }: { level: RiskLevel }) {
  const t = useT();
  return level === 'low' ? null : <Badge tone={level === 'high' ? 'danger' : 'warn'}>{t(LEVELS[level])}</Badge>;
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
    <section aria-label={t('Order check')} className={`rounded-2xl p-5 sm:p-6 ${high ? 'bg-danger-tint' : 'bg-warn-tint'}`}>
      <h2 className={`flex items-center gap-2.5 text-[17px] font-semibold tracking-tight ${high ? 'text-danger' : 'text-warn'}`}>
        <TriangleAlert aria-hidden size={19} />
        {high ? t('High risk. Call the buyer before you ship.') : t('Worth a call before you ship.')}
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate">
        {order.riskFlags.map((r) => <li key={r}>{t(RISK_REASONS[r as RiskReason]?.text ?? r)}</li>)}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a href={`tel:${order.phone}`} className={buttonClass('secondary')}>
          <Phone aria-hidden />{t('Call')} {order.phone}
        </a>
        {settings?.advanceText && (
          <Button kind="secondary" onClick={() => navigator.clipboard.writeText(settings.advanceText).then(() => setCopied(true), () => undefined)}>{copied ? t('Copied') : t('Copy the advance message')}</Button>
        )}
        {canEdit && state !== 'blocked' && !order.riskFlags.includes('blocked') && (
          <Button kind="secondary" className="!text-danger" disabled={state === 'busy'} onClick={block}>{t('Block this number')}</Button>
        )}
        <p role="status" className="text-sm font-medium text-slate empty:hidden">
          {state === 'blocked' && t('Blocked. You can undo this in Settings, Order checks.')}
        </p>
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-medium text-danger">{t(error)}</p>}
    </section>
  );
}
