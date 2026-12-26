'use client';

import { BarChart3, ChevronsUpDown, CircleHelp, ExternalLink, House, Inbox, LogOut, Megaphone, Menu, MessageSquareText, Package, Palette, Search, Settings, ShoppingBag, Sparkles, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { api, errorMessage, siteUrl } from '@/lib/api';
import { useLanguage, useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { Finder, openFinder } from './finder';
import { INBOX_READ, usePolled } from './messages';
import { PlanNotice } from './plan-notice';
import { Initial } from './ui';

type Item = { href: string; label: string; icon: LucideIcon; editorsOnly?: boolean; /** Has its own tab on phones. */ tab?: boolean; /** Starts a new part of the menu. */ part?: string };

const NAV: Item[] = [
  { href: '/dashboard', label: 'Home', icon: House, tab: true },
  { href: '/orders', label: 'Orders', icon: ShoppingBag, tab: true },
  { href: '/products', label: 'Products', icon: Package, tab: true },
  { href: '/inbox', label: 'Inbox', icon: Inbox, tab: true },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/posts', label: 'Posts', icon: MessageSquareText, editorsOnly: true, part: 'Marketing' },
  { href: '/campaigns', label: 'Campaigns', icon: Megaphone, editorsOnly: true },
  { href: '/reports', label: 'Reports', icon: BarChart3, editorsOnly: true },
  { href: '/design', label: 'Design', icon: Palette, editorsOnly: true, part: 'Shop' },
  { href: '/settings', label: 'Settings', icon: Settings },
];
const MORE: Item = { href: '/more', label: 'More', icon: Menu };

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
export function ShopSwitcher({ dark = false }: { dark?: boolean }) {
  const t = useT();
  const { shop, shops, switchShop } = useShop();
  const several = shops.length > 1;
  return (
    <div className={`relative flex min-w-0 items-center gap-3 rounded-xl p-2 ${several ? (dark ? 'hover:bg-white/[0.07]' : 'hover:bg-ink/5') : ''} has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-mint`}>
      <Initial name={shop.name} className={`size-9 rounded-[10px] ${dark ? 'bg-mint text-deep' : 'bg-brand text-white'}`} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[15px] font-semibold leading-5 ${dark ? 'text-white' : ''}`}>{shop.name}</span>
        <span className={`block truncate text-xs ${dark ? 'text-white/60' : 'text-muted'}`}>{shop.url.replace(/^https?:\/\//, '')}</span>
      </span>
      {several && (
        <>
          <ChevronsUpDown aria-hidden size={16} className={dark ? 'text-white/60' : 'text-muted'} />
          <select aria-label={t('Shop')} value={shop.id} onChange={(e) => switchShop(e.target.value)} className="absolute inset-0 size-full cursor-pointer text-ink opacity-0">
            {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </>
      )}
    </div>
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
  const count = (className: string) => <span className={`rounded-full px-1.5 text-xs font-semibold leading-5 tabular-nums ${className}`}>{unread}<span className="sr-only"> {t('unread')}</span></span>;
  const small = 'flex items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium text-white/65 hover:bg-white/[0.07] hover:text-white';

  return (
    <div data-frame className="min-h-screen md:grid md:grid-cols-[248px_1fr]">
      <a href="#page" className="sr-only z-50 rounded-lg bg-white px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:left-3 focus:top-3">{t('Skip to the page')}</a>
      <aside className="sticky top-0 hidden h-screen flex-col gap-4 overflow-y-auto p-3 [scrollbar-width:none] md:flex print:hidden">
        <ShopSwitcher dark />
        <button type="button" onClick={openFinder} className="mx-1 flex h-10 shrink-0 items-center gap-2.5 rounded-[10px] bg-white/[0.07] px-3 text-sm text-white/65 ring-1 ring-white/[0.08] transition-colors hover:bg-white/[0.12] hover:text-white">
          <Search aria-hidden size={16} />
          {t('Search')}
          <kbd className="ml-auto rounded-md bg-white/10 px-1.5 font-sans text-xs leading-5 text-white/65">Ctrl K</kbd>
        </button>
        <nav aria-label={t('Main')} className="flex flex-col gap-0.5">
          {nav.map((item) => {
            const active = isOn(item.href);
            return (
              <div key={item.href} className="contents">
                {item.part && <p className="px-3 pb-1 pt-4 text-xs font-medium text-white/45">{t(item.part)}</p>}
                <Link href={item.href} aria-current={active ? 'page' : undefined} className={`group flex h-10 items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium transition-colors ${active ? 'bg-white text-deep' : 'text-white/75 hover:bg-white/[0.07] hover:text-white'}`}>
                  <item.icon aria-hidden size={18} strokeWidth={1.9} className={active ? 'text-brand' : 'text-white/55 group-hover:text-mint'} />
                  {t(item.label)}
                  {unread > 0 && item.href === '/inbox' && count(`ml-auto ${active ? 'bg-brand text-white' : 'bg-mint text-deep'}`)}
                </Link>
              </div>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-0.5">
          {canEdit && (
            <Link href="/settings#credits" className="mb-2 flex items-center gap-3 rounded-xl bg-white/[0.07] p-3 ring-1 ring-white/[0.08] transition-colors hover:bg-white/[0.12]">
              <span className="grid size-8 place-items-center rounded-lg bg-mint/15 text-mint"><Sparkles aria-hidden size={16} /></span>
              <span className="text-sm font-medium text-white">{t('{n} AI credits left', { n: shop.credits })}</span>
            </Link>
          )}
          <a href={shop.url} target="_blank" rel="noreferrer" className={small}><ExternalLink aria-hidden size={16} />{t('View my shop')}</a>
          <a href={siteUrl('/help', language)} target="_blank" rel="noreferrer" className={small}><CircleHelp aria-hidden size={16} />{t('Help')}</a>
          <button type="button" onClick={signOut} className={small}><LogOut aria-hidden size={16} />{t('Sign out')}<span className="ml-auto text-xs tabular-nums text-white/45">{phone}</span></button>
        </div>
      </aside>

      <div className="min-w-0 md:py-2 md:pr-2 print:p-0">
        <header className="sticky top-0 z-20 flex items-center gap-1 border-b border-line bg-white/85 py-1.5 pl-2 pr-1 backdrop-blur-lg md:hidden print:hidden">
          <div className="min-w-0 flex-1"><ShopSwitcher /></div>
          <button type="button" onClick={openFinder} aria-label={t('Search')} className="grid size-11 place-items-center rounded-xl text-slate"><Search aria-hidden size={20} /></button>
        </header>
        <main id="page" className="min-h-[calc(100vh-1rem)] bg-paper md:rounded-2xl print:min-h-0 print:bg-white">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-28 pt-6 md:px-10 md:pb-14 md:pt-9 print:max-w-none print:p-0"><PlanNotice />{children}</div>
        </main>
      </div>

      <nav aria-label={t('Main')} className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-white/90 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden print:hidden">
        {[...tabs, MORE].map((item) => {
          const active = item === MORE ? !tabs.some((i) => isOn(i.href)) : isOn(item.href);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] font-medium ${active ? 'text-brand' : 'text-muted'}`}>
              <span className={`relative grid h-8 w-14 place-items-center rounded-full transition-colors ${active ? 'bg-brand-tint' : ''}`}>
                <item.icon aria-hidden size={20} strokeWidth={active ? 2.1 : 1.8} />
                {unread > 0 && item.href === '/inbox' && count('absolute -top-0.5 left-8 bg-brand text-white')}
              </span>
              {t(item.label)}
            </Link>
          );
        })}
      </nav>
      <Finder />
    </div>
  );
}
