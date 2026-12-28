'use client';

import { boostPlan, takaToPaisa } from '@sellora/shared';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { BackArrow, Card, Field, PageHeader, TakaInput, backClass } from '@/components/ui';
import { useT, formatTaka } from '@/lib/i18n';

const STEPS = [
  ['Pick a post people already like', 'Publish two or three posts first. Boost the one that gets the most comments and messages within a day.'],
  ['Open the post in Facebook and press Boost post', 'You pay Meta with your own card. We never handle your ad money.'],
  ['Goal: choose more website visits', 'The button should open your shop link, so orders arrive here with the full address.'],
  ['Audience: Bangladesh, and the age and gender who really buy it', 'Leave interests wide or empty at first. Meta finds buyers better with room to look.'],
  ['Budget: start small and wait', 'Set the daily amount below and leave it alone for the first days. Changing it restarts what Meta has learned.'],
  ['Decide by cost per order', 'Divide what you spent by the orders this post brought. Keep it below your limit, or stop and try another post.'],
] as const;

export default function BoostPage() {
  const t = useT();
  const post = useSearchParams().get('post');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [p, c] = [takaToPaisa(price), takaToPaisa(cost)];
  const plan = p && c !== null && cost.trim() ? boostPlan(p, c) : null;
  return (
    <>
      <Link href={post ? `/posts/${encodeURIComponent(post)}` : '/posts'} className={backClass}><BackArrow />{t('Back')}</Link>
      <PageHeader title={t('Boost a post')} note={t('You run the ad on Facebook. This page helps you spend the first money well.')} />
      <Card title={t('What can you spend?')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('You sell it for')}><TakaInput value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
          <Field label={t('It costs you')} hint={t('Buying or making it, and packing.')}><TakaInput value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
        </div>
        {plan && (plan.perOrder > 0 ? (
          <div className="flex flex-col gap-5 rounded-2xl bg-field p-5 sm:p-6">
            <dl className="grid gap-4 sm:grid-cols-3">
              <div><dt className="text-sm text-muted">{t('Stop above this cost per order')}</dt><dd className="mt-1 text-[1.75rem] font-semibold tabular-nums tracking-[-0.035em]">{formatTaka(plan.perOrder)}</dd></div>
              <div><dt className="text-sm text-muted">{t('Try per day')}</dt><dd className="mt-1 text-[1.75rem] font-semibold tabular-nums tracking-[-0.035em]">{formatTaka(plan.daily)}</dd></div>
              <div><dt className="text-sm text-muted">{t('For {n} days, in total', { n: plan.days })}</dt><dd className="mt-1 text-[1.75rem] font-semibold tabular-nums tracking-[-0.035em]">{formatTaka(plan.total)}</dd></div>
            </dl>
            <p className="text-[15px] leading-6 text-muted">{t('That limit is half your profit of {profit} on each sale. The other half covers returned parcels and leaves something for you. It is a starting point, not a promise of sales.', { profit: formatTaka(plan.profit) })}</p>
          </div>
        ) : (
          <p className="rounded-2xl bg-field p-4 text-[15px] leading-6 text-muted">{t('There is no profit left to pay for ads. Raise the price or sell two together first.')}</p>
        ))}
      </Card>
      <Card title={t('Step by step')}>
        <ol className="flex flex-col gap-7">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="flex gap-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-field text-[15px] font-medium tabular-nums">{i + 1}</span>
              <div><p className="pt-0.5 text-[17px] font-medium tracking-[-0.015em]">{t(title)}</p><p className="mt-1 max-w-[62ch] text-[15px] leading-6 text-muted">{t(text)}</p></div>
            </li>
          ))}
        </ol>
      </Card>
      <p className="text-[15px] leading-6 text-muted">{t('Already running ads?')} <Link href="/posts/retarget" className="text-brand hover:underline">{t('Show them to people who visited your shop')}</Link></p>
    </>
  );
}
