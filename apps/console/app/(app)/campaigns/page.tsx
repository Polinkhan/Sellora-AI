'use client';

import { CAMPAIGN_NAMES, inCampaignHours, type CampaignStatus, type CampaignView, type Campaigns } from '@sellora/shared';
import Link from 'next/link';
import { useState } from 'react';
import { usePolled } from '@/components/messages';
import { Badge, Button, Empty, ErrorNote, PageHeader, Skeleton, buttonClass, dateTime } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useT, formatNumber, formatTaka } from '@/lib/i18n';
import { useShop } from '@/lib/shop';

const STATUS: Record<CampaignStatus, { label: string; tone: 'brand' | 'neutral' | 'danger' | 'strong' }> = {
  scheduled: { label: 'Waiting', tone: 'neutral' },
  sending: { label: 'Going out', tone: 'strong' },
  done: { label: 'Sent', tone: 'brand' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  stopped: { label: 'Not sent', tone: 'danger' },
};

export default function CampaignsPage() {
  const t = useT();
  const { shop } = useShop();
  const { data, setData, error } = usePolled<Campaigns>('/campaigns', 10_000);
  const [problem, setProblem] = useState('');
  const ready = data?.inPlan && data.connected;

  async function cancel(id: string) {
    if (!window.confirm(t('Cancel this campaign? Messages that went out already can’t be taken back.'))) return;
    setProblem('');
    try {
      setData(await api<Campaigns>(`/shops/${shop.id}/campaigns/${id}/cancel`, { method: 'POST' }));
    } catch (e) {
      setProblem(errorMessage(e));
    }
  }

  return (
    <>
      <PageHeader title={t('WhatsApp campaigns')} note={t('Offers to buyers who asked for them when ordering.')}>
        {ready && <Link href="/campaigns/new" className={buttonClass()}>{t('New campaign')}</Link>}
      </PageHeader>
      <ErrorNote>{(error || problem || data?.problem) && t(error || problem || data!.problem!)}</ErrorNote>
      {!data && !error && <Skeleton label={t('Loading campaigns…')} />}
      {data && !data.inPlan && (
        <Empty title={t('Bring buyers back')} text={t('Tell buyers about new products and offers on WhatsApp, and see what each message sold. Part of the Pro plan.')}>
          <Link href="/settings/plan" className={buttonClass()}>{t('See plans')}</Link>
        </Empty>
      )}
      {data?.inPlan && !data.connected && (
        <Empty title={t('Connect your WhatsApp number')} text={t('Then your order form asks buyers whether they want offers.')}>
          <Link href="/settings/channels" className={buttonClass()}>{t('Connect WhatsApp')}</Link>
        </Empty>
      )}
      {ready && (
        <>
          <div className="card p-6 sm:p-7">
            <p className="text-[15px] text-muted">{t('Buyers who want your offers')}</p>
            <p className="mt-1 text-[44px] font-semibold leading-[1.1] tabular-nums tracking-[-0.045em]">{formatNumber(data.wanting)}</p>
            <p className="mt-2 text-[15px] leading-6 text-muted">{t('Your order form asks every buyer. Only those who tick the box count.')}</p>
          </div>
          {data.campaigns.length > 0 && <ul className="flex flex-col gap-5">{data.campaigns.map((c) => <Campaign key={c.id} c={c} onCancel={() => void cancel(c.id)} />)}</ul>}
        </>
      )}
    </>
  );
}

function Campaign({ c, onCancel }: { c: CampaignView; onCancel: () => void }) {
  const t = useT();
  const number = formatNumber;
  const started = c.recipients > 0;
  const facts = [
    [t('Arrived'), number(c.delivered)],
    [t('Read'), number(c.read)],
    [t('Opened the link'), number(c.visits)],
    [t('Orders'), number(c.orders)],
    [t('Sales'), formatTaka(c.sales)],
  ];
  return (
    <li className="card flex flex-col gap-5 p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex flex-wrap items-center gap-2.5 text-[21px] font-semibold tracking-[-0.02em]">{t(CAMPAIGN_NAMES[c.kind])}<Badge tone={STATUS[c.status].tone}>{t(STATUS[c.status].label)}</Badge></p>
        <p className="text-sm text-muted">{dateTime(c.sendAt)}</p>
      </div>
      {c.problem && <p className="text-sm text-danger">{t(c.problem)}</p>}
      {c.status === 'scheduled' && Date.parse(c.sendAt) < Date.now() && !inCampaignHours(new Date()) && <p className="text-[15px] leading-6 text-muted">{t('Goes out at 9 in the morning.')}</p>}
      {started && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
          {facts.map(([label, value]) => <div key={label}><dt className="text-[15px] text-muted">{label}</dt><dd className="mt-0.5 text-[28px] font-semibold leading-9 tabular-nums tracking-[-0.035em]">{value}</dd></div>)}
        </dl>
      )}
      {started && <p className="text-[15px] leading-6 text-muted">{t('Sent to {n}. Not delivered: {failed}. Asked for no more offers: {stops}.', { n: number(c.recipients), failed: number(c.failed), stops: number(c.stops) })}</p>}
      <details className="text-sm">
        <summary className="w-fit cursor-pointer text-[15px] text-brand">{t('See the message')}</summary>
        <p className="mt-2 max-w-md whitespace-pre-line break-words rounded-2xl bg-field p-3 leading-relaxed">{c.message}</p>
      </details>
      {(c.status === 'scheduled' || c.status === 'sending') && <Button kind="danger" className="self-start" onClick={onCancel}>{t('Cancel campaign')}</Button>}
    </li>
  );
}
