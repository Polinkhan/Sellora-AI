'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { api, errorMessage, siteUrl } from '@/lib/api';
import { useLanguage, useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { PlanNotice } from './plan-notice';
import { INBOX_READ, usePolled } from './messages';

type Item = { href: string; label: string; icon: string; editorsOnly?: boolean; /** Has its own tab on phones. */ tab?: boolean };

const NAV: Item[] = [
  { href: '/dashboard', label: 'Home', icon: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z', tab: true },
  { href: '/orders', label: 'Orders', icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', tab: true },
  { href: '/products', label: 'Products', icon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', tab: true },
  { href: '/inbox', label: 'Inbox', icon: 'M4 4h16v16H4zM4 14h5l1.5 2.5h3L15 14h5' },
  { href: '/posts', label: 'Posts', icon: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5', editorsOnly: true },
  { href: '/campaigns', label: 'Campaigns', icon: 'M4 10v4h3l7 4V6l-7 4zM17.5 9.5a4 4 0 010 5M7 14v5h2.5', editorsOnly: true },
  { href: '/customers', label: 'Customers', icon: 'M16 20v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7M21 20v-1a4 4 0 00-3-3.85M15.5 4.2a3.5 3.5 0 010 6.6' },
  { href: '/reports', label: 'Reports', icon: 'M4 20V10M10 20V4M16 20v-7M21 20H3', editorsOnly: true },
  { href: '/design', label: 'Design', icon: 'M4 4h16v16H4zM4 9h16M10 9v11', editorsOnly: true },
  { href: '/settings', label: 'Settings', icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 104 0 2 2 0 10-4 0M6 17a2 2 0 104 0 2 2 0 10-4 0' },
];
const MORE: Item = { href: '/more', label: 'More', icon: 'M5 12h.01M12 12h.01M19 12h.01' };

export function useNav(): Item[] {
  const { canEdit } = useShop();
  return NAV.filter((item) => canEdit || !item.editorsOnly);
}

export function NavIcon({ path, size = 20 }: { path: string; size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

export function useSignOut() {
  const t = useT();
  const router = useRouter();
  return async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
      router.replace('/signup');
    } catch (e) {
      window.alert(t(errorMessage(e)));
    }
  };
}

export function ShopSwitcher() {
  const t = useT();
  const { shop, shops, switchShop } = useShop();
  if (shops.length < 2) return <p className="truncate px-3 pt-2 text-lg font-bold tracking-tight">{shop.name}</p>;
  return (
    <select
      aria-label={t('Shop')}
      value={shop.id}
      onChange={(e) => switchShop(e.target.value)}
      className="h-11 w-full truncate rounded-xl border border-line bg-white px-2 text-base font-bold tracking-tight outline-none focus:border-brand"
    >
      {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const t = useT();
  const { language } = useLanguage();
  const path = usePathname();
  const { shop, phone, canEdit } = useShop();
  const nav = useNav();
  const signOut = useSignOut();
  const { data: inbox, reload } = usePolled<{ unread: number }>('/inbox/unread', 30_000);
  const unread = inbox?.unread ?? 0;
  useEffect(() => {
    window.addEventListener(INBOX_READ, reload);
    return () => window.removeEventListener(INBOX_READ, reload);
  }, [reload]);
  const isOn = (href: string) => path === href || path.startsWith(`${href}/`);
  const tabs = nav.filter((i) => i.tab);

  const link = (item: Item, active: boolean, tab: boolean) => (
    <Link
      key={item.href}
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={`relative flex items-center rounded-xl font-semibold ${
        tab ? 'flex-1 flex-col gap-1 px-1 py-2 text-xs' : 'gap-3 px-3 py-2.5 text-sm'
      } ${active ? `text-brand ${tab ? '' : 'bg-brand-tint'}` : 'text-slate hover:text-ink'}`}
    >
      <NavIcon path={item.icon} />
      {t(item.label)}
      {unread > 0 && (item.href === '/inbox' || (tab && item === MORE)) && <span className={`rounded-full bg-brand px-1.5 text-xs font-bold leading-5 text-white ${tab ? 'absolute right-1/4 top-1' : 'ml-auto'}`}>{unread}<span className="sr-only"> {t('unread')}</span></span>}
    </Link>
  );

  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-white p-4 md:flex print:hidden">
        <ShopSwitcher />
        <a href={shop.url} target="_blank" rel="noreferrer" className="mt-0.5 truncate px-3 text-sm font-medium text-brand hover:underline">
          {t('View my shop')}
        </a>
        <nav aria-label={t('Main')} className="mt-6 flex flex-col gap-1 overflow-y-auto">{nav.map((i) => link(i, isOn(i.href), false))}</nav>
        <div className="mt-auto px-3 pb-2 pt-4 text-sm text-muted">
          {canEdit && <Link href="/settings#credits" className="mb-3 block font-medium text-slate hover:text-ink">{t('{n} AI credits left', { n: shop.credits })}</Link>}
          <a href={siteUrl('/help', language)} target="_blank" rel="noreferrer" className="mb-3 block font-medium text-slate hover:text-ink">{t('Help')}</a>
          <p>{phone}</p>
          <button type="button" onClick={signOut} className="mt-1 font-semibold text-slate hover:text-ink">{t('Sign out')}</button>
        </div>
      </aside>
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-28 pt-6 md:px-8 md:pb-12 md:pt-8 print:max-w-none print:p-0"><PlanNotice />{children}</main>
      <nav aria-label={t('Main')} className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white px-2 pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        {tabs.map((i) => link(i, isOn(i.href), true))}
        {link(MORE, !tabs.some((i) => isOn(i.href)), true)}
      </nav>
    </div>
  );
}
