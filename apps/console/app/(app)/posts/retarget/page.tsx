'use client';

import Link from 'next/link';
import { BackArrow, Card, PageHeader, backClass } from '@/components/ui';
import type { ShopSettings } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShopData } from '@/lib/shop';

/** The events are the ones the storefront sends. Keep both in step. */
const AUDIENCES = [
  ['Began to order', 'InitiateCheckout', '7', 'Answer the last doubt: cash on delivery, delivery charge, return terms.'],
  ['Looked at a product', 'ViewContent', '14', 'Show the same product again, with a photo of it in use or a review.'],
  ['Visited your shop', 'PageView', '30', 'Show your best seller or what is new.'],
] as const;
const STEPS = [
  ['In Meta Ads Manager, open Audiences and create a custom audience', 'Choose Website as the source and your Pixel.'],
  ['Pick the event and the number of days from the table', 'Make one audience for each row, and one for Purchase with 180 days.'],
  ['Create an ad with the goal Sales', 'Send people to the product page, not the front page.'],
  ['Include one audience and exclude buyers', 'Under Exclude, add your Purchase audience. Otherwise you pay to show the ad to people who already bought.'],
  ['Keep the budget small', 'These groups are small. A few hundred taka a day is enough. If people see the ad more than 4 or 5 times a week, change the picture or stop.'],
  ['Use your buyers to find new ones', 'With enough purchases, create a lookalike audience of Bangladesh from the Purchase audience. Meta looks for people like them.'],
] as const;

export default function RetargetPage() {
  const t = useT();
  const { data } = useShopData<ShopSettings>('/settings');
  return (
    <>
      <Link href="/posts/boost" className={backClass}><BackArrow />{t('Back')}</Link>
      <PageHeader title={t('Reach people who left')} note={t('Most visitors don’t order the first time. An ad for them usually costs less per order than one for strangers.')} />
      {data && !data.pixelId && (
        <Card title={t('Add your Meta Pixel first')}>
          <p className="text-[15px] leading-6 text-muted">{t('The Pixel tells Meta who visited your shop. Without it there is nobody to show these ads to.')} <Link href="/settings" className="text-brand hover:underline">{t('Add it in Settings')}</Link></p>
        </Card>
      )}
      <Card title={t('Three groups worth an ad')}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-[15px]">
            <thead><tr className="border-b border-line text-muted"><th className="py-2 pr-4 font-medium">{t('Who')}</th><th className="py-2 pr-4 font-medium">{t('Event')}</th><th className="py-2 pr-4 font-medium">{t('Days')}</th><th className="py-2 font-medium">{t('What to say')}</th></tr></thead>
            <tbody>{AUDIENCES.map(([who, event, days, say]) => <tr key={event} className="border-b border-line align-top last:border-0"><td className="py-3 pr-4 font-medium">{t(who)}</td><td className="py-3 pr-4"><code>{event}</code></td><td className="py-3 pr-4 tabular-nums">{days}</td><td className="py-3 text-slate">{t(say)}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="text-[15px] leading-6 text-muted">{t('Start with those who began to order. Add the others once your shop has a few hundred visitors a week.')}</p>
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
      <Card title={t('Without paying for ads')}>
        <p className="text-[15px] leading-6 text-muted">{t('Call buyers who left the order form halfway, and send offers on WhatsApp to buyers who asked for them.')}</p>
        <p className="flex flex-wrap gap-4 text-sm"><Link href="/orders/incomplete" className="text-brand hover:underline">{t('Unfinished orders')}</Link><Link href="/campaigns" className="text-brand hover:underline">{t('WhatsApp campaigns')}</Link></p>
      </Card>
    </>
  );
}
