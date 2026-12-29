'use client';

import { CircleHelp, ExternalLink, LogOut } from 'lucide-react';
import Link from 'next/link';
import { ThemeChoice, useNav, useSignOut } from '@/components/shell';
import { PageHeader } from '@/components/ui';
import { siteUrl } from '@/lib/api';
import { useLanguage, useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';

/** What doesn't fit in the tabs on a phone. */
export default function MorePage() {
  const t = useT();
  const { language } = useLanguage();
  const { shop, contact } = useShop();
  const nav = useNav();
  const signOut = useSignOut();
  const row = 'flex min-h-14 w-full items-center gap-4 px-5 text-left text-[17px] transition-colors hover:bg-field';
  return (
    <>
      <PageHeader title={t('More')} note={contact} />
      <ThemeChoice />
      <ul className="card overflow-hidden py-1.5">
        {nav.filter((i) => !i.tab).map((i) => (
          <li key={i.href}><Link href={i.href} className={row}><i.icon aria-hidden size={22} strokeWidth={1.7} className="text-brand" />{t(i.label)}</Link></li>
        ))}
        <li><a href={shop.url} target="_blank" rel="noreferrer" className={row}><ExternalLink aria-hidden size={22} strokeWidth={1.7} className="text-muted" />{t('View my shop')}</a></li>
        <li><a href={siteUrl('/help', language)} target="_blank" rel="noreferrer" className={row}><CircleHelp aria-hidden size={22} strokeWidth={1.7} className="text-muted" />{t('Help')}</a></li>
        <li><button type="button" onClick={signOut} className={row}><LogOut aria-hidden size={22} strokeWidth={1.7} className="text-muted" />{t('Sign out')}</button></li>
      </ul>
    </>
  );
}
