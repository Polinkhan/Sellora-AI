'use client';

import { ChartNoAxesColumn, ChevronsUpDown, CircleHelp, Ellipsis, ExternalLink, House, Inbox, LogOut, Megaphone, Package, Palette, Search, Settings, ShoppingBag, SquarePen, Star, Store, TicketPercent, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { api, errorMessage, siteUrl } from '@/lib/api';
import { formatNumber, useLanguage, useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { Finder, openFinder } from './finder';
import { INBOX_READ, usePolled } from './messages';
import { PlanNotice } from './plan-notice';
import { Toasts } from './toast';
import { Initial, Segments, useTheme } from './ui';

type Item = { href: string; label: string; icon: LucideIcon; editorsOnly?: boolean; /** Has its own tab on phones. */ tab?: boolean; /** Starts a new part of the menu. */ part?: string };

const NAV: Item[] = [
  { href: '/dashboard', label: 'Home', icon: House, tab: true },
  { href: '/orders', label: 'Orders', icon: ShoppingBag, tab: true },
  { href: '/products', label: 'Products', icon: Package, tab: true },
  { href: '/inbox', label: 'Inbox', icon: Inbox, tab: true },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/reviews', label: 'Reviews', icon: Star, editorsOnly: true },
  { href: '/posts', label: 'Posts', icon: SquarePen, editorsOnly: true, part: 'Marketing' },
  { href: '/campaigns', label: 'Campaigns', icon: Megaphone, editorsOnly: true },
  { href: '/discounts', label: 'Promo codes', icon: TicketPercent, editorsOnly: true },
  { href: '/reports', label: 'Reports', icon: ChartNoAxesColumn, editorsOnly: true },
  { href: '/design', label: 'Design', icon: Palette, editorsOnly: true, part: 'Shop' },
  { href: '/settings', label: 'Settings', icon: Settings },
];
const MORE: Item = { href: '/more', label: 'More', icon: Ellipsis };

export function useNav(): Item[] {
  const { canEdit } = useShop();
  return NAV.filter((item) => canEdit || !item.editorsOnly);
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

/** The shop's name on a tile. With several shops, a list opens when it is pressed. */
export function ShopSwitcher() {
  const t = useT();
  const { shop, shops, switchShop } = useShop();
  const several = shops.length > 1;
  return (
    <div className={`relative flex min-w-0 items-center gap-3 rounded-2xl p-2 ${several ? 'transition-colors hover:bg-field' : ''} has-[select:focus-visible]:outline-3 has-[select:focus-visible]:outline-brand/50`}>
      <Initial name={shop.name} className="size-9 rounded-[10px] bg-ink text-paper" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold leading-5 tracking-[-0.01em]">{shop.name}</span>
        <span className="block truncate text-xs text-muted">{shop.url.replace(/^https?:\/\//, '')}</span>
      </span>
      {several && (
        <>
          <ChevronsUpDown aria-hidden size={15} className="text-muted" />
          <select aria-label={t('Shop')} value={shop.id} onChange={(e) => switchShop(e.target.value)} className="absolute inset-0 size-full cursor-pointer text-ink opacity-0">
            {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </>
      )}
    </div>
  );
}

/** The page's name once its large title has scrolled under the bar. */
function useBarTitle(path: string) {
  const [bar, setBar] = useState({ title: '', moved: false });
  useEffect(() => {
    const look = () => {
      const header = document.querySelector<HTMLElement>('[data-page-title]');
      const title = header && header.getBoundingClientRect().bottom < 60 ? (header.dataset.pageTitle ?? '') : '';
      const moved = window.scrollY > 8;
      setBar((b) => (b.title === title && b.moved === moved ? b : { title, moved }));
    };
    look();
    window.addEventListener('scroll', look, { passive: true });
    return () => window.removeEventListener('scroll', look);
  }, [path]);
  return bar;
}

export function ThemeChoice() {
  const t = useT();
  const [theme, setTheme] = useTheme();
  return <Segments label={t('Appearance')} value={theme} onChange={setTheme} options={[['light', t('Light')], ['dark', t('Dark')], ['auto', t('Auto')]]} className="w-full [&>button]:flex-1" />;
}

function AccountMenu() {
  const t = useT();
  const { language } = useLanguage();
  const { shop, user, contact, canEdit } = useShop();
  const signOut = useSignOut();
  const row = 'flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] transition-colors hover:bg-field';
  return (
    <>
      <button type="button" popoverTarget="account" aria-label={t('Your account')} className="rounded-full transition-[scale] active:scale-95">
        <Initial name={user.name || shop.name} className="size-9 rounded-full bg-brand text-on-brand" />
      </button>
      <div id="account" popover="auto" className="menu glass float fixed inset-auto right-6 top-15 m-0 w-72 rounded-[22px] p-2 text-ink">
        <div className="px-3 pb-3 pt-2.5">
          <p className="truncate text-[17px] font-semibold tracking-[-0.015em]">{user.name || t('Your account')}</p>
          <p className="text-sm truncate tabular-nums text-muted">{contact}</p>
        </div>
        <div className="px-1 pb-2"><ThemeChoice /></div>
        <div className="border-t border-line pt-2">
          {canEdit && <Link href="/settings/credits" className={row}><span className="flex-1">{t('AI credits')}</span><span className="tabular-nums text-muted">{formatNumber(shop.credits)}</span></Link>}
          <Link href="/settings" className={row}><Settings aria-hidden size={18} className="text-muted" />{t('Settings')}</Link>
          <a href={siteUrl('/help', language)} target="_blank" rel="noreferrer" className={row}><CircleHelp aria-hidden size={18} className="text-muted" />{t('Help')}</a>
          <button type="button" onClick={signOut} className={row}><LogOut aria-hidden size={18} className="text-muted" />{t('Sign out')}</button>
        </div>
      </div>
    </>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const t = useT();
  const path = usePathname();
  const { shop } = useShop();
  const nav = useNav();
  const { data: inbox, reload } = usePolled<{ unread: number }>('/inbox/unread', 30_000);
  const unread = inbox?.unread ?? 0;
  const bar = useBarTitle(path);
  useEffect(() => {
    window.addEventListener(INBOX_READ, reload);
    return () => window.removeEventListener(INBOX_READ, reload);
  }, [reload]);
  const isOn = (href: string) => path === href || path.startsWith(`${href}/`);
  const tabs = nav.filter((i) => i.tab);
  const count = (className: string) => <span className={`rounded-full bg-brand px-1.5 text-xs font-semibold leading-5 tabular-nums text-on-brand ${className}`}>{formatNumber(unread)}<span className="sr-only"> {t('unread')}</span></span>;

  return (
    <div className="min-h-screen md:grid md:grid-cols-[256px_1fr] print:block">
      <a href="#page" className="sr-only z-50 rounded-full bg-raised px-4 py-2 font-medium focus:not-sr-only focus:fixed focus:left-3 focus:top-3">{t('Skip to the page')}</a>
      <aside className="sticky top-0 hidden h-screen flex-col gap-5 overflow-y-auto px-4 pb-4 pt-3 [scrollbar-width:none] md:flex print:hidden">
        <ShopSwitcher />
        <nav aria-label={t('Main')} className="flex flex-col gap-px">
          {nav.map((item) => {
            const active = isOn(item.href);
            return (
              <div key={item.href} className="contents">
                {item.part && <p className="px-3 pb-1.5 pt-6 text-xs font-medium text-muted">{t(item.part)}</p>}
                <Link href={item.href} aria-current={active ? 'page' : undefined} className={`flex h-10 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors duration-200 ${active ? 'bg-field-strong font-medium text-ink' : 'text-slate hover:bg-field'}`}>
                  <item.icon aria-hidden size={19} strokeWidth={active ? 2.1 : 1.8} className={active ? 'text-brand' : 'text-muted'} />
                  {t(item.label)}
                  {unread > 0 && item.href === '/inbox' && count('ml-auto')}
                </Link>
              </div>
            );
          })}
        </nav>
        <a href={shop.url} target="_blank" rel="noreferrer" className="mt-auto flex h-10 items-center gap-3 rounded-xl px-3 text-[15px] text-slate transition-colors hover:bg-field">
          <Store aria-hidden size={19} strokeWidth={1.8} className="text-muted" />{t('View my shop')}<ExternalLink aria-hidden size={14} className="ml-auto text-muted" />
        </a>
      </aside>

      <div className="min-w-0">
        <header className={`sticky top-0 z-20 flex h-15 items-center gap-2 pl-2 pr-3 transition-[background-color,box-shadow] duration-300 md:gap-3 md:px-6 print:hidden ${bar.moved ? 'glass shadow-[0_0.5px_0_var(--color-line)]' : ''}`}>
          <div className="min-w-0 flex-1 md:hidden"><ShopSwitcher /></div>
          <p aria-hidden className={`min-w-0 flex-1 truncate text-[17px] font-semibold tracking-[-0.015em] transition-[opacity,translate] duration-300 max-md:hidden ${bar.title ? '' : 'translate-y-2 opacity-0'}`}>{bar.title || '\u00a0'}</p>
          <button type="button" onClick={openFinder} className="flex size-10 shrink-0 items-center justify-center gap-2.5 rounded-full text-[15px] text-muted transition-colors hover:bg-field-strong md:h-9 md:w-60 md:justify-start md:bg-field md:px-3.5">
            <Search aria-hidden size={17} className="max-md:size-5 max-md:text-ink" />
            <span className="max-md:sr-only">{t('Search')}</span>
            <kbd aria-hidden className="ml-auto font-sans text-xs text-muted max-md:hidden">Ctrl K</kbd>
          </button>
          <div className="max-md:hidden"><AccountMenu /></div>
        </header>
        <main id="page" className="mx-auto flex w-full max-w-[1180px] flex-col gap-6 px-4 pb-32 pt-3 md:px-8 md:pb-20 md:pt-6 print:max-w-none print:p-0">
          <PlanNotice />
          {children}
        </main>
      </div>

      <nav aria-label={t('Main')} className="glass float fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 flex rounded-full p-1 md:hidden print:hidden">
        {[...tabs, MORE].map((item) => {
          const active = item === MORE ? !tabs.some((i) => isOn(i.href)) : isOn(item.href);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} className={`relative flex h-13 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[10.5px] font-medium transition-colors duration-300 ${active ? 'bg-field-strong text-brand' : 'text-slate'}`}>
              <item.icon aria-hidden size={21} strokeWidth={active ? 2.2 : 1.8} />
              {t(item.label)}
              {unread > 0 && item.href === '/inbox' && count('absolute left-1/2 top-0.5 ml-1 !px-1 !leading-4')}
            </Link>
          );
        })}
      </nav>
      <Finder />
      <Toasts />
    </div>
  );
}
