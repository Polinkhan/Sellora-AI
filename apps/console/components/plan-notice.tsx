'use client';

import { GRACE_DAYS } from '@sellora/shared';
import Link from 'next/link';
import { useLanguage, useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';

const DAY = 24 * 60 * 60_000;

/** On top of every page when the plan is about to end, has ended, or we closed the shop. */
export function PlanNotice() {
  const t = useT();
  const { language } = useLanguage();
  const { shop, isOwner } = useShop();
  const { subscriptionStatus: status, periodEnd } = shop;
  const day = (ms: number) => new Date(ms).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'Asia/Dhaka' });
  const end = periodEnd ? Date.parse(periodEnd) : 0;
  const text = shop.deleteAt
    ? t('This shop is closed. It is deleted with everything in it on {day}.', { day: day(Date.parse(shop.deleteAt)) })
    : shop.suspended
    ? t('Sellora AI closed this shop. Contact us to sort it out.')
    : status === 'expired'
      ? t('This shop is paused. Buyers see it closed, and nothing can be changed until the plan is paid.')
      : status === 'grace'
        ? t('Your plan ended on {day}. Pay by {pause}, or the shop is paused.', { day: day(end), pause: day(end + GRACE_DAYS * DAY) })
        : (status === 'trial' || status === 'active') && end && end - Date.now() < 3 * DAY
          ? t(status === 'trial' ? 'Your free trial ends on {day}.' : 'Your plan ends on {day}.', { day: day(end) })
          : '';
  if (!text) return null;
  const strong = !!shop.deleteAt || shop.suspended || status === 'expired' || status === 'grace';
  return (
    <div role="status" className={`flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium print:hidden ${strong ? 'bg-danger-tint text-danger' : 'bg-brand-tint text-brand'}`}>
      <p>{text}</p>
      {isOwner && shop.deleteAt && <Link href="/settings#close" className="font-semibold underline underline-offset-4">{t('Open it again')}</Link>}
      {isOwner && !shop.suspended && !shop.deleteAt && <Link href="/settings/plan" className="font-semibold underline underline-offset-4">{t(status === 'trial' ? 'Choose a plan' : 'Pay now')}</Link>}
    </div>
  );
}
