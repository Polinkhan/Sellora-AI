'use client';

import Link from 'next/link';
import { CreditsCard } from '@/components/credits';
import { BackArrow, PageHeader, backClass, buttonClass } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';

export default function CreditsPage() {
  const t = useT();
  const { isOwner } = useShop();
  return (
    <>
      <Link href="/settings" className={`${backClass} lg:hidden`}><BackArrow />{t('Back to settings')}</Link>
      <PageHeader title={t('AI credits')} note={t('Orders, stock, courier booking and editing by hand never use credits.')}>
        {isOwner && <Link href="/settings/plan" className={buttonClass()}>{t('Buy credits')}</Link>}
      </PageHeader>
      <CreditsCard />
    </>
  );
}
