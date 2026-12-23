'use client';

import Link from 'next/link';
import { NavIcon, ShopSwitcher, useNav, useSignOut } from '@/components/shell';
import { PageHeader } from '@/components/ui';
import { siteUrl } from '@/lib/api';
import { useLanguage, useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';

/** What doesn't fit in the tabs on a phone. */
export default function MorePage() {
  const t = useT();
  const { language } = useLanguage();
  const { shop, shops, phone } = useShop();
  const nav = useNav();
  const signOut = useSignOut();
  const row = 'flex min-h-14 w-full items-center gap-4 px-5 font-semibold hover:bg-paper';
  return (
    <>
      <PageHeader title={shop.name} note={phone} />
      {shops.length > 1 && <ShopSwitcher />}
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {nav.filter((i) => !i.tab).map((i) => (
          <li key={i.href}><Link href={i.href} className={row}><NavIcon path={i.icon} size={22} />{t(i.label)}</Link></li>
        ))}
        <li><a href={shop.url} target="_blank" rel="noreferrer" className={row}><NavIcon path="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" size={22} />{t('View my shop')}</a></li>
        <li><a href={siteUrl('/help', language)} target="_blank" rel="noreferrer" className={row}><NavIcon path="M12 21a9 9 0 100-18 9 9 0 000 18M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.3M12 17h.01" size={22} />{t('Help')}</a></li>
        <li><button type="button" onClick={signOut} className={row}><NavIcon path="M9 20H5a1 1 0 01-1-1V5a1 1 0 011-1h4M15 16l4-4-4-4M19 12H9" size={22} />{t('Sign out')}</button></li>
      </ul>
    </>
  );
}
