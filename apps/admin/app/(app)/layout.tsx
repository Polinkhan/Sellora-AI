'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ApiError, api, errorMessage } from '@/lib/api';

const NAV = [
  ['/', 'Overview'],
  ['/shops', 'Shops'],
  ['/payments', 'Payments'],
  ['/reports', 'Reports'],
  ['/ai', 'AI cost'],
  ['/switches', 'Switches'],
  ['/log', 'Log'],
] as const;

export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [me, setMe] = useState<{ phone: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ phone: string }>('/admin/me').then(setMe, (e) => {
      if (e instanceof ApiError && e.status === 401) router.replace('/login');
      else setError(e instanceof ApiError && e.status === 404 ? 'This number has no access.' : errorMessage(e));
    });
  }, [router]);
  const signOut = async () => {
    await api('/auth/logout', 'POST');
    router.replace('/login');
  };

  if (!me) {
    return (
      <main className="p-8">
        <p className={error ? 'text-danger' : 'text-slate'}>{error || 'Loading…'}</p>
        {error && <button type="button" onClick={signOut} className="mt-4 text-sm font-semibold text-brand hover:underline">Use another number</button>}
      </main>
    );
  }
  return (
    <div className="min-h-screen lg:flex">
      <aside className="border-b border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-56 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <p className="px-5 pt-5 text-lg font-bold tracking-tight">Sellora AI admin</p>
        <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:overflow-visible">
          {NAV.map(([href, label]) => {
            const here = href === '/' ? path === '/' : path.startsWith(href);
            return <Link key={href} href={href} aria-current={here ? 'page' : undefined} className={`flex h-10 shrink-0 items-center rounded-xl px-3 text-sm font-medium ${here ? 'bg-brand-tint font-semibold text-brand' : 'text-slate hover:text-ink'}`}>{label}</Link>;
          })}
        </nav>
        <p className="hidden px-6 pb-6 text-sm text-muted lg:mt-auto lg:block">{me.phone}<button type="button" onClick={signOut} className="mt-1 block font-semibold text-ink hover:underline">Sign out</button></p>
      </aside>
      <main className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}
