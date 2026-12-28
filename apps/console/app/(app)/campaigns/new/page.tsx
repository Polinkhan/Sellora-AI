'use client';

import { BACK_TEXT,
  CAMPAIGN_KINDS,
  CAMPAIGN_NAMES,
  MAX_SCHEDULE_DAYS,
  NEW_NUMBER_LIMIT,
  QUIET_DAYS,
  STOP_BUTTON,
  WHATSAPP_RATES,
  campaignMessage,
  type CampaignKind,
  type Campaigns, formatTaka as takaIn } from '@sellora/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { BackArrow, Button, Card, ErrorNote, Field, PageHeader, Skeleton, backClass, inputClass, chipClass } from '@/components/ui';
import { api, errorMessage, type Product } from '@/lib/api';
import { useT, formatNumber } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';
import { dhaka, next } from '@/lib/time';

const ABOUT: Record<CampaignKind, string> = {
  new: 'Show a product that just came in.',
  offer: 'A discount, free delivery or a sale.',
  back: 'For buyers who have not ordered for a while.',
};
type Who = 'all' | 'quiet' | 'product';

export default function NewCampaignPage() {
  const t = useT();
  const router = useRouter();
  const { shop } = useShop();
  const { data, error: loadError } = useShopData<Campaigns>('/campaigns');
  const { data: products } = useShopData<Product[]>('/products');
  const [kind, setKind] = useState<CampaignKind>('new');
  const [productId, setProductId] = useState('');
  const [text, setText] = useState('');
  const [who, setWho] = useState<Who>('all');
  const [days, setDays] = useState(60);
  const [boughtId, setBoughtId] = useState('');
  const [at, setAt] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const attempt = useRef({ content: '', id: '' });
  // Without a product chosen, "everyone who bought it" means nothing yet.
  const known = who !== 'product' || !!boughtId;
  const { data: audience } = useShopData<{ count: number }>(`/campaigns/audience?${new URLSearchParams({ who: known ? who : 'all', days: String(days), boughtId })}`);
  const count = known ? audience?.count : undefined;

  if (!data) return loadError ? <ErrorNote>{t(loadError)}</ErrorNote> : <Skeleton label={t('Loading campaigns…')} />;
  const onSale = products?.filter((p) => p.status === 'active') ?? [];
  const product = onSale.find((p) => p.id === productId);
  const bn = data.language === 'bn';
  const about = kind === 'new' ? (product ? `${product.name}, ${takaIn(product.price, data.language)}` : '…') : text.trim().replace(/[.।!\s]+$/, '') || (kind === 'back' ? BACK_TEXT[data.language] : '…');
  const message = campaignMessage(kind, data.language, [bn ? 'নাদিয়া' : 'Nadia', data.shopName, about, `${shop.url}${product ? `/p/${product.slug}` : '/'}…`]);
  const approved = data.approved.includes(kind);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!count || !window.confirm(t('Send this to {n} buyers?', { n: count }))) return;
    const content = { kind, productId, text: kind === 'new' ? '' : text, audience: { who, days, boughtId: who === 'product' ? boughtId : '' }, at: at ? `${at}:00+06:00` : null };
    // The same campaign sent again keeps its id, so a retry can't send it twice.
    const json = JSON.stringify(content);
    if (attempt.current.content !== json) attempt.current = { content: json, id: crypto.randomUUID() };
    setBusy(true);
    setError('');
    try {
      await api(`/shops/${shop.id}/campaigns`, {
        method: 'POST',
        body: JSON.stringify({ requestId: attempt.current.id, ...content }),
      });
      router.push('/campaigns');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const radio = 'flex cursor-pointer items-start gap-3 rounded-2xl bg-field p-4 text-[15px] transition-colors hover:bg-field-strong has-checked:bg-brand-tint has-checked:shadow-[inset_0_0_0_2px_var(--color-brand)]';
  return (
    <>
      <Link href="/campaigns" className={backClass}><BackArrow />{t('Back to campaigns')}</Link>
      <PageHeader title={t('New campaign')} />
      <form onSubmit={send} className="grid items-start gap-5 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-5">
          <Card title={t('What is it about?')}>
            <div className="grid gap-3 sm:grid-cols-3">
              {CAMPAIGN_KINDS.map((k) => (
                <label key={k} className={radio}>
                  <input type="radio" name="kind" className="mt-1" checked={kind === k} onChange={() => { setKind(k); if (k === 'back') setWho('quiet'); }} />
                  <span><span className="block font-medium">{t(CAMPAIGN_NAMES[k])}</span><span className="mt-0.5 block text-sm text-muted">{t(ABOUT[k])}</span></span>
                </label>
              ))}
            </div>
            {kind !== 'new' && (
              <Field label={kind === 'offer' ? t('Your offer, in one sentence') : t('One sentence for them (optional)')}>
                <input className={inputClass} maxLength={160} required={kind === 'offer'} placeholder={bn ? 'শুক্রবার পর্যন্ত সব শাড়িতে ২০% ছাড়' : '20% off all sarees until Friday'} value={text} onChange={(e) => setText(e.target.value)} />
              </Field>
            )}
            <Field label={kind === 'new' ? t('Product') : t('Where the link goes')}>
              <select className={inputClass} required={kind === 'new'} value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">{kind === 'new' ? t('Choose a product') : t('The front page of your shop')}</option>
                {onSale.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          </Card>
          <Card title={t('Who gets it?')}>
            <div className="flex flex-col gap-3">
              <label className={radio}><input type="radio" name="who" className="mt-1" checked={who === 'all'} onChange={() => setWho('all')} /><span className="font-medium">{t('Everyone who wants offers')}</span></label>
              <label className={radio}>
                <input type="radio" name="who" className="mt-1" checked={who === 'quiet'} onChange={() => setWho('quiet')} />
                <span className="flex flex-1 flex-wrap items-center justify-between gap-2"><span className="font-medium">{t('No order for a while')}</span>
                  {who === 'quiet' && <select aria-label={t('For how long')} className={`${inputClass} !w-auto`} value={days} onChange={(e) => setDays(Number(e.target.value))}>{QUIET_DAYS.map((d) => <option key={d} value={d}>{t('{n} days', { n: d })}</option>)}</select>}
                </span>
              </label>
              <label className={radio}>
                <input type="radio" name="who" className="mt-1" checked={who === 'product'} onChange={() => setWho('product')} />
                <span className="flex flex-1 flex-wrap items-center justify-between gap-2"><span className="font-medium">{t('Bought a certain product')}</span>
                  {who === 'product' && <select aria-label={t('Product they bought')} required className={`${inputClass} sm:!w-60`} value={boughtId} onChange={(e) => setBoughtId(e.target.value)}><option value="">{t('Choose a product')}</option>{products?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
                </span>
              </label>
            </div>
            <p className="text-[15px] leading-6 text-muted">{t('Buyers on your blocklist and those who got a campaign in the last 7 days are left out.')}</p>
          </Card>
          <Card title={t('When?')}>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={!at} onClick={() => setAt('')} className={chipClass(!at)}>{t('As soon as possible')}</button>
              {[['11:00', 'Next 11 AM'], ['16:00', 'Next 4 PM'], ['19:30', 'Next 7:30 PM']].map(([hour, label]) => <button key={hour} type="button" aria-pressed={at.endsWith(hour!)} onClick={() => setAt(next(hour!))} className={chipClass(at.endsWith(hour!))}>{t(label!)}</button>)}
            </div>
            <Field label={t('Date and time in Bangladesh')}>
              <input type="datetime-local" className={`${inputClass} sm:max-w-sm`} min={dhaka(Date.now())} max={dhaka(Date.now() + MAX_SCHEDULE_DAYS * 24 * 60 * 60_000)} value={at} onChange={(e) => setAt(e.target.value)} />
            </Field>
            <p className="text-[15px] leading-6 text-muted">{t('Messages only go out between 9 in the morning and 9 in the evening.')}</p>
          </Card>
        </div>
        <div className="flex flex-col gap-5 lg:sticky lg:top-20">
          <Card title={t('Preview')}>
            <div className="rounded-2xl bg-brand-tint p-3">
              <p lang={data.language} className="whitespace-pre-line break-words rounded-xl bg-surface p-3 text-sm leading-relaxed">{message}</p>
              <p lang={data.language} className="mt-1.5 rounded-xl bg-surface p-2.5 text-center text-sm font-semibold text-brand">{STOP_BUTTON[data.language]}</p>
            </div>
            <dl className="grid grid-cols-[1fr_auto] gap-y-2.5 text-[15px]">
              <dt className="text-muted">{t('Buyers who get it')}</dt><dd className="text-right font-semibold tabular-nums">{count === null || count === undefined ? '–' : formatNumber(count)}</dd>
              <dt className="text-muted">{t('Meta charges you about')}</dt><dd className="text-right font-semibold tabular-nums">${((count ?? 0) * WHATSAPP_RATES.marketing).toFixed(2)}</dd>
            </dl>
            <p className="text-[15px] leading-6 text-muted">{t('You pay Meta directly, only for messages that arrive.')}</p>
            {(count ?? 0) > NEW_NUMBER_LIMIT && <p className="text-[15px] leading-6 text-muted">{t('A new WhatsApp number can write to about {n} people a day. Meta raises this by itself when buyers like your messages.', { n: NEW_NUMBER_LIMIT })}</p>}
            {count === 0 && <p className="text-sm text-danger">{t('Nobody would get this right now. Choose other buyers.')}</p>}
            {!approved && <p className="text-sm text-danger">{t('Meta has not approved this message yet. It usually takes a few minutes, sometimes a day.')}</p>}
            <ErrorNote>{error && t(error)}</ErrorNote>
            <Button type="submit" disabled={busy || !count || !approved}>{busy ? t('Saving…') : at ? t('Schedule') : t('Send')}</Button>
          </Card>
        </div>
      </form>
    </>
  );
}
