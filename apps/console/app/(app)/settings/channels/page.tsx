'use client';

import { FREE_REPLIES, ORDER_MESSAGES, ORDER_MESSAGE_TEXT, WHATSAPP_RATES, fillTemplate, messagesPerOrder, templateName, type OrderMessage, type WhatsappSettings } from '@sellora/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, Card, ErrorNote, PageHeader } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { whatsappSignup, type Channels } from '@/lib/channels';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

export default function ChannelsPage() {
  const t = useT();
  const { shop } = useShop();
  const { data, setData, error: loadError } = useShopData<Channels>('/channels');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const base = `/shops/${shop.id}/channels`;

  async function run(action: () => Promise<Channels | void>) {
    setBusy(true);
    setError('');
    try {
      const next = await action();
      if (next) setData(next);
    } catch (e) {
      setError(e instanceof Error && e.constructor === Error ? e.message : errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const disconnect = (id: string, name: string) => window.confirm(t('Disconnect {name}?', { name })) && run(() => api<Channels>(`${base}/${id}`, { method: 'DELETE' }));

  const facebook = () =>
    run(async () => {
      const { url } = await api<{ url: string }>(`${base}/facebook/login`, { method: 'POST' });
      window.location.assign(url);
    });
  const whatsapp = () =>
    run(async () => {
      const chosen = data!.mock ? { code: 'mock', phoneNumberId: `mock-${shop.id}`, businessId: `mock-${shop.id}` } : await whatsappSignup(data!.signup);
      if (chosen) return api<Channels>(`${base}/whatsapp`, { method: 'POST', body: JSON.stringify(chosen) });
    });

  return (
    <>
      <Link href="/settings" className="self-start text-sm font-semibold text-brand hover:underline">{t('Back to settings')}</Link>
      <PageHeader title={t('Facebook and WhatsApp')} note={t('Your own Page and number. Meta bills you directly for paid messages and ads.')} />
      <ErrorNote>{(loadError || error) && t(loadError || error)}</ErrorNote>
      {data?.mock && <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-slate">{t('Test mode: nothing leaves this computer.')}</p>}
      {data && !data.ready && <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-slate">{t('Connecting Facebook and WhatsApp opens soon. You can already make posts and share them yourself.')}</p>}
      {data && (
        <>
          <Card title={t('Facebook Pages')}>
            <p className="text-sm text-slate">{t('Publish posts from here, now or at a time you choose.')}</p>
            {data.pages.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <div>
                  <p className="flex items-center gap-2 font-semibold">{p.name}{!p.problem && <Badge tone="brand">{t('Connected')}</Badge>}</p>
                  {p.problem && <p className="mt-1 text-sm text-danger">{t(p.problem)}</p>}
                </div>
                <Button kind="danger" disabled={busy} onClick={() => disconnect(p.id, p.name)}>{t('Disconnect')}</Button>
              </div>
            ))}
            {data.plan.facebook ? (
              <Button kind={data.pages.length ? 'secondary' : 'primary'} disabled={busy || !data.ready} onClick={facebook} className="self-start">{data.pages.length ? t('Add or reconnect a Page') : t('Connect a Page')}</Button>
            ) : (
              <InPlan plan="Starter" />
            )}
          </Card>
          <Card title="WhatsApp">
            <p className="text-sm text-slate">{t('Buyers confirm orders with one tap and hear when their parcel is on its way.')}</p>
            {data.whatsapp && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <div>
                  <p className="flex items-center gap-2 font-semibold">{data.whatsapp.phone ?? data.whatsapp.name}{!data.whatsapp.problem && <Badge tone="brand">{t('Connected')}</Badge>}</p>
                  {data.whatsapp.problem && <p className="mt-1 text-sm text-danger">{t(data.whatsapp.problem)}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {data.whatsapp.problem && <Button disabled={busy} onClick={whatsapp}>{t('Connect again')}</Button>}
                  <Button kind="danger" disabled={busy} onClick={() => disconnect(data.whatsapp!.id, data.whatsapp!.phone ?? data.whatsapp!.name)}>{t('Disconnect')}</Button>
                </div>
              </div>
            )}
            {data.plan.whatsapp === 'off' ? (
              <InPlan plan="Starter" />
            ) : (
              !data.whatsapp && (
                <>
                  <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-slate">
                    <li>{t('You need a phone number that can get a code. A number used in the WhatsApp Business app can stay there too.')}</li>
                    <li>{t('Meta asks for your business details and a payment card in its own window. We never see the card.')}</li>
                    <li>{t('Meta charges about ${rate} for each order message to Bangladesh.', { rate: WHATSAPP_RATES.utility })}</li>
                  </ul>
                  <Button disabled={busy || !data.ready} onClick={whatsapp} className="self-start">{busy ? t('Connecting…') : t('Connect WhatsApp')}</Button>
                </>
              )
            )}
          </Card>
          {data.whatsapp && <Messages data={data} busy={busy} onSave={(settings) => run(() => api<Channels>(`${base}/whatsapp/settings`, { method: 'PUT', body: JSON.stringify(settings) }))} />}
        </>
      )}
    </>
  );
}

function InPlan({ plan }: { plan: string }) {
  const t = useT();
  return <p className="text-sm text-slate">{t('Part of the {plan} plan and larger ones.', { plan })} <Link href="/settings#plan" className="font-semibold text-brand hover:underline">{t('See plans')}</Link></p>;
}

const NAMES: Record<OrderMessage, { title: string; text: string }> = {
  ask: { title: 'Ask the buyer to confirm', text: 'Two buttons: confirm or cancel. The order changes by itself.' },
  confirmed: { title: 'Order confirmed', text: 'When you confirm an order yourself.' },
  shipped: { title: 'On its way', text: 'With the courier and the amount to keep ready. Fewer refused parcels.' },
  delivered: { title: 'Delivered', text: 'A thank-you.' },
};
const SAMPLE = { ask: ['নাদিয়া', 'আপনার দোকান', '#1024', 'সুতি শাড়ি', '৳১,৪৫০'], confirmed: ['নাদিয়া', '#1024', 'আপনার দোকান', '৳১,৪৫০'], shipped: ['নাদিয়া', '#1024', 'আপনার দোকান', 'Steadfast', '৳১,৪৫০', '01700000000'], delivered: ['নাদিয়া', '#1024', 'আপনার দোকান'] };
const STATUS: Record<string, { label: string; tone: 'brand' | 'neutral' | 'danger' }> = {
  approved: { label: 'Approved', tone: 'brand' },
  pending: { label: 'Waiting for Meta', tone: 'neutral' },
  rejected: { label: 'Refused by Meta', tone: 'danger' },
  paused: { label: 'Paused by Meta', tone: 'danger' },
};

function Messages({ data, busy, onSave }: { data: Channels; busy: boolean; onSave: (s: WhatsappSettings) => void }) {
  const t = useT();
  const { settings, templates } = data.whatsapp!;
  const cost = (s: WhatsappSettings) => data.ordersLastMonth * messagesPerOrder(s) * WHATSAPP_RATES.utility;
  return (
    <Card title={t('Messages to buyers')}>
      <ul className="flex flex-col divide-y divide-line">
        {ORDER_MESSAGES.map((m) => {
          const mine = templates.filter((x) => x.name === templateName(m));
          const state = mine.some((x) => x.status === 'approved') ? 'approved' : (mine[0]?.status ?? 'pending');
          const reason = mine.find((x) => x.reason)?.reason;
          return (
            <li key={m} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex flex-wrap items-center gap-2 font-semibold">{t(NAMES[m].title)}<Badge tone={STATUS[state]!.tone}>{t(STATUS[state]!.label)}</Badge></p>
                  <p className="mt-1 text-sm text-slate">{t(NAMES[m].text)}</p>
                  {reason && state !== 'approved' && <p className="mt-1 text-sm text-danger">{reason}</p>}
                </div>
                {m === 'ask' ? (
                  <select aria-label={t(NAMES.ask.title)} disabled={busy} value={settings.ask} onChange={(e) => onSave({ ...settings, ask: e.target.value as WhatsappSettings['ask'] })} className="h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold outline-none focus:border-brand">
                    <option value="off">{t('Never')}</option>
                    <option value="risky">{t('Risky orders')}</option>
                    <option value="all">{t('Every order')}</option>
                  </select>
                ) : (
                  <label className="flex h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" className="size-5 accent-brand" disabled={busy} checked={settings[m]} onChange={(e) => onSave({ ...settings, [m]: e.target.checked })} />
                    {t('Send')}
                  </label>
                )}
              </div>
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold text-brand">{t('See the message')}</summary>
                <p lang="bn" className="mt-2 max-w-md rounded-xl bg-paper p-3 leading-relaxed">{fillTemplate(ORDER_MESSAGE_TEXT[m].bn.body, SAMPLE[m])}</p>
              </details>
            </li>
          );
        })}
      </ul>
      <p className="rounded-xl bg-paper p-4 text-sm text-slate">
        {data.ordersLastMonth > 0
          ? t('With your {n} orders in the last 30 days, Meta would charge you about ${cost} a month.', { n: data.ordersLastMonth, cost: cost(settings).toFixed(2) })
          : t('Meta charges about ${rate} for each of these messages.', { rate: WHATSAPP_RATES.utility })}{' '}
        {t('Your own replies are free up to {n} a month. Meta changes prices now and then, so check WhatsApp Manager for the exact amount.', { n: FREE_REPLIES.toLocaleString('en') })}
      </p>
    </Card>
  );
}
