'use client';

import { ErrorNote, Skeleton, Wordmark } from '@sellora/ui';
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
        {error && <button type="button" onClick={signOut} className="mt-4 h-11 text-[15px] font-medium text-brand hover:underline">Use another number</button>}
      </main>
    );
  }
  const isHere = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  return (
    <div className="min-h-screen md:grid md:grid-cols-[256px_1fr]">
      <aside className="max-md:glass sticky top-0 z-20 md:flex md:h-screen md:flex-col md:px-4 md:pb-4 md:pt-5">
        <div className="flex h-14 items-center justify-between pl-4 pr-2 md:h-auto md:px-3">
          <p className="flex items-center gap-2"><Wordmark size={27} /><span className="pt-px text-[17px] text-muted">admin</span></p>
          <button type="button" onClick={signOut} aria-label="Sign out" className="grid size-11 place-items-center rounded-full text-slate hover:bg-field md:hidden"><LogOut aria-hidden size={19} /></button>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-2.5 [scrollbar-width:none] md:mt-7 md:flex-col md:gap-px md:overflow-visible md:p-0">
          {NAV.map(([href, label, Icon]) => {
            const here = isHere(href);
            return (
              <Link key={href} href={href} aria-current={here ? 'page' : undefined} className={`flex h-10 shrink-0 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors duration-200 ${here ? 'bg-field-strong font-medium text-ink' : 'text-slate hover:bg-field'}`}>
                <Icon aria-hidden size={19} strokeWidth={here ? 2.1 : 1.8} className={`max-md:hidden ${here ? 'text-brand' : 'text-muted'}`} />{label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden px-3 md:block">
          <p className="text-sm tabular-nums text-muted">{me.phone}</p>
          <button type="button" onClick={signOut} className="-ml-3 mt-1 flex h-10 items-center gap-3 rounded-xl px-3 text-[15px] text-slate transition-colors hover:bg-field"><LogOut aria-hidden size={19} strokeWidth={1.8} className="text-muted" />Sign out</button>
        </div>
      </aside>
      <main className="mx-auto flex w-full min-w-0 max-w-[1180px] flex-col gap-6 px-4 pb-20 pt-6 md:px-8 md:pt-9">{children}</main>
    </div>
  );
}
