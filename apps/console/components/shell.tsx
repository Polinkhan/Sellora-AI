'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { api, storefrontUrl } from '@/lib/api';
import { useShop } from '@/lib/shop';

const NAV: { href: string; label: string; icon: string; editorsOnly?: boolean }[] = [
  { href: '/dashboard', label: 'Home', icon: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z' },
  { href: '/orders', label: 'Orders', icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6' },
  { href: '/products', label: 'Products', icon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9' },
  { href: '/design', label: 'Design', icon: 'M4 4h16v16H4zM4 9h16M10 9v11', editorsOnly: true },
  { href: '/settings', label: 'Settings', icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 104 0 2 2 0 10-4 0M6 17a2 2 0 104 0 2 2 0 10-4 0' },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { shop, phone, canEdit } = useShop();

  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    router.replace('/signup');
  }

  const links = NAV.filter((item) => canEdit || !item.editorsOnly).map((item) => {
    const active = path === item.href || path.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={`flex flex-1 flex-col items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold md:flex-none md:flex-row md:gap-3 md:py-2.5 md:text-sm ${
          active ? 'text-brand md:bg-brand-tint' : 'text-slate hover:text-ink'
        }`}
      >
        <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d={item.icon} />
        </svg>
        {item.label}
      </Link>
    );
  });

  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-white p-4 md:flex">
        <p className="truncate px-3 pt-2 text-lg font-bold tracking-tight">{shop.name}</p>
        <a
          href={storefrontUrl(shop.subdomain)}
          target="_blank"
          rel="noreferrer"
          className="truncate px-3 text-sm font-medium text-brand hover:underline"
        >
          View my shop
        </a>
        <nav aria-label="Main" className="mt-6 flex flex-col gap-1">{links}</nav>
        <div className="mt-auto px-3 pb-2 text-sm text-muted">
          <p>{phone}</p>
          <button type="button" onClick={logout} className="mt-1 font-semibold text-slate hover:text-ink">Sign out</button>
        </div>
      </aside>
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-28 pt-6 md:px-8 md:pb-12 md:pt-8">{children}</main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
        {links}
      </nav>
    </div>
  );
}
