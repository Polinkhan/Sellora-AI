'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useT } from '@/lib/i18n';
import { SettingsNav } from './nav';

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const t = useT();
  const start = usePathname() === '/settings';
  return (
    <div className="lg:grid lg:grid-cols-[244px_minmax(0,1fr)] lg:items-start lg:gap-10">
      <div className={`flex flex-col gap-6 lg:sticky lg:top-20 ${start ? '' : 'max-lg:hidden'}`}>
        <p className="px-3 text-[32px] font-semibold leading-[1.12] tracking-[-0.03em] max-lg:px-0 lg:text-[26px]">{t('Settings')}</p>
        <SettingsNav />
      </div>
      <div className="flex min-w-0 max-w-[780px] flex-col gap-5 lg:[&_header_h1]:text-[34px]">{children}</div>
    </div>
  );
}
