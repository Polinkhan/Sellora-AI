'use client';

import { ErrorNote, Skeleton } from '@sellora/ui';
import { Coins, Flag, House, LogOut, ScrollText, Sparkles, Store, ToggleRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ApiError, api, errorMessage } from '@/lib/api';

const NAV = [
  ['/', 'Overview', House],
  ['/shops', 'Shops', Store],
  ['/payments', 'Payments', Coins],
  ['/reports', 'Reports', Flag],
  ['/ai', 'AI cost', Sparkles],
  ['/switches', 'Switches', ToggleRight],
  ['/log', 'Log', ScrollText],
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
      <main className="mx-auto max-w-lg px-5 py-24">
        {error ? <ErrorNote>{error}</ErrorNote> : <Skeleton label="Loading…" />}
        {error && <button type="button" onClick={signOut} className="mt-4 text-sm font-semibold text-brand hover:underline">Use another number</button>}
      </main>
    );
  }
  const isHere = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  return (
    <div data-frame className="min-h-screen md:grid md:grid-cols-[232px_1fr]">
      <aside className="bg-deep text-white md:sticky md:top-0 md:flex md:h-screen md:flex-col md:p-3">
        <div className="flex items-center justify-between pl-4 pr-2 pt-3 md:px-3">
          <p className="text-[17px] font-semibold tracking-tight">Sellora AI <span className="font-medium text-mint">admin</span></p>
          <button type="button" onClick={signOut} aria-label="Sign out" className="grid size-11 place-items-center text-white/65 hover:text-white md:hidden"><LogOut aria-hidden size={18} /></button>
        </div>
        <nav aria-label="Main" className="flex gap-0.5 overflow-x-auto p-2 [scrollbar-width:none] md:mt-4 md:flex-col md:overflow-visible md:p-0">
          {NAV.map(([href, label, Icon]) => {
            const here = isHere(href);
            return (
              <Link key={href} href={href} aria-current={here ? 'page' : undefined} className={`group flex h-10 shrink-0 items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium transition-colors focus-visible:outline-mint ${here ? 'bg-white text-deep' : 'text-white/75 hover:bg-white/[0.07] hover:text-white'}`}>
                <Icon aria-hidden size={18} strokeWidth={1.9} className={`max-md:hidden ${here ? 'text-brand' : 'text-white/55 group-hover:text-mint'}`} />{label}
              </Link>
            );
          })}
        </nav>
        <button type="button" onClick={signOut} className="mt-auto hidden items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium text-white/65 hover:bg-white/[0.07] hover:text-white focus-visible:outline-mint md:flex"><LogOut aria-hidden size={16} />Sign out<span className="ml-auto text-xs tabular-nums text-white/45">{me.phone}</span></button>
      </aside>
      <div className="min-w-0 md:py-2 md:pr-2">
        <main className="min-h-[calc(100vh-1rem)] bg-paper md:rounded-2xl">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-7 md:px-10 md:py-9">{children}</div>
        </main>
      </div>
    </div>
  );
}
